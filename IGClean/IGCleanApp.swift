import SwiftUI
import WebKit

@main
struct IGCleanApp: App {
    @StateObject private var model = WebModel()

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color.black.ignoresSafeArea()
                WebContainer(webView: model.webView)
            }
            .preferredColorScheme(.dark)
            .statusBarHidden(false)
            // igclean://inbox  → správy,  igclean://home → domov
            .onOpenURL { url in model.handle(url) }
        }
    }
}

struct WebContainer: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

// ===== Denný limit používania =====
final class UsageTracker {
    static let limitMinutes = 40                       // ← tu sa mení denný limit
    private let defaults = UserDefaults.standard
    private var timer: Timer?
    private var lastState: Bool?
    var onChange: ((Bool) -> Void)?

    private var todayKey: String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return "usage-" + f.string(from: Date())
    }
    var usedSeconds: Int { defaults.integer(forKey: todayKey) }
    var limitReached: Bool { usedSeconds >= Self.limitMinutes * 60 }

    func start() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in self?.tick(5) }
        report()
    }

    func stop() {
        timer?.invalidate()
        timer = nil
    }

    private func tick(_ seconds: Int) {
        defaults.set(usedSeconds + seconds, forKey: todayKey)
        report()
    }

    // ohlási zmenu stavu (aj prechod cez polnoc, keď sa limit znova uvoľní)
    func report() {
        let now = limitReached
        if now != lastState {
            lastState = now
            onChange?(now)
        }
    }
}

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate {
    static let home = URL(string: "https://www.instagram.com/")!
    static let inbox = URL(string: "https://www.instagram.com/direct/inbox/")!

    let webView: WKWebView
    private let usage = UsageTracker()
    private let mainScript: String

    override init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()          // prihlásenie ostane uložené
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // aby sa Instagram správal ako v Safari na iPhone
        config.applicationNameForUserAgent = "Version/18.0 Mobile/15E148 Safari/604.1"

        var script = ""
        if let path = Bundle.main.path(forResource: "inject", ofType: "js"),
           let js = try? String(contentsOfFile: path, encoding: .utf8) {
            script = js
        }
        mainScript = script
        let controller = WKUserContentController()
        Self.installScripts(controller, script: script, limit: UsageTracker().limitReached)
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true   // potiahnutie z okraja = späť
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.underPageBackgroundColor = .black

        let refresh = UIRefreshControl()
        refresh.tintColor = .white
        refresh.addTarget(self, action: #selector(pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        webView.load(URLRequest(url: Self.home))

        // limit: počítame čas len keď je apka na obrazovke
        usage.onChange = { [weak self] reached in self?.applyLimit(reached) }
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.usage.start()
        }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.usage.stop()
        }
        usage.start()
    }

    private static func installScripts(_ controller: WKUserContentController, script: String, limit: Bool) {
        controller.removeAllUserScripts()
        let flag = "window.__igcleanLimit = \(limit ? "true" : "false");"
        controller.addUserScript(WKUserScript(source: flag, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    private func applyLimit(_ reached: Bool) {
        // pre ďalšie načítané stránky
        Self.installScripts(webView.configuration.userContentController, script: mainScript, limit: reached)
        // pre stránku, ktorá je práve otvorená
        let js = "window.__igcleanLimit = \(reached ? "true" : "false"); window.dispatchEvent(new Event('igclean-limit'));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    @objc private func pullToRefresh(_ sender: UIRefreshControl) {
        webView.reload()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { sender.endRefreshing() }
    }

    func handle(_ url: URL) {
        let target = (url.host == "home") ? Self.home : Self.inbox
        webView.load(URLRequest(url: target))
    }

    private func isInstagram(_ url: URL) -> Bool {
        guard let host = url.host?.lowercased() else { return false }
        let allowed = ["instagram.com", "facebook.com", "fbcdn.net", "cdninstagram.com", "fbsbx.com", "meta.com"]
        return allowed.contains { host == $0 || host.hasSuffix("." + $0) }
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView,
                 decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else {
            decisionHandler(.allow); return
        }

        // instagram://, intent://, itms-apps:// … – nič nás nebude posielať do inej apky
        guard ["http", "https", "about", "blob", "data"].contains(scheme) else {
            decisionHandler(.cancel); return
        }

        let isMainFrame = action.targetFrame?.isMainFrame ?? true
        if !isMainFrame || (scheme != "http" && scheme != "https") {
            decisionHandler(.allow); return
        }

        if isInstagram(url) {
            // povoliť, ale NEotvárať oficiálnu IG apku cez univerzálne odkazy
            decisionHandler(WKNavigationActionPolicy(rawValue: WKNavigationActionPolicy.allow.rawValue + 2) ?? .allow)
        } else {
            // externé odkazy otvoríme v prehliadači
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    // MARK: WKUIDelegate – odkazy, ktoré sa chcú otvoriť v novom okne

    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if isInstagram(url) {
                webView.load(URLRequest(url: url))
            } else {
                UIApplication.shared.open(url)
            }
        }
        return nil
    }
}

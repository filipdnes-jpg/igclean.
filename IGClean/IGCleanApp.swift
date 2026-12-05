import SwiftUI
import WebKit
import UIKit

@main
struct IGCleanApp: App {
    @StateObject private var model = WebModel()

    var body: some Scene {
        WindowGroup {
            RootView(model: model)
                .preferredColorScheme(.dark)
                // igclean://inbox → správy,  igclean://home → domov
                .onOpenURL { url in model.handle(url) }
        }
    }
}

// MARK: - Záložky vlastnej spodnej lišty

enum AppTab: String, CaseIterable {
    case home, messages, search, profile

    var title: String {
        switch self {
        case .home: return "Domov"
        case .search: return "Hľadať"
        case .messages: return "Správy"
        case .profile: return "Profil"
        }
    }

    var icon: String {
        switch self {
        case .home: return "house"
        case .search: return "magnifyingglass"
        case .messages: return "paperplane"
        case .profile: return "person.crop.circle"
        }
    }

    var iconActive: String {
        switch self {
        case .home: return "house.fill"
        case .search: return "magnifyingglass"
        case .messages: return "paperplane.fill"
        case .profile: return "person.crop.circle.fill"
        }
    }
}

// MARK: - Hlavná obrazovka

struct RootView: View {
    @ObservedObject var model: WebModel
    @State private var showLimitSheet = false
    @State private var showSettings = false

    var body: some View {
        // Lišta je sklo nad Instagramom. Len v otvorenom chate je pod obsahom,
        // aby nezakrývala pole na písanie správy. V stories lišta nie je vôbec.
        let showBar = !model.keyboardVisible && !model.inStories
        let glass = (model.barOverContent && showBar) || model.inStories
        ZStack(alignment: .bottom) {
            ZStack(alignment: .top) {
                WebContainer(webView: model.webView)
                    .ignoresSafeArea(.container, edges: glass ? .bottom : [])
                if model.currentTab == .home && showBar {
                    TimerPill(remaining: model.remainingMinutes, reached: model.limitReached) {
                        showLimitSheet = true
                    }
                    .padding(.top, 9)
                    .transition(.opacity)
                }
            }
            .padding(.bottom, (glass || !showBar) ? 0 : WebModel.barHeight)
            .sheet(isPresented: $showSettings) { SettingsView(model: model) }
            if showBar {
                TabBar(current: model.currentTab,
                       onSelect: { tab in model.go(tab) },
                       onSaved: { model.openSaved() },
                       onSettings: { showSettings = true })
                    .padding(.horizontal, 16)
                    .padding(.bottom, 2)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .background(Color.black.ignoresSafeArea())
        .animation(.spring(response: 0.3, dampingFraction: 1), value: model.keyboardVisible)
        .animation(.spring(response: 0.3, dampingFraction: 1), value: model.inStories)
        .animation(.easeOut(duration: 0.15), value: model.currentTab)
        .sheet(isPresented: $showLimitSheet) {
            LimitSheet(model: model)
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
        }
    }
}

struct WebContainer: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

// Stlačenie: jemné zmenšenie hneď pri dotyku, pružina bez odskoku
struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.94 : 1)
            .animation(.spring(response: 0.25, dampingFraction: 1), value: configuration.isPressed)
    }
}

struct TabBar: View {
    let current: AppTab?
    let onSelect: (AppTab) -> Void
    let onSaved: () -> Void
    let onSettings: () -> Void
    @Namespace private var ns

    var body: some View {
        HStack(spacing: 4) {
            ForEach(AppTab.allCases, id: \.self) { tab in
                Button { onSelect(tab) } label: { item(tab, active: tab == current) }
                    .buttonStyle(PressStyle())
                    .contextMenu {
                        if tab == .profile {
                            Button { onSaved() } label: { Label("Uložené", systemImage: "bookmark") }
                            Button { onSettings() } label: { Label("Nastavenia apky", systemImage: "gearshape") }
                        }
                    }
                    .accessibilityLabel(tab.title)
                    .accessibilityAddTraits(tab == current ? .isSelected : [])
            }
        }
        .padding(5)
        .background(.ultraThinMaterial, in: Capsule())
        .overlay(Capsule().stroke(Color.white.opacity(0.12), lineWidth: 1))
        .shadow(color: Color.black.opacity(0.4), radius: 16, x: 0, y: 8)
        .animation(.spring(response: 0.35, dampingFraction: 1), value: current)
    }

    @ViewBuilder
    private func item(_ tab: AppTab, active: Bool) -> some View {
        VStack(spacing: 2) {
            Image(systemName: active ? tab.iconActive : tab.icon)
                .font(.system(size: 20, weight: active ? .semibold : .regular))
                .frame(height: 24)
            Text(tab.title)
                .font(.system(size: 10, weight: .semibold))
        }
        .foregroundColor(active ? .white : Color.white.opacity(0.55))
        .frame(maxWidth: .infinity)
        .padding(.vertical, 7)
        .background {
            if active {
                Capsule()
                    .fill(Color.white.opacity(0.14))
                    .matchedGeometryEffect(id: "aktivna", in: ns)
            }
        }
        .contentShape(Capsule())
    }
}

struct TimerPill: View {
    let remaining: Int
    let reached: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: "timer")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(reached ? .orange : .green)
                Text(reached ? "Limit minutý" : "Zostáva \(remaining) min")
                    .font(.system(size: 13, weight: .semibold))
                    .monospacedDigit()
            }
            .foregroundColor(.white)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay(Capsule().stroke(Color.white.opacity(0.12), lineWidth: 1))
        }
        .buttonStyle(PressStyle())
        .accessibilityHint("Otvorí prehľad času a pridanie minút")
    }
}

// MARK: - Okno časovača a +5 minút

struct MathProblem {
    let text: String
    let answer: Int
    var isEquation = false

    // level 0 = obyčajný príklad, level 1 = rovnica (ťažšie)
    static func random(level: Int) -> MathProblem {
        level >= 1 ? equation() : arithmetic()
    }

    private static func xTerm(_ k: Int) -> String { k == 1 ? "x" : "\(k)x" }

    static func equation() -> MathProblem {
        switch Int.random(in: 0...2) {
        case 0:
            let x = Int.random(in: 3...15)
            let a = Int.random(in: 3...9)
            let b = Int.random(in: 5...40)
            return MathProblem(text: "\(a)x + \(b) = \(a * x + b)", answer: x, isEquation: true)
        case 1:
            let x = Int.random(in: 3...12)
            let a = Int.random(in: 5...9)
            let c = Int.random(in: 1...(a - 2))
            let k = (a - c) * x
            let b = Int.random(in: 3...(k - 3))
            let d = k - b
            return MathProblem(text: "\(a)x − \(b) = \(xTerm(c)) + \(d)", answer: x, isEquation: true)
        default:
            let x = Int.random(in: 2...10)
            let a = Int.random(in: 3...8)
            let b = Int.random(in: 2...9)
            return MathProblem(text: "\(a)(x + \(b)) = \(a * (x + b))", answer: x, isEquation: true)
        }
    }

    static func arithmetic() -> MathProblem {
        switch Int.random(in: 0...2) {
        case 0:
            let a = Int.random(in: 12...29)
            let b = Int.random(in: 3...9)
            return MathProblem(text: "\(a) × \(b)", answer: a * b)
        case 1:
            let a = Int.random(in: 25...89)
            let b = Int.random(in: 12...49)
            let c = Int.random(in: 10...min(60, a + b - 10))
            return MathProblem(text: "\(a) + \(b) − \(c)", answer: a + b - c)
        default:
            let a = Int.random(in: 6...12)
            let b = Int.random(in: 6...12)
            let c = Int.random(in: 10...50)
            return MathProblem(text: "\(a) × \(b) + \(c)", answer: a * b + c)
        }
    }
}

struct Shake: GeometryEffect {
    var amount: CGFloat
    var animatableData: CGFloat {
        get { amount }
        set { amount = newValue }
    }
    func effectValue(size: CGSize) -> ProjectionTransform {
        ProjectionTransform(CGAffineTransform(translationX: 8 * sin(amount * .pi * 4), y: 0))
    }
}

struct LimitSheet: View {
    @ObservedObject var model: WebModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var problem: MathProblem?
    @State private var answer = ""
    @State private var wrong = false
    @State private var shake: CGFloat = 0
    @State private var justAdded = false
    @State private var showSettings = false
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 18) {
            if let p = problem {
                solveView(p)
            } else {
                overview
            }
        }
        .padding(.horizontal, 24)
        .padding(.top, 28)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .overlay(alignment: .topTrailing) {
            Button { showSettings = true } label: {
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(.secondary)
                    .frame(width: 44, height: 44)
            }
            .accessibilityLabel("Nastavenia apky")
            .padding(.top, 10)
            .padding(.trailing, 10)
        }
        .background(Color(white: 0.08).ignoresSafeArea())
        .animation(.spring(response: 0.35, dampingFraction: 1), value: problem?.text)
        .sheet(isPresented: $showSettings) { SettingsView(model: model) }
    }

    private var overview: some View {
        VStack(spacing: 16) {
            Text("Dnešný čas")
                .font(.system(size: 22, weight: .bold))
            ZStack {
                Circle().stroke(Color.white.opacity(0.1), lineWidth: 12)
                Circle()
                    .trim(from: 0, to: model.progress)
                    .stroke(model.limitReached ? Color.orange : Color.green,
                            style: StrokeStyle(lineWidth: 12, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 2) {
                    Text("\(model.remainingMinutes)")
                        .font(.system(size: 40, weight: .bold, design: .rounded))
                        .monospacedDigit()
                    Text("min zostáva")
                        .font(.system(size: 13))
                        .foregroundColor(.secondary)
                }
            }
            .frame(width: 140, height: 140)
            Text("Použité \(model.usedMinutes) z \(model.limitMinutes) min")
                .font(.system(size: 15))
                .foregroundColor(.secondary)
            if justAdded {
                Label("+5 minút pridaných", systemImage: "checkmark.circle.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.green)
            }
            Button {
                startProblem()
            } label: {
                Text("+5 minút")
                    .font(.system(size: 17, weight: .semibold))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .buttonBorderShape(.capsule)
            .disabled(!model.canAddBonus)
            Text(model.canAddBonus
                 ? (model.bonusesToday == 0
                    ? "Vyrieš príklad a pridaj si 5 minút. Dnes ešte 2×."
                    : "Druhý raz to bude rovnica. Dnes ešte 1×.")
                 : "Dnes si už pridal \(UsageTracker.maxBonuses)×. Zajtra znova.")
                .font(.system(size: 13))
                .foregroundColor(.secondary)
                .multilineTextAlignment(.center)
        }
    }

    private func solveView(_ p: MathProblem) -> some View {
        VStack(spacing: 16) {
            Text(p.isEquation ? "Vyrieš rovnicu" : "Vyrieš príklad")
                .font(.system(size: 22, weight: .bold))
            Text(p.isEquation ? p.text : "\(p.text) = ?")
                .font(.system(size: 36, weight: .bold, design: .rounded))
                .monospacedDigit()
                .modifier(Shake(amount: shake))
            if p.isEquation {
                Text("x = ?")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundColor(.secondary)
            }
            TextField(p.isEquation ? "x" : "Výsledok", text: $answer)
                .keyboardType(.numberPad)
                .multilineTextAlignment(.center)
                .font(.system(size: 28, weight: .semibold, design: .rounded))
                .padding(.vertical, 12)
                .background(Color.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .focused($focused)
            if wrong {
                Text("To nie je správne, skús znova")
                    .font(.system(size: 15))
                    .foregroundColor(.orange)
            }
            Button {
                check(p)
            } label: {
                Text("Overiť")
                    .font(.system(size: 17, weight: .semibold))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .buttonBorderShape(.capsule)
            .disabled(answer.isEmpty)
            Button("Zrušiť") {
                problem = nil
                answer = ""
                wrong = false
            }
            .foregroundColor(.secondary)
        }
        .onAppear { focused = true }
    }

    private func startProblem() {
        problem = MathProblem.random(level: model.bonusesToday)
        answer = ""
        wrong = false
        justAdded = false
    }

    private func check(_ p: MathProblem) {
        if Int(answer.trimmingCharacters(in: .whitespaces)) == p.answer {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            model.addBonus()
            problem = nil
            answer = ""
            wrong = false
            justAdded = true
        } else {
            UINotificationFeedbackGenerator().notificationOccurred(.error)
            wrong = true
            answer = ""
            if !reduceMotion {
                withAnimation(.linear(duration: 0.4)) { shake += 1 }
            }
        }
    }
}

// MARK: - Nastavenia

struct SettingsView: View {
    @ObservedObject var model: WebModel
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationView {
            Form {
                Section {
                    Toggle("Apple štýl", isOn: $model.appleStyle)
                } header: {
                    Text("Vzhľad")
                } footer: {
                    Text("Príspevky v zaoblených kartách, systémové písmo iPhonu a čísla na profile v karte. Vypni, ak chceš Instagram v pôvodnom vzhľade.")
                }
                Section {
                    LabeledContent("Denný limit", value: "\(UsageTracker.baseMinutes) min")
                    LabeledContent("Použité dnes", value: "\(model.usedMinutes) min")
                    LabeledContent("Pridané minúty dnes", value: "\(model.bonusesToday) z \(UsageTracker.maxBonuses)")
                } header: {
                    Text("Čas")
                }
                Section {
                    Text("Potiahni prstom od okraja obrazovky a prepneš sa na vedľajšiu záložku: Domov · Správy · Hľadať · Profil. V chate ťa potiahnutie od ľavého okraja vráti na zoznam chatov.")
                        .font(.footnote)
                        .foregroundColor(.secondary)
                } header: {
                    Text("Gestá")
                }
            }
            .navigationTitle("Nastavenia")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Hotovo") { dismiss() }
                }
            }
        }
        .preferredColorScheme(.dark)
    }
}

// MARK: - Denný limit používania

final class UsageTracker {
    static let baseMinutes = 40      // ← základný denný limit
    static let bonusMinutes = 5      // ← koľko pridá jeden vyriešený príklad
    static let maxBonuses = 2        // ← koľkokrát za deň

    private let defaults = UserDefaults.standard
    private var timer: Timer?
    private var lastState: Bool?
    var onChange: ((Bool) -> Void)?
    var onTick: (() -> Void)?

    private var today: String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
    var usedSeconds: Int { defaults.integer(forKey: "usage-" + today) }
    var bonusesToday: Int { defaults.integer(forKey: "bonus-" + today) }
    var limitSeconds: Int { (Self.baseMinutes + Self.bonusMinutes * bonusesToday) * 60 }
    var limitReached: Bool { usedSeconds >= limitSeconds }
    var remainingMinutes: Int {
        let left = max(0, limitSeconds - usedSeconds)
        return Int((Double(left) / 60).rounded(.up))
    }

    // jednorazový reset bonusov pri novej verzii apky
    func resetBonusesOnce(tag: String) {
        let key = "bonusReset-" + tag
        guard !defaults.bool(forKey: key) else { return }
        defaults.set(0, forKey: "bonus-" + today)
        defaults.set(true, forKey: key)
    }

    func start() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in self?.tick(5) }
        report()
    }

    func stop() {
        timer?.invalidate()
        timer = nil
    }

    func addBonus() {
        guard bonusesToday < Self.maxBonuses else { return }
        defaults.set(bonusesToday + 1, forKey: "bonus-" + today)
        report()
    }

    private func tick(_ seconds: Int) {
        defaults.set(usedSeconds + seconds, forKey: "usage-" + today)
        report()
    }

    // ohlási zmenu stavu (aj prechod cez polnoc, keď sa limit znova uvoľní)
    func report() {
        let now = limitReached
        if now != lastState {
            lastState = now
            onChange?(now)
        }
        onTick?()
    }
}

// Slabý odkaz, aby sa správy z webu a model navzájom nedržali v pamäti
final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WebModel?
    init(_ target: WebModel) { self.target = target }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.receive(message)
    }
}

// MARK: - Web a logika

enum SwipeTarget {
    case tab(AppTab)
    case back
}

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, UIGestureRecognizerDelegate {
    static let home = URL(string: "https://www.instagram.com/")!
    static let inbox = URL(string: "https://www.instagram.com/direct/inbox/")!
    static let search = URL(string: "https://www.instagram.com/explore/")!

    let webView: WKWebView
    private let usage = UsageTracker()
    private let mainScript: String
    private var urlObservation: NSKeyValueObservation?
    private var profilePath: String? = UserDefaults.standard.string(forKey: "profilePath")

    static let barHeight: CGFloat = 70

    @Published var currentTab: AppTab? = .home
    @Published var barOverContent = true {
        didSet { updateInsets() }
    }
    @Published var keyboardVisible = false
    @Published var inStories = false {
        didSet { updateInsets() }
    }
    @Published var appleStyle: Bool = (UserDefaults.standard.object(forKey: "appleStyle") as? Bool) ?? true {
        didSet {
            UserDefaults.standard.set(appleStyle, forKey: "appleStyle")
            reinstallScripts()
            let js = "window.__igcleanApple = \(appleStyle ? "true" : "false"); window.dispatchEvent(new Event('igclean-theme'));"
            webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }
    private var currentPath = "/"
    private var swipeSnapshot: UIView?
    private var swipeCover: UIView?
    @Published var remainingMinutes = UsageTracker.baseMinutes
    @Published var usedMinutes = 0
    @Published var limitMinutes = UsageTracker.baseMinutes
    @Published var limitReached = false
    @Published var bonusesToday = 0

    var progress: CGFloat {
        guard limitMinutes > 0 else { return 1 }
        return min(1, CGFloat(usedMinutes) / CGFloat(limitMinutes))
    }
    var canAddBonus: Bool { bonusesToday < UsageTracker.maxBonuses }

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
        let initialTracker = UsageTracker()
        initialTracker.resetBonusesOnce(tag: "v8")
        let initialApple = (UserDefaults.standard.object(forKey: "appleStyle") as? Bool) ?? true
        Self.installScripts(controller, script: script, limit: initialTracker.limitReached, apple: initialApple)
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        controller.add(WeakMessageHandler(self), name: "igclean")

        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false  // gestá od okraja riešime sami (prepínanie záložiek)
        setupSwipes()
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.underPageBackgroundColor = .black
        updateInsets()

        let refresh = UIRefreshControl()
        refresh.tintColor = .white
        refresh.addTarget(self, action: #selector(pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        urlObservation = webView.observe(\.url, options: [.new]) { [weak self] wv, _ in
            let url = wv.url
            DispatchQueue.main.async { self?.updateTab(for: url) }
        }

        webView.load(URLRequest(url: Self.home))

        // limit: počítame čas len keď je apka na obrazovke
        usage.onChange = { [weak self] reached in self?.applyLimit(reached) }
        usage.onTick = { [weak self] in self?.refreshStats() }
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.usage.start()
        }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.usage.stop()
        }
        nc.addObserver(forName: UIResponder.keyboardWillShowNotification, object: nil, queue: .main) { [weak self] _ in
            self?.keyboardVisible = true
        }
        nc.addObserver(forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main) { [weak self] _ in
            self?.keyboardVisible = false
        }
        usage.start()
    }

    private static func installScripts(_ controller: WKUserContentController, script: String, limit: Bool, apple: Bool) {
        controller.removeAllUserScripts()
        let flag = "window.__igcleanLimit = \(limit ? "true" : "false"); window.__igcleanApple = \(apple ? "true" : "false");"
        controller.addUserScript(WKUserScript(source: flag, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    private func applyLimit(_ reached: Bool) {
        // pre ďalšie načítané stránky
        reinstallScripts()
        // pre stránku, ktorá je práve otvorená
        let js = "window.__igcleanLimit = \(reached ? "true" : "false"); window.dispatchEvent(new Event('igclean-limit'));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    private func reinstallScripts() {
        Self.installScripts(webView.configuration.userContentController, script: mainScript,
                            limit: usage.limitReached, apple: appleStyle)
    }

    private func refreshStats() {
        usedMinutes = usage.usedSeconds / 60
        limitMinutes = usage.limitSeconds / 60
        remainingMinutes = usage.remainingMinutes
        limitReached = usage.limitReached
        bonusesToday = usage.bonusesToday
    }

    func addBonus() {
        usage.addBonus()
        refreshStats()
    }

    // MARK: Lišta

    func go(_ tab: AppTab) {
        UISelectionFeedbackGenerator().selectionChanged()
        currentTab = tab          // zvýrazni hneď, nečakaj na načítanie stránky
        let js = "window.__igcleanGo ? window.__igcleanGo('\(tab.rawValue)') : false"
        webView.evaluateJavaScript(js) { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true {
                self.webView.load(URLRequest(url: self.fallbackURL(tab)))
            }
        }
    }

    func openSaved() {
        currentTab = .profile
        let js = "window.__igcleanGo ? window.__igcleanGo('saved') : false"
        webView.evaluateJavaScript(js) { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true, let prof = self.profilePath,
               let url = URL(string: "https://www.instagram.com" + prof + "saved/") {
                self.webView.load(URLRequest(url: url))
            }
        }
    }

    private func fallbackURL(_ tab: AppTab) -> URL {
        switch tab {
        case .home: return Self.home
        case .search: return Self.search
        case .messages: return Self.inbox
        case .profile: return URL(string: "https://www.instagram.com" + (profilePath ?? "/")) ?? Self.home
        }
    }

    // obsah sa dá doscrollovať až nad sklenenú lištu
    private func updateInsets() {
        let bottom: CGFloat = (barOverContent && !inStories) ? Self.barHeight : 0   // spodný okraj iPhonu pridá WebKit sám
        webView.scrollView.contentInset.bottom = bottom
        webView.scrollView.verticalScrollIndicatorInsets.bottom = bottom
    }

    private func updateTab(for url: URL?) {
        var path = url?.path ?? "/"
        if !path.hasSuffix("/") { path += "/" }
        currentPath = path
        let inThread = path.hasPrefix("/direct/t/")
        if barOverContent == inThread { barOverContent = !inThread }
        let stories = path.hasPrefix("/stories/")
        if inStories != stories { inStories = stories }
        if path == "/" {
            currentTab = .home
        } else if path.hasPrefix("/explore") {
            currentTab = .search
        } else if path.hasPrefix("/direct") {
            currentTab = .messages
        } else if let prof = profilePath, path.lowercased().hasPrefix(prof.lowercased()) {
            currentTab = .profile
        } else {
            currentTab = nil
        }
    }

    // MARK: Gestá od okraja: prepínanie záložiek ako v apke Instagramu

    private func setupSwipes() {
        let left = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePan(_:)))
        left.edges = .left
        let right = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePan(_:)))
        right.edges = .right
        for g in [left, right] {
            g.delegate = self
            webView.addGestureRecognizer(g)
        }
    }

    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
        true
    }

    private func swipeTarget(fromLeftEdge: Bool) -> SwipeTarget? {
        if inStories || keyboardVisible { return nil }
        if currentPath.hasPrefix("/direct/t/") {
            return fromLeftEdge ? .tab(.messages) : nil       // z chatu späť na zoznam chatov
        }
        guard let tab = currentTab else {
            return (fromLeftEdge && webView.canGoBack) ? .back : nil
        }
        let all = AppTab.allCases
        guard let i = all.firstIndex(of: tab) else { return nil }
        let j = fromLeftEdge ? i - 1 : i + 1
        guard all.indices.contains(j) else { return nil }
        return .tab(all[j])
    }

    // pri okraji (žiadna ďalšia záložka) obsah len jemne povolí, ako guma
    private func rubberband(_ x: CGFloat, _ dimension: CGFloat) -> CGFloat {
        let c: CGFloat = 0.55
        return (x * dimension * c) / (dimension + c * abs(x))
    }

    @objc private func edgePan(_ g: UIScreenEdgePanGestureRecognizer) {
        let fromLeft = g.edges == .left
        let width = max(webView.bounds.width, 1)
        let tx = g.translation(in: webView).x
        let vx = g.velocity(in: webView).x
        let direction: CGFloat = fromLeft ? 1 : -1
        let target = swipeTarget(fromLeftEdge: fromLeft)

        switch g.state {
        case .began:
            if inStories || keyboardVisible { return }
            beginSwipe()
        case .changed:
            var x = tx * direction > 0 ? tx : 0
            if target == nil { x = rubberband(x, width) }
            swipeSnapshot?.transform = CGAffineTransform(translationX: x, y: 0)
        case .ended, .cancelled, .failed:
            let progress = tx * direction / width
            let commit = target != nil && g.state == .ended && (progress > 0.3 || vx * direction > 500)
            finishSwipe(commit: commit, direction: direction, velocity: vx, target: target)
        default:
            break
        }
    }

    private func beginSwipe() {
        guard swipeSnapshot == nil, let snap = webView.snapshotView(afterScreenUpdates: false) else { return }
        let cover = UIView(frame: webView.bounds)
        cover.backgroundColor = .black
        snap.frame = webView.bounds
        snap.layer.shadowColor = UIColor.black.cgColor
        snap.layer.shadowOpacity = 0.5
        snap.layer.shadowRadius = 20
        webView.addSubview(cover)
        webView.addSubview(snap)
        swipeCover = cover
        swipeSnapshot = snap
    }

    private func finishSwipe(commit: Bool, direction: CGFloat, velocity: CGFloat, target: SwipeTarget?) {
        guard let snap = swipeSnapshot else { return }
        let cover = swipeCover
        swipeSnapshot = nil
        swipeCover = nil
        let width = webView.bounds.width
        let current = snap.transform.tx

        if commit, let target = target {
            let remaining = max(width - abs(current), 1)
            // obsah pokračuje presne rýchlosťou prsta, pružina bez odskoku
            UIView.animate(withDuration: 0.35, delay: 0, usingSpringWithDamping: 1,
                           initialSpringVelocity: abs(velocity) / remaining,
                           options: [.allowUserInteraction, .beginFromCurrentState]) {
                snap.transform = CGAffineTransform(translationX: direction * width, y: 0)
            } completion: { _ in
                snap.removeFromSuperview()
            }
            switch target {
            case .tab(let t): go(t)
            case .back: webView.goBack()
            }
            UIView.animate(withDuration: 0.25, delay: 0.3, options: [.allowUserInteraction]) {
                cover?.alpha = 0
            } completion: { _ in
                cover?.removeFromSuperview()
            }
        } else {
            UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 1, initialSpringVelocity: 0,
                           options: [.allowUserInteraction, .beginFromCurrentState]) {
                snap.transform = .identity
            } completion: { _ in
                snap.removeFromSuperview()
                cover?.removeFromSuperview()
            }
        }
    }

    func receive(_ message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let prof = body["profil"] as? String else { return }
        profilePath = prof
        UserDefaults.standard.set(prof, forKey: "profilePath")
        updateTab(for: webView.url)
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

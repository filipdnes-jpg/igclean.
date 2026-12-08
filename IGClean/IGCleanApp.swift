import SwiftUI
import WebKit
import UIKit
import AVFoundation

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
        // v stories a v otvorenom chate lišta nie je (chat má dole vlastné pole na písanie)
        let showBar = !model.keyboardVisible && !model.inStories && model.barOverContent
        let glass = (model.barOverContent && showBar) || model.inStories
        ZStack(alignment: .bottom) {
            ZStack(alignment: .top) {
                WebContainer(view: model.container)
                    .ignoresSafeArea(.container, edges: glass ? .bottom : [])
                if model.atHomeRoot && showBar {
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
    let view: TabContainerView
    func makeUIView(context: Context) -> TabContainerView { view }
    func updateUIView(_ uiView: TabContainerView, context: Context) {}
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

    var hint = "x = ?"

    // level 0 = ťažký príklad, level 1 = ťažká rovnica
    static func random(level: Int) -> MathProblem {
        level >= 1 ? equation() : arithmetic()
    }

    private static func term(_ k: Int, _ v: String, first: Bool = false) -> String {
        let abs = Swift.abs(k)
        let body = abs == 1 && !v.isEmpty ? v : "\(abs)\(v)"
        if first { return k < 0 ? "−" + body : body }
        return (k < 0 ? " − " : " + ") + body
    }

    static func equation() -> MathProblem {
        switch Int.random(in: 0...2) {
        case 0:
            // sústava dvoch rovníc, pýtame sa na x
            let x = Int.random(in: 4...19), y = Int.random(in: 3...17)
            var a1 = 0, b1 = 0, a2 = 0, b2 = 0
            repeat {
                a1 = Int.random(in: 2...9); b1 = Int.random(in: 2...9)
                a2 = Int.random(in: 2...9); b2 = -Int.random(in: 2...9)
            } while a1 * b2 == a2 * b1
            let c1 = a1 * x + b1 * y, c2 = a2 * x + b2 * y
            let text = "\(term(a1, "x", first: true))\(term(b1, "y")) = \(c1)\n\(term(a2, "x", first: true))\(term(b2, "y")) = \(c2)"
            return MathProblem(text: text, answer: x, isEquation: true)
        case 1:
            // kvadratická rovnica, kladný koreň
            let r1 = Int.random(in: 4...17), r2 = -Int.random(in: 3...14)
            let bq = -(r1 + r2), cq = r1 * r2
            var text = "x²"
            if bq != 0 { text += term(bq, "x") }
            text += term(cq, "") + " = 0"
            return MathProblem(text: text, answer: r1, isEquation: true, hint: "kladné x = ?")
        default:
            // rovnica so zlomkom
            let x = Int.random(in: 5...21), c = Int.random(in: 3...7), a = Int.random(in: 2...9)
            var bb = Int.random(in: 4...30)
            while (a * x + bb) % c != 0 { bb += 1 }
            let v = (a * x + bb) / c
            var d = 2
            while d * x - v < 3 { d += 1 }
            let e = d * x - v
            return MathProblem(text: "(\(a)x + \(bb)) ÷ \(c) = \(d)x − \(e)", answer: x, isEquation: true)
        }
    }

    static func arithmetic() -> MathProblem {
        switch Int.random(in: 0...2) {
        case 0:
            let a = Int.random(in: 137...789)
            let b = Int.random(in: 23...89)
            return MathProblem(text: "\(a) × \(b)", answer: a * b)
        case 1:
            let q = Int.random(in: 47...189)
            let b = Int.random(in: 17...48)
            return MathProblem(text: "\(q * b) ÷ \(b)", answer: q)
        default:
            let a = Int.random(in: 31...69)
            let b = Int.random(in: 12...39)
            let c = Int.random(in: 12...39)
            return MathProblem(text: "\(a)² − \(b) × \(c)", answer: a * a - b * c)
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
                    ? "Vyrieš ťažký príklad a pridaj si 5 minút na Domov. Dnes ešte 2×."
                    : "Druhý raz to bude ťažká rovnica. Dnes ešte 1×.")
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
                .font(.system(size: 32, weight: .bold, design: .rounded))
                .multilineTextAlignment(.center)
                .lineLimit(3)
                .minimumScaleFactor(0.5)
                .monospacedDigit()
                .modifier(Shake(amount: shake))
            if p.isEquation {
                Text(p.hint)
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
                    Text("Príspevky v zaoblených kartách, systémové písmo iPhonu a profil v kartách.")
                }
                Section {
                    Picker("Chat", selection: $model.chatStyle) {
                        Text("Original").tag("original")
                        Text("Glass").tag("glass")
                        Text("Sexo").tag("sexo")
                    }
                    .pickerStyle(.segmented)
                } header: {
                    Text("Chat")
                } footer: {
                    Text("Original: správy ako v Instagrame. Glass: sklenené karty na farebnej tapete. Sexo: chaty ako stĺpec veľkých profiloviek, poznámky a ďalšie veci v menu vpravo hore, svetlý alebo tmavý režim len pre chaty.")
                }
                Section {
                    LabeledContent("Limit na Domov", value: "\(UsageTracker.baseMinutes) min denne")
                    LabeledContent("Na Domov dnes", value: "\(model.usedMinutes) min")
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
    static let baseMinutes = 10      // ← denný limit na záložku Domov
    static let bonusMinutes = 5      // ← koľko pridá jeden vyriešený príklad
    static let maxBonuses = 2        // ← koľkokrát za deň

    private let defaults = UserDefaults.standard
    private var timer: Timer?
    private var lastState: Bool?
    var onChange: ((Bool) -> Void)?
    var onTick: (() -> Void)?
    var shouldCount: () -> Bool = { true }   // čas beží len na Domov

    private var today: String {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
    var usedSeconds: Int { defaults.integer(forKey: "home-usage-" + today) }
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
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick(1) }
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
        guard shouldCount() else { report(); return }
        defaults.set(usedSeconds + seconds, forKey: "home-usage-" + today)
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
    case tab(AppTab)      // susedná záložka (iný web)
    case backInPlace      // späť v rámci tej istej záložky (napr. z chatu na zoznam chatov)
}

// Kontajner so štyrmi webmi – jeden na každú záložku, ako v skutočnej apke.
// Prepnutie záložky je okamžité a každá si pamätá, kde si skončil.
final class TabContainerView: UIView {
    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .black
        clipsToBounds = true
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) nie je podporovaný") }

    override func layoutSubviews() {
        super.layoutSubviews()
        for v in subviews {
            v.bounds = CGRect(origin: .zero, size: bounds.size)
            v.center = CGPoint(x: bounds.midX, y: bounds.midY)
        }
    }
}

final class WebModel: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, UIGestureRecognizerDelegate {
    static let barHeight: CGFloat = 70
    static let base = "https://www.instagram.com"

    let container = TabContainerView(frame: UIScreen.main.bounds)
    private var webViews: [AppTab: WKWebView] = [:]
    private var paths: [AppTab: String] = [:]
    private var observations: [AppTab: NSKeyValueObservation] = [:]
    private let controller = WKUserContentController()
    private let usage = UsageTracker()
    private let mainScript: String
    private var profilePath: String? = UserDefaults.standard.string(forKey: "profilePath")

    @Published var currentTab: AppTab = .home
    @Published var atHomeRoot = true
    @Published var barOverContent = true
    @Published var inStories = false
    @Published var keyboardVisible = false
    @Published var remainingMinutes = UsageTracker.baseMinutes
    @Published var usedMinutes = 0
    @Published var limitMinutes = UsageTracker.baseMinutes
    @Published var limitReached = false
    @Published var bonusesToday = 0
    @Published var appleStyle: Bool = (UserDefaults.standard.object(forKey: "appleStyle") as? Bool) ?? true {
        didSet {
            UserDefaults.standard.set(appleStyle, forKey: "appleStyle")
            reinstallScripts()
            runEverywhere("window.__igcleanApple = \(appleStyle ? "true" : "false"); window.dispatchEvent(new Event('igclean-theme'));")
        }
    }

    @Published var chatStyle: String = UserDefaults.standard.string(forKey: "chatStyle")
        ?? (((UserDefaults.standard.object(forKey: "appleChat") as? Bool) ?? true) ? "glass" : "original") {
        didSet {
            UserDefaults.standard.set(chatStyle, forKey: "chatStyle")
            reinstallScripts()
            runEverywhere("window.__igcleanChat = '\(chatStyle)'; window.dispatchEvent(new Event('igclean-theme'));")
        }
    }

    var progress: CGFloat {
        guard limitMinutes > 0 else { return 1 }
        return min(1, CGFloat(usedMinutes) / CGFloat(limitMinutes))
    }
    var canAddBonus: Bool { bonusesToday < UsageTracker.maxBonuses }

    // stav rozpracovaného potiahnutia od okraja
    private var panTarget: SwipeTarget?
    private var panIncoming: WKWebView?
    private var panSnapshot: UIView?
    private var panCover: UIView?

    override init() {
        var script = ""
        if let path = Bundle.main.path(forResource: "inject", ofType: "js"),
           let js = try? String(contentsOfFile: path, encoding: .utf8) {
            script = js
        }
        mainScript = script
        super.init()

        usage.resetBonusesOnce(tag: "v9")
        reinstallScripts()
        controller.add(WeakMessageHandler(self), name: "igclean")

        setupSwipes()
        show(.home)

        // ostatné záložky načítame chvíľu po štarte, aby boli pripravené
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
            for tab in AppTab.allCases { _ = self?.webView(for: tab) }
        }

        // limit: počítame čas len keď je apka na obrazovke
        usage.shouldCount = { [weak self] in
            guard let self else { return false }
            return self.currentTab == .home && !self.inStories && !self.usage.limitReached
        }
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

    // MARK: Weby pre záložky

    private func rootURL(_ tab: AppTab) -> URL {
        let path: String
        switch tab {
        case .home: path = "/"
        case .messages: path = "/direct/inbox/"
        case .search: path = "/explore/"
        case .profile: path = profilePath ?? "/"
        }
        return URL(string: Self.base + path) ?? URL(string: Self.base)!
    }

    private func webView(for tab: AppTab) -> WKWebView {
        if let existing = webViews[tab] { return existing }

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()          // prihlásenie zdieľajú všetky záložky
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .audio   // nič nehrá nahlas samo od seba
        config.applicationNameForUserAgent = "Version/18.0 Mobile/15E148 Safari/604.1"
        config.userContentController = controller

        let wv = WKWebView(frame: container.bounds, configuration: config)
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.allowsBackForwardNavigationGestures = false
        wv.isOpaque = false
        wv.backgroundColor = .black
        wv.scrollView.backgroundColor = .black
        wv.underPageBackgroundColor = .black
        wv.isHidden = tab != currentTab

        let refresh = UIRefreshControl()
        refresh.tintColor = .white
        refresh.addTarget(self, action: #selector(pullToRefresh(_:)), for: .valueChanged)
        wv.scrollView.refreshControl = refresh

        observations[tab] = wv.observe(\.url, options: [.new]) { [weak self] view, _ in
            let url = view.url
            DispatchQueue.main.async { self?.urlChanged(tab: tab, url: url) }
        }

        container.addSubview(wv)
        webViews[tab] = wv
        paths[tab] = normalized(rootURL(tab))
        updateInsets(tab)
        wv.load(URLRequest(url: rootURL(tab)))
        return wv
    }

    private func show(_ tab: AppTab) {
        let wv = webView(for: tab)
        for (t, v) in webViews {
            v.transform = .identity
            v.isHidden = t != tab
        }
        container.bringSubviewToFront(wv)
        currentTab = tab
        refreshActiveState()
    }

    private func normalized(_ url: URL?) -> String {
        var path = url?.path ?? "/"
        if !path.hasSuffix("/") { path += "/" }
        return path
    }

    private func urlChanged(tab: AppTab, url: URL?) {
        paths[tab] = normalized(url)
        updateInsets(tab)
        if tab == currentTab { refreshActiveState() }
    }

    private func refreshActiveState() {
        let path = paths[currentTab] ?? "/"
        let stories = path.hasPrefix("/stories/")
        let thread = path.hasPrefix("/direct/t/")
        if inStories != stories { inStories = stories }
        if barOverContent == thread { barOverContent = !thread }
        let homeRoot = currentTab == .home && path == "/"
        if atHomeRoot != homeRoot { atHomeRoot = homeRoot }
    }

    // obsah sa dá doscrollovať až nad sklenenú lištu (spodný okraj iPhonu pridá WebKit sám)
    private func updateInsets(_ tab: AppTab) {
        guard let wv = webViews[tab] else { return }
        let path = paths[tab] ?? "/"
        let glass = !path.hasPrefix("/direct/t/") && !path.hasPrefix("/stories/")
        let bottom: CGFloat = glass ? Self.barHeight : 0
        wv.scrollView.contentInset.bottom = bottom
        wv.scrollView.verticalScrollIndicatorInsets.bottom = bottom
    }

    private func runEverywhere(_ js: String) {
        for wv in webViews.values { wv.evaluateJavaScript(js, completionHandler: nil) }
    }

    // MARK: Skripty, limit, téma

    private func reinstallScripts() {
        controller.removeAllUserScripts()
        let flag = "window.__igcleanLimit = \(usage.limitReached ? "true" : "false"); window.__igcleanApple = \(appleStyle ? "true" : "false"); window.__igcleanChat = '\(chatStyle)';"
        controller.addUserScript(WKUserScript(source: flag, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(WKUserScript(source: mainScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    private func applyLimit(_ reached: Bool) {
        reinstallScripts()
        runEverywhere("window.__igcleanLimit = \(reached ? "true" : "false"); window.dispatchEvent(new Event('igclean-limit'));")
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
        guard tab == currentTab else {
            show(tab)
            return
        }
        // ťuknutie na aktívnu záložku: späť na jej začiatok, alebo hore
        let wv = webView(for: tab)
        let js = "window.__igcleanGo ? window.__igcleanGo('\(tab.rawValue)') : false"
        wv.evaluateJavaScript(js) { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true { wv.load(URLRequest(url: self.rootURL(tab))) }
        }
    }

    func openSaved() {
        show(.profile)
        let wv = webView(for: .profile)
        let js = "window.__igcleanGo ? window.__igcleanGo('saved') : false"
        wv.evaluateJavaScript(js) { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true, let prof = self.profilePath,
               let url = URL(string: Self.base + prof + "saved/") {
                wv.load(URLRequest(url: url))
            }
        }
    }

    func handle(_ url: URL) {
        if url.host == "home" {
            show(.home)
            return
        }
        show(.messages)
        if paths[.messages] != "/direct/inbox/" {
            webView(for: .messages).load(URLRequest(url: rootURL(.messages)))
        }
    }

    // Kým nič nehrá nahlas, apka sa mieša s ostatnými (Spotify hrá ďalej).
    // Keď si zapneš zvuk na videu, správa sa ako apka Instagramu (hudba sa stíši).
    private var audioLoud: Bool?
    private func setAudio(loud: Bool) {
        guard audioLoud != loud else { return }
        audioLoud = loud
        let session = AVAudioSession.sharedInstance()
        if loud {
            try? session.setCategory(.playback, mode: .moviePlayback, options: [])
            try? session.setActive(true)
        } else {
            try? session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
            try? session.setActive(true, options: [])
        }
    }

    func receive(_ message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let haptic = body["haptic"] as? String {
            switch haptic {
            case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            return
        }
        guard let prof = body["profil"] as? String else { return }
        profilePath = prof
        UserDefaults.standard.set(prof, forKey: "profilePath")
        // záložka Profil sa otvorila skôr, než sme poznali tvoje meno: načítaj ju teraz
        if let wv = webViews[.profile], paths[.profile] == "/" {
            wv.load(URLRequest(url: rootURL(.profile)))
        }
    }

    @objc private func pullToRefresh(_ sender: UIRefreshControl) {
        (sender.superview?.superview as? WKWebView)?.reload()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { sender.endRefreshing() }
    }

    // MARK: Gestá od okraja – prepínanie záložiek ako v apke Instagramu

    private func setupSwipes() {
        let left = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePan(_:)))
        left.edges = .left
        let right = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePan(_:)))
        right.edges = .right
        for g in [left, right] {
            g.delegate = self
            container.addGestureRecognizer(g)
        }
    }

    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
        true
    }

    private func swipeTarget(fromLeftEdge: Bool) -> SwipeTarget? {
        if inStories || keyboardVisible { return nil }
        let path = paths[currentTab] ?? "/"
        let wv = webViews[currentTab]
        // nie si na začiatku záložky (chat, cudzí profil, príspevok): zľava = späť
        if path != normalized(rootURL(currentTab)) || path.hasPrefix("/direct/t/") {
            if fromLeftEdge && (wv?.canGoBack == true || path.hasPrefix("/direct/t/")) { return .backInPlace }
            if fromLeftEdge { return nil }
        }
        let all = AppTab.allCases
        guard let i = all.firstIndex(of: currentTab) else { return nil }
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
        let width = max(container.bounds.width, 1)
        let direction: CGFloat = fromLeft ? 1 : -1
        let tx = g.translation(in: container).x
        let vx = g.velocity(in: container).x
        guard let current = webViews[currentTab] else { return }

        switch g.state {
        case .began:
            guard !inStories, !keyboardVisible else { return }
            panTarget = swipeTarget(fromLeftEdge: fromLeft)
            switch panTarget {
            case .tab(let t)?:
                let incoming = webView(for: t)
                incoming.isHidden = false
                incoming.transform = CGAffineTransform(translationX: -direction * width, y: 0)
                panIncoming = incoming
            case .backInPlace?:
                if let snap = current.snapshotView(afterScreenUpdates: false) {
                    let cover = UIView(frame: container.bounds)
                    cover.backgroundColor = .black
                    snap.frame = container.bounds
                    snap.layer.shadowColor = UIColor.black.cgColor
                    snap.layer.shadowOpacity = 0.5
                    snap.layer.shadowRadius = 20
                    container.addSubview(cover)
                    container.addSubview(snap)
                    panCover = cover
                    panSnapshot = snap
                }
            case nil:
                break
            }

        case .changed:
            var x = tx * direction > 0 ? tx : 0
            if panTarget == nil { x = rubberband(x, width) }
            if let snap = panSnapshot {
                snap.transform = CGAffineTransform(translationX: x, y: 0)
            } else {
                current.transform = CGAffineTransform(translationX: x, y: 0)
                panIncoming?.transform = CGAffineTransform(translationX: x - direction * width, y: 0)
            }

        case .ended, .cancelled, .failed:
            let progress = tx * direction / width
            let commit = panTarget != nil && g.state == .ended && (progress > 0.3 || vx * direction > 500)
            finishPan(commit: commit, direction: direction, velocity: vx, current: current)

        default:
            break
        }
    }

    private func finishPan(commit: Bool, direction: CGFloat, velocity: CGFloat, current: WKWebView) {
        let width = container.bounds.width
        let target = panTarget
        let incoming = panIncoming
        let snap = panSnapshot
        let cover = panCover
        panTarget = nil
        panIncoming = nil
        panSnapshot = nil
        panCover = nil

        let moved = snap?.transform.tx ?? current.transform.tx
        let remaining = max(width - abs(moved), 1)
        // pokračuje presne rýchlosťou prsta, pružina bez odskoku
        let springVelocity = commit ? abs(velocity) / remaining : 0
        func spring(_ animations: @escaping () -> Void, _ completion: @escaping () -> Void) {
            UIView.animate(withDuration: 0.38, delay: 0, usingSpringWithDamping: 1,
                           initialSpringVelocity: springVelocity,
                           options: [.allowUserInteraction, .beginFromCurrentState],
                           animations: animations,
                           completion: { _ in completion() })
        }

        switch (commit, target) {
        case (true, .tab(let t)?):
            UISelectionFeedbackGenerator().selectionChanged()
            currentTab = t
            refreshActiveState()
            spring({
                current.transform = CGAffineTransform(translationX: direction * width, y: 0)
                incoming?.transform = .identity
            }, {
                current.isHidden = true
                current.transform = .identity
                if let incoming = incoming { self.container.bringSubviewToFront(incoming) }
            })

        case (true, .backInPlace?):
            let path = paths[currentTab] ?? "/"
            if current.canGoBack {
                current.goBack()
            } else if path.hasPrefix("/direct/t/") {
                current.load(URLRequest(url: rootURL(.messages)))
            }
            spring({
                snap?.transform = CGAffineTransform(translationX: direction * width, y: 0)
            }, {
                snap?.removeFromSuperview()
            })
            UIView.animate(withDuration: 0.25, delay: 0.3, options: [.allowUserInteraction], animations: {
                cover?.alpha = 0
            }, completion: { _ in
                cover?.removeFromSuperview()
            })

        default:
            spring({
                current.transform = .identity
                snap?.transform = .identity
                incoming?.transform = CGAffineTransform(translationX: -direction * width, y: 0)
            }, {
                incoming?.isHidden = true
                incoming?.transform = .identity
                snap?.removeFromSuperview()
                cover?.removeFromSuperview()
            })
        }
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

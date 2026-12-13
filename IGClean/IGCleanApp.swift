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

// Úlohy na +5 minút: dajú sa vyrátať v hlave, ale treba sa zamyslieť
enum AngleFigure {
    case triangle(alpha: Int, beta: Int, ask: Int)      // ask: 0 = A, 1 = B, 2 = C
    case isosceles(apex: Int, askApex: Bool)
    case straight(angle: Int, givenRight: Bool)
    case exterior(alpha: Int, gamma: Int)               // vonkajší uhol pri B
}

struct MathProblem {
    enum Kind { case equation, word, angle }
    let kind: Kind
    let text: String
    let answer: Int
    var hint = "x = ?"
    var figure: AngleFigure? = nil

    var title: String {
        switch kind {
        case .equation: return "Vyrieš rovnicu"
        case .word: return "Slovná úloha"
        case .angle: return "Vypočítaj uhol"
        }
    }

    // level 0 = slovná úloha alebo uhol, level 1 = rovnica alebo ťažšia úloha
    static func random(level: Int) -> MathProblem {
        if level >= 1 {
            switch Int.random(in: 0...3) {
            case 0, 1: return equation()
            case 2: return hardWord()
            default: return angle(hard: true)
            }
        }
        return Bool.random() ? word() : angle(hard: false)
    }

    static func angle(hard: Bool) -> MathProblem {
        if hard {
            if Bool.random() {
                let a = Int.random(in: 4...10) * 5, g = Int.random(in: 5...12) * 5
                return MathProblem(kind: .angle, text: "Aký veľký je vonkajší uhol označený otáznikom?",
                                   answer: a + g, hint: "uhol v stupňoch", figure: .exterior(alpha: a, gamma: g))
            }
            // rovnoramenný: daný uhol pri základni, pýtame sa na uhol oproti
            let base = Int.random(in: 7...15) * 5
            return MathProblem(kind: .angle, text: "Trojuholník je rovnoramenný. Aký veľký je uhol pri vrchole?",
                               answer: 180 - 2 * base, hint: "uhol v stupňoch", figure: .isosceles(apex: 180 - 2 * base, askApex: true))
        }
        switch Int.random(in: 0...2) {
        case 0:
            let a = Int.random(in: 7...14) * 5, b = Int.random(in: 6...13) * 5
            let ask = Int.random(in: 0...2)
            let ans = ask == 0 ? a : ask == 1 ? b : 180 - a - b
            return MathProblem(kind: .angle, text: "Aký veľký je uhol označený otáznikom?",
                               answer: ans, hint: "uhol v stupňoch", figure: .triangle(alpha: a, beta: b, ask: ask))
        case 1:
            let apex = Int.random(in: 4...20) * 5
            let apexEven = apex % 10 == 0 ? apex : apex + 5   // aby vyšlo celé číslo
            return MathProblem(kind: .angle, text: "Trojuholník je rovnoramenný. Aký veľký je uhol pri základni?",
                               answer: (180 - apexEven) / 2, hint: "uhol v stupňoch", figure: .isosceles(apex: apexEven, askApex: false))
        default:
            let ang = Int.random(in: 5...16) * 5 + (Bool.random() ? 0 : 3)
            return MathProblem(kind: .angle, text: "Čiara je rovná. Aký veľký je uhol označený otáznikom?",
                               answer: 180 - ang, hint: "uhol v stupňoch", figure: .straight(angle: ang, givenRight: Bool.random()))
        }
    }

    static func equation() -> MathProblem {
        switch Int.random(in: 0...3) {
        case 0:
            // a(x − b) + c x = d x + e
            let x = Int.random(in: 4...15), a = Int.random(in: 2...5), b = Int.random(in: 1...6)
            let c = Int.random(in: 1...4), d = Int.random(in: 1...(a + c - 1))
            let e = a * (x - b) + c * x - d * x
            guard e > 0 else { return equation() }
            let cx = c == 1 ? "x" : "\(c)x", dx = d == 1 ? "x" : "\(d)x"
            return MathProblem(kind: .equation, text: "\(a)(x − \(b)) + \(cx) = \(dx) + \(e)", answer: x)
        case 1:
            // x/a + x/b = c
            let pairs = [(2, 3), (3, 4), (2, 5), (3, 6), (4, 6), (2, 6), (4, 5)]
            let (p, q) = pairs.randomElement()!
            let l = p * q / gcd(p, q)
            let x = l * Int.random(in: 1...4)
            return MathProblem(kind: .equation, text: "x/\(p) + x/\(q) = \(x / p + x / q)", answer: x)
        case 2:
            // jednoduchá sústava
            let x = Int.random(in: 6...25), y = Int.random(in: 2...(x - 1))
            return MathProblem(kind: .equation, text: "x + y = \(x + y)\nx − y = \(x - y)", answer: x)
        default:
            // ax − b = cx + d
            let x = Int.random(in: 3...14), c = Int.random(in: 1...5), a = c + Int.random(in: 2...5)
            let b = Int.random(in: 2...20), d = (a - c) * x - b
            guard d > 0 else { return equation() }
            let cx = c == 1 ? "x" : "\(c)x"
            return MathProblem(kind: .equation, text: "\(a)x − \(b) = \(cx) + \(d)", answer: x)
        }
    }

    static func word() -> MathProblem {
        switch Int.random(in: 0...5) {
        case 0:
            let v = [40, 60, 80, 100, 120].randomElement()!, m = [15, 30, 45].randomElement()!, h = Int.random(in: 1...3)
            return MathProblem(kind: .word, text: "Auto ide stálou rýchlosťou \(v) km/h. Koľko kilometrov prejde za \(h) h \(m) min?",
                               answer: v * h + v * m / 60, hint: "kilometre")
        case 1:
            let pct = [10, 20, 25, 30, 40, 50].randomElement()!, price = [20, 40, 60, 80, 120, 200].randomElement()!
            return MathProblem(kind: .word, text: "Mikina stojí \(price) €. Je zlacnená o \(pct) %. Koľko stojí po zľave?",
                               answer: price - price * pct / 100, hint: "eurá")
        case 2:
            let w = [2, 3, 4, 6].randomElement()!, d = [6, 8, 12, 18, 24].randomElement()!
            let w2 = [2, 3, 4, 6, 8, 12].filter { $0 != w && (w * d) % $0 == 0 }.randomElement() ?? w * 2
            return MathProblem(kind: .word, text: "\(w) maliari vymaľujú dom za \(d) dní. Za koľko dní by ho vymaľovalo \(w2) maliarov rovnako rýchlo?",
                               answer: w * d / w2, hint: "dni")
        case 3:
            let son = Int.random(in: 6...16), k = Int.random(in: 3...4)
            return MathProblem(kind: .word, text: "Otec je \(k)× starší ako syn. Spolu majú \(son * (k + 1)) rokov. Koľko rokov má syn?",
                               answer: son, hint: "roky")
        case 4:
            let a = Int.random(in: 3...9), b = Int.random(in: 4...12)
            return MathProblem(kind: .word, text: "Obdĺžnik má obvod \(2 * (a + b)) cm a jedna strana má \(a) cm. Aký je jeho obsah?",
                               answer: a * b, hint: "cm²")
        default:
            let pen = Int.random(in: 2...6), book = pen + Int.random(in: 3...9)
            let p = Int.random(in: 2...4), k = Int.random(in: 1...3)
            return MathProblem(kind: .word, text: "Pero stojí \(pen) € a zošit o \(book - pen) € viac. Kúpiš \(p) pier a \(k) zošity. Koľko zaplatíš?",
                               answer: p * pen + k * book, hint: "eurá")
        }
    }

    static func hardWord() -> MathProblem {
        switch Int.random(in: 0...2) {
        case 0:
            // o koľko rokov bude otec 2× starší
            let son = Int.random(in: 4...12), years = Int.random(in: 2...10), dad = 2 * (son + years) - years
            return MathProblem(kind: .word, text: "Otec má \(dad) rokov, syn \(son). O koľko rokov bude otec presne dvakrát starší ako syn?",
                               answer: years, hint: "roky")
        case 1:
            // dva vlaky oproti sebe
            let v1 = [60, 80, 90, 100].randomElement()!, v2 = [40, 60, 70, 80].randomElement()!, t = Int.random(in: 1...3)
            return MathProblem(kind: .word, text: "Dve mestá sú od seba \((v1 + v2) * t) km. Naraz z nich vyrazia oproti sebe autá rýchlosťou \(v1) km/h a \(v2) km/h. O koľko hodín sa stretnú?",
                               answer: t, hint: "hodiny")
        default:
            // kurčatá a králiky
            let ch = Int.random(in: 4...15), r = Int.random(in: 3...12)
            return MathProblem(kind: .word, text: "Na dvore sú sliepky a králiky. Majú spolu \(ch + r) hláv a \(2 * ch + 4 * r) nôh. Koľko je králikov?",
                               answer: r, hint: "králiky")
        }
    }

    private static func gcd(_ a: Int, _ b: Int) -> Int { b == 0 ? a : gcd(b, a % b) }
}

// Obrázok k úlohe s uhlom
struct AngleFigureView: View {
    let figure: AngleFigure

    var body: some View {
        Canvas { ctx, size in
            let stroke = Color.white.opacity(0.9), accent = Color.orange
            func label(_ t: String, _ p: CGPoint, _ c: Color) {
                ctx.draw(Text(t).font(.system(size: 17, weight: .bold, design: .rounded)).foregroundColor(c), at: p)
            }
            func arc(_ v: CGPoint, _ a1: CGPoint, _ a2: CGPoint, _ c: Color, r: CGFloat = 20) {
                var s = atan2(a1.y - v.y, a1.x - v.x), e = atan2(a2.y - v.y, a2.x - v.x)
                var d = e - s
                while d > .pi { d -= 2 * .pi }
                while d < -.pi { d += 2 * .pi }
                var path = Path()
                for i in 0...20 {
                    let t = s + d * CGFloat(i) / 20
                    let pt = CGPoint(x: v.x + cos(t) * r, y: v.y + sin(t) * r)
                    if i == 0 { path.move(to: pt) } else { path.addLine(to: pt) }
                }
                ctx.stroke(path, with: .color(c), lineWidth: 2)
                s += d / 2; e = s
                _ = e
            }
            func inside(_ v: CGPoint, _ a1: CGPoint, _ a2: CGPoint, dist: CGFloat = 38) -> CGPoint {
                let u1 = norm(a1 - v), u2 = norm(a2 - v), m = norm(u1 + u2)
                return CGPoint(x: v.x + m.x * dist, y: v.y + m.y * dist)
            }
            // trojuholník podľa skutočných uhlov, vpasovaný do plochy
            func tri(_ al: Int, _ be: Int) -> (CGPoint, CGPoint, CGPoint) {
                let a = Double(al) * .pi / 180, b = Double(be) * .pi / 180
                let ac = sin(b) / sin(a + b)
                let pts = [CGPoint(x: 0, y: 0), CGPoint(x: 1, y: 0), CGPoint(x: ac * cos(a), y: ac * sin(a))]
                let minX = pts.map(\.x).min()!, maxX = pts.map(\.x).max()!, maxY = pts.map(\.y).max()!
                let pad: CGFloat = 30
                let sc = min((size.width - 2 * pad) / (maxX - minX), (size.height - 2 * pad) / max(maxY, 0.01))
                let ox = (size.width - (maxX - minX) * sc) / 2 - minX * sc, base = size.height - pad
                let m = pts.map { CGPoint(x: ox + $0.x * sc, y: base - $0.y * sc) }
                return (m[0], m[1], m[2])
            }
            func poly(_ p: [CGPoint]) {
                var path = Path(); path.addLines(p); path.closeSubpath()
                ctx.stroke(path, with: .color(stroke), style: StrokeStyle(lineWidth: 2.5, lineJoin: .round))
            }

            switch figure {
            case let .triangle(al, be, ask):
                let (A, B, C) = tri(al, be)
                poly([A, B, C])
                let vals = [al, be, 180 - al - be], vs = [(A, B, C), (B, C, A), (C, A, B)]
                for i in 0..<3 {
                    let (v, p1, p2) = vs[i]
                    let c = i == ask ? accent : stroke
                    arc(v, p1, p2, c)
                    label(i == ask ? "?" : "\(vals[i])°", inside(v, p1, p2), c)
                }
            case let .isosceles(apex, askApex):
                let base = (180 - apex) / 2
                let (A, B, C) = tri(base, base)
                poly([A, B, C])
                // značky rovnakých ramien
                for (p, q) in [(A, C), (B, C)] {
                    let m = CGPoint(x: (p.x + q.x) / 2, y: (p.y + q.y) / 2), n = norm(CGPoint(x: -(q.y - p.y), y: q.x - p.x))
                    var t = Path(); t.move(to: CGPoint(x: m.x - n.x * 7, y: m.y - n.y * 7)); t.addLine(to: CGPoint(x: m.x + n.x * 7, y: m.y + n.y * 7))
                    ctx.stroke(t, with: .color(stroke), lineWidth: 2)
                }
                if askApex {
                    arc(A, B, C, stroke); label("\(base)°", inside(A, B, C), stroke)
                    arc(C, A, B, accent); label("?", inside(C, A, B), accent)
                } else {
                    arc(C, A, B, stroke); label("\(apex)°", inside(C, A, B), stroke)
                    arc(B, C, A, accent); label("?", inside(B, C, A), accent)
                }
            case let .straight(ang, givenRight):
                let y = size.height * 0.72, O = CGPoint(x: size.width / 2, y: y)
                let L = CGPoint(x: 20, y: y), R = CGPoint(x: size.width - 20, y: y)
                var line = Path(); line.move(to: L); line.addLine(to: R)
                ctx.stroke(line, with: .color(stroke), lineWidth: 2.5)
                let t = Double(ang) * .pi / 180, len = min(size.width / 2 - 30, size.height * 0.62)
                let P = CGPoint(x: O.x + cos(t) * len, y: y - sin(t) * len)
                var ray = Path(); ray.move(to: O); ray.addLine(to: P)
                ctx.stroke(ray, with: .color(stroke), lineWidth: 2.5)
                let cR = givenRight ? stroke : accent, cL = givenRight ? accent : stroke
                arc(O, R, P, cR, r: 24); arc(O, P, L, cL, r: 30)
                label(givenRight ? "\(ang)°" : "?", inside(O, R, P, dist: 52), cR)
                label(givenRight ? "?" : "\(180 - ang)°", inside(O, P, L, dist: 52), cL)
            case let .exterior(al, ga):
                let be = 180 - al - ga
                let (A, B, C) = tri(al, be)
                let sh = (B.x - A.x) * 0.28
                let A2 = CGPoint(x: A.x - sh * 0.2, y: A.y), B2 = CGPoint(x: B.x - sh, y: B.y), C2 = CGPoint(x: C.x - sh * 0.6, y: C.y)
                poly([A2, B2, C2])
                let E = CGPoint(x: min(size.width - 8, B2.x + sh * 1.2), y: B2.y)
                var ext = Path(); ext.move(to: B2); ext.addLine(to: E)
                ctx.stroke(ext, with: .color(stroke), style: StrokeStyle(lineWidth: 2.5, dash: [6, 5]))
                arc(A2, B2, C2, stroke); label("\(al)°", inside(A2, B2, C2), stroke)
                arc(C2, A2, B2, stroke); label("\(ga)°", inside(C2, A2, B2), stroke)
                arc(B2, E, C2, accent, r: 24); label("?", inside(B2, E, C2, dist: 46), accent)
            }
        }
        .frame(height: 190)
        .accessibilityLabel("Obrázok k úlohe s uhlom")
    }

    private func norm(_ p: CGPoint) -> CGPoint {
        let l = max(0.0001, sqrt(p.x * p.x + p.y * p.y)); return CGPoint(x: p.x / l, y: p.y / l)
    }
}

private func - (a: CGPoint, b: CGPoint) -> CGPoint { CGPoint(x: a.x - b.x, y: a.y - b.y) }
private func + (a: CGPoint, b: CGPoint) -> CGPoint { CGPoint(x: a.x + b.x, y: a.y + b.y) }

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
                    ? "Vyrieš úlohu a pridaj si 5 minút na Domov. Dnes ešte 2×."
                    : "Druhý raz to bude ťažšie. Dnes ešte 1×.")
                 : "Dnes si už pridal \(UsageTracker.maxBonuses)×. Zajtra znova.")
                .font(.system(size: 13))
                .foregroundColor(.secondary)
                .multilineTextAlignment(.center)
        }
    }

    private func solveView(_ p: MathProblem) -> some View {
        ScrollView {
        VStack(spacing: 16) {
            Text(p.title)
                .font(.system(size: 22, weight: .bold))
            if let f = p.figure {
                AngleFigureView(figure: f)
            }
            Text(p.text)
                .font(p.kind == .equation ? .system(size: 32, weight: .bold, design: .rounded) : .system(size: 19, weight: .medium))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .monospacedDigit()
                .modifier(Shake(amount: shake))
            Text(p.hint)
                .font(.system(size: 15, weight: .semibold))
                .foregroundColor(.secondary)
            TextField(p.kind == .equation ? "x" : "Výsledok", text: $answer)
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
        .padding(.bottom, 20)
        }
        .scrollDismissesKeyboard(.interactively)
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
    private var inboxLeftAt: Date?   // kedy sme naposledy odišli zo zoznamu chatov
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
            self?.refreshInboxIfStale()
        }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.usage.stop()
            self?.markInboxLeft()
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

    // web Instagram v pozadí prestane dostávať nové správy, tak zoznam chatov po návrate obnovíme
    private func markInboxLeft() {
        if (paths[.messages] ?? "").hasPrefix("/direct/inbox") { inboxLeftAt = Date() }
    }

    private func refreshInboxIfStale() {
        guard currentTab == .messages, (paths[.messages] ?? "").hasPrefix("/direct/inbox"),
              let left = inboxLeftAt, Date().timeIntervalSince(left) > 20,
              let wv = webViews[.messages] else { return }
        inboxLeftAt = nil
        wv.reload()
    }

    private func show(_ tab: AppTab) {
        if currentTab == .messages && tab != .messages { markInboxLeft() }
        let wv = webView(for: tab)
        for (t, v) in webViews {
            v.transform = .identity
            v.isHidden = t != tab
        }
        container.bringSubviewToFront(wv)
        currentTab = tab
        refreshActiveState()
        refreshInboxIfStale()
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

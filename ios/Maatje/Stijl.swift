import SwiftUI

extension Color {
    static let rood = Color(red: 1, green: 0.2, blue: 0.251)
    static let inkt = Color(red: 0.043, green: 0.043, blue: 0.043)
    static let grond = Color("KleurGrond"), vlak = Color("KleurVlak"), tekst = Color("KleurTekst"), kop = Color("KleurKop"), opKop = Color("KleurOpKop"), accent = Color("KleurAccent"), kaart = Color("KleurKaart")
}
extension String { var eersteHoofdletter: String { prefix(1).uppercased() + dropFirst() } }
struct Gezicht: View {
    var luistert = false, spreekt = false
    @State private var golf = false
    @Environment(\.accessibilityReduceMotion) private var rustig
    var body: some View {
        GeometryReader { r in
            let s = min(r.size.width, r.size.height)
            ZStack {
                if luistert && !rustig {
                    Circle().stroke(Color.kop, lineWidth: 4).scaleEffect(golf ? 1.25 : 1).opacity(golf ? 0 : 0.8)
                        .onAppear { withAnimation(.easeOut(duration: 1.2).repeatForever(autoreverses: false)) { golf = true } }.onDisappear { golf = false }
                }
                Circle().fill(Color.kop)
                TimelineView(.animation(minimumInterval: 1 / 20, paused: rustig)) { t in
                    let x = t.date.timeIntervalSinceReferenceDate
                    let dicht = !rustig && x.truncatingRemainder(dividingBy: 4.5) < 0.14
                    ZStack {
                        HStack(spacing: s * 0.2) { ForEach(0..<2, id: \.self) { _ in Ellipse().frame(width: s * 0.12, height: s * (dicht ? 0.02 : 0.18)) } }.frame(height: s * 0.18).offset(y: -s * 0.07)
                        if spreekt || luistert {
                            let open = spreekt && !rustig ? 0.05 + 0.08 * abs(sin(x * 11)) : 0.12
                            Ellipse().frame(width: s * 0.18, height: s * open).offset(y: s * 0.18)
                        } else {
                            Path { p in p.move(to: CGPoint(x: s * 0.36, y: s * 0.65)); p.addQuadCurve(to: CGPoint(x: s * 0.64, y: s * 0.65), control: CGPoint(x: s * 0.5, y: s * 0.77)) }
                                .stroke(style: StrokeStyle(lineWidth: s * 0.05, lineCap: .round)).frame(width: s, height: s)
                        }
                    }.foregroundStyle(Color.opKop)
                }
            }.frame(width: s, height: s).position(x: r.size.width / 2, y: r.size.height / 2)
        }
    }
}
/// Rustige knop: donker vlak met rode tekst.
struct Stil: ButtonStyle {
    func makeBody(configuration c: Configuration) -> some View {
        c.label.font(.headline).foregroundStyle(Color.accent).padding(.horizontal, 20).frame(minHeight: 50).background(Color.vlak, in: .capsule).opacity(c.isPressed ? 0.7 : 1)
    }
}
struct Vol: ButtonStyle {
    func makeBody(configuration c: Configuration) -> some View {
        c.label.font(.headline).foregroundStyle(Color.opKop).padding(.horizontal, 20).frame(minHeight: 46).background(Color.kop, in: .capsule).opacity(c.isPressed ? 0.7 : 1)
    }
}

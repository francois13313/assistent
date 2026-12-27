import Foundation

// Zelfde velden als de web-app, zodat brein.js en een back-up van de web-app hier ook werken.
struct Item: Codable, Identifiable, Equatable { var id: String; var tekst: String; var klaar = false; var op: Double?; var meld: Bool?
    var teLaat: Bool { !klaar && (op.map { $0 < Date.now.ms } ?? false) }
}
struct Punt: Codable, Identifiable, Equatable {
    var id: String; var tekst: String; var op: Double?
    /// Vandaag afgevinkt; morgen begint de lijst opnieuw.
    var klaar: Bool { op.map { Calendar.current.isDateInToday(Date(ms: $0)) } ?? false }
}
struct Overdracht: Codable, Identifiable, Equatable { var id: String; var tekst: String; var op: Double; var gelezen: Double?; var nieuw: Bool { (gelezen ?? 0) == 0 } }
struct Uren: Codable, Identifiable, Equatable { var id: String; var van: Double; var tot: Double }
struct Notitie: Codable, Identifiable, Equatable { var id: String; var tekst: String; var op: Double }
struct Herinnering: Codable, Identifiable, Equatable { var id: String; var tekst: String; var op: Double?; var herhaal: String? }
struct Wekker: Codable, Identifiable, Equatable { var id: String; var eind: Double; var duur: Double }
struct Uitgave: Codable, Identifiable, Equatable { var id: String; var tekst: String; var bedrag: Double; var op: Double }
struct Verjaardag: Codable, Identifiable, Equatable {
    var id: String; var naam: String; var dag: Int; var maand: Int // maand 0 = januari
    var volgende: Date {
        let c = Calendar.current, nu = c.startOfDay(for: .now), jaar = c.component(.year, from: nu)
        let d = c.date(from: DateComponents(year: jaar, month: maand + 1, day: dag)) ?? nu
        return d < nu ? c.date(from: DateComponents(year: jaar + 1, month: maand + 1, day: dag)) ?? d : d
    }
}
struct Contact: Codable, Equatable { var id: String?; var naam: String; var nummer: String }
struct Commando: Codable, Identifiable, Equatable { var id: String; var zin: String; var soort: String; var doe: String }
struct Plek: Codable, Equatable { var lat: Double; var lon: Double; var op: Double }

struct Gegevens: Codable, Equatable {
    var naam = "Maatje", ik = "", stad = "", muziek = "apple music", stem = ""
    var spreek = true, koppel = false
    var timers: [Wekker] = [], lijst: [Item] = [], notities: [Notitie] = [], herinneringen: [Herinnering] = []
    var werk: [Item] = [], uren: [Uren] = [], werkt: Double = 0, werkMeld = true
    /// Wanneer Maatje vroeg welke werktaak je bedoelt; het volgende antwoord is dan de taak.
    var wachtOp: Double = 0
    var openen = ["Lichten en muziek aan", "Kassa opstarten", "Winkel nakijken"].enumerated().map { Punt(id: "o\($0)", tekst: $1) }
    var sluiten = ["Kassa afsluiten", "Lichten en muziek uit", "Alarm aan en deur op slot"].enumerated().map { Punt(id: "s\($0)", tekst: $1) }
    var overdracht: [Overdracht] = []
    var uitgaven: [Uitgave] = [], verjaardagen: [Verjaardag] = []
    var stopwatch: Double = 0
    var auto: Plek?
    var contacten: [Contact] = [], eigen: [Commando] = []

    /// Vult ontbrekende velden aan, zodat oude bestanden en back-ups blijven werken.
    static func lees(_ data: Data) -> Gegevens? {
        guard let nieuw = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let basisData = try? JSONEncoder().encode(Gegevens()),
              var basis = try? JSONSerialization.jsonObject(with: basisData) as? [String: Any] else { return nil }
        for (k, v) in nieuw where !(v is NSNull) { basis[k] = v }
        guard let samen = try? JSONSerialization.data(withJSONObject: basis) else { return nil }
        return try? JSONDecoder().decode(Gegevens.self, from: samen)
    }
    /// Gewerkte seconden sinds een moment, met de lopende werktijd erbij.
    func gewerkt(sinds: Date) -> Double {
        (uren.map { ($0.van, $0.tot) } + (werkt > 0 ? [(werkt, Date.now.ms)] : [])).reduce(0) { $0 + max(0, $1.1 - max($1.0, sinds.ms)) } / 1000
    }
    mutating func klok() {
        if werkt > 0 { uren.insert(Uren(id: nieuwId(), van: werkt, tot: Date.now.ms), at: 0); werkt = 0 } else { werkt = Date.now.ms }
    }
    var json: Data { (try? JSONEncoder().encode(self)) ?? Data() }
}

func nieuwId() -> String { UUID().uuidString }
extension Date {
    init(ms: Double) { self.init(timeIntervalSince1970: ms / 1000) }
    var ms: Double { (timeIntervalSince1970 * 1000).rounded() }
    static let nl = Locale(identifier: "nl_BE")
    var klok: String { formatted(Date.FormatStyle(locale: Date.nl).hour(.twoDigits(amPM: .omitted)).minute(.twoDigits)) }
    var dagTekst: String {
        let n = Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: .now), to: Calendar.current.startOfDay(for: self)).day ?? 0
        switch n { case 0: return "Vandaag"; case 1: return "Morgen"; case 2: return "Overmorgen"; case -1: return "Gisteren"
        default: return formatted(Date.FormatStyle(locale: Date.nl).weekday(.abbreviated).day().month(.abbreviated)) }
    }
}
extension Double {
    var uurTekst: String { let m = Int(self / 60); return m < 60 ? "\(m) min" : "\(m / 60) u " + String(format: "%02d", m % 60) }
    var euro: String { formatted(.currency(code: "EUR").locale(Date.nl)) } }

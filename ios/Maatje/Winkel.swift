import SwiftUI

struct Bericht: Identifiable, Equatable {
    let id = UUID(); var vraag: String; var tekst: String
    var url: URL?; var label: String?; var terug = false
    var apparaat: Antwoord.Apparaat?
}

/// Bewaart alles en verbindt het brein met iOS.
@MainActor final class Winkel: ObservableObject {
    static let deel = Winkel()
    @Published var g: Gegevens { didSet { if g != oldValue { bewaar(oldValue) } } }
    @Published var gesprek: [Bericht] = []
    @Published var bezig = false
    @Published var klok = false
    private var vorige: Gegevens?
    private let waar = Waar()
    private var plannen: Task<Void, Never>?
    private static let pad = URL.applicationSupportDirectory.appending(path: "maatje.json")
    static let demo = ProcessInfo.processInfo.arguments.contains("-demo")

    private init() {
        g = (try? Data(contentsOf: Self.pad)).flatMap(Gegevens.lees) ?? Gegevens()
        if Self.demo { g = .demo; gesprek = [Bericht(vraag: "Zet melk en brood op mijn lijst", tekst: "Melk en brood staan op je lijst.")] }
        ververs()
    }
    private func bewaar(_ oud: Gegevens) {
        if Self.demo { return }
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try? g.json.write(to: Self.pad, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        if oud.timers != g.timers || oud.herinneringen != g.herinneringen || oud.werk != g.werk || oud.werkMeld != g.werkMeld {
            let vorig = plannen, nu = g
            plannen = Task { await vorig?.value; await Seinen.plan(nu) }
        }
    }
    /// Vanuit een melding: afvinken of een uur uitstellen.
    func taak(_ id: String, klaar: Bool) async {
        guard let i = g.werk.firstIndex(where: { $0.id == id }) else { return }
        if klaar { g.werk[i].klaar = true } else { g.werk[i].op = Date.now.ms + 3_600_000 }
        await plannen?.value
    }
    /// Ruimt afgelopen timers op en schuift herhalingen door.
    func ververs() {
        var n = g; let nu = Date.now.ms
        n.timers.removeAll { $0.eind <= nu }
        for i in n.herinneringen.indices {
            guard let h = n.herinneringen[i].herhaal, var op = n.herinneringen[i].op else { continue }
            while op <= nu, let d = Calendar.current.date(byAdding: .day, value: h == "week" ? 7 : 1, to: Date(ms: op)) { op = d.ms }
            n.herinneringen[i].op = op
        }
        if n != g { g = n }
    }
    func onthoud() { vorige = g }
    @discardableResult func terug() -> String {
        guard let v = vorige else { return "Er is niets om ongedaan te maken." }
        g.lijst = v.lijst; g.notities = v.notities; g.herinneringen = v.herinneringen; g.timers = v.timers; g.uitgaven = v.uitgaven; g.verjaardagen = v.verjaardagen; g.werk = v.werk; g.uren = v.uren; g.werkt = v.werkt; g.openen = v.openen; g.sluiten = v.sluiten; g.overdracht = v.overdracht
        vorige = nil; return "Het is teruggezet."
    }

    func vraag(_ ruw: String, voerUit: Bool = true) async -> Bericht {
        let zin = ruw.trimmingCharacters(in: .whitespacesAndNewlines)
        bezig = true; defer { bezig = false }
        ververs()
        let voor = g
        let (a, na) = await Brein.deel.vraag(zin, g, adresboek: await Adresboek.voor(zin))
        // Alleen wat het brein veranderde overnemen; intussen kan er iets aangetikt zijn.
        if na != voor { vorige = g; g = g == voor ? na : g.samen(voor, na) }
        var b = Bericht(vraag: zin, tekst: a.say ?? "Klaar.", url: a.url.flatMap { URL(string: $0) }, label: a.label, terug: a.kanTerug ?? false)
        if a.undo == true { b.tekst = terug() }
        if a.klok == true { klok = true }
        if let x = a.afspraak, !(await Agenda.zet(x.titel, Date(ms: x.op))) { b.tekst = Agenda.geenToegang }
        if let x = a.agenda { b.tekst = await Agenda.lees(Date(ms: x.van), Date(ms: x.tot), x.naam) }
        if a.plaats == true {
            if let l = await waar.nu() { g.auto = Plek(lat: l.coordinate.latitude, lon: l.coordinate.longitude, op: Date.now.ms); b.tekst = "Je plek is bewaard. Vraag straks: waar staat mijn auto." }
            else { b.tekst = "Ik kreeg geen locatie. Zet locatie aan bij Instellingen, Maatje." }
        }
        if let x = a.apparaat { if voerUit { b.tekst = await Toestel.doe(x) ?? b.tekst } else { b.apparaat = x } }
        gesprek.append(b); if gesprek.count > 40 { gesprek.removeFirst() }
        return b
    }
}

extension Bericht {
    /// Dingen die je vroeg om te openen, openen meteen. Een link met extra uitleg blijft een knop.
    var meteen: Bool { url != nil && tekst.range(of: "^(Ik (open|start|bel|zoek)|Route naar|Je bericht|Je mail|Hier is de vertaling)", options: .regularExpression) != nil }
}
extension Gegevens {
    func samen(_ voor: Gegevens, _ na: Gegevens) -> Gegevens {
        var r = self
        if na.lijst != voor.lijst { r.lijst = na.lijst }; if na.notities != voor.notities { r.notities = na.notities }
        if na.herinneringen != voor.herinneringen { r.herinneringen = na.herinneringen }; if na.timers != voor.timers { r.timers = na.timers }
        if na.uitgaven != voor.uitgaven { r.uitgaven = na.uitgaven }; if na.verjaardagen != voor.verjaardagen { r.verjaardagen = na.verjaardagen }
        if na.werk != voor.werk { r.werk = na.werk }; if na.uren != voor.uren { r.uren = na.uren }; if na.werkt != voor.werkt { r.werkt = na.werkt }
        if na.openen != voor.openen { r.openen = na.openen }; if na.sluiten != voor.sluiten { r.sluiten = na.sluiten }; if na.overdracht != voor.overdracht { r.overdracht = na.overdracht }
        r.wachtOp = na.wachtOp; r.stopwatch = na.stopwatch; return r
    }
    static var demo: Gegevens {
        var d = Gegevens(); let nu = Date.now.ms, uur = 3_600_000.0
        d.lijst = ["Melk", "Brood", "Appels"].map { Item(id: nieuwId(), tekst: $0) }; d.lijst[2].klaar = true
        d.herinneringen = [Herinnering(id: "1", tekst: "de was", op: nu + 2 * uur), Herinnering(id: "2", tekst: "mijn vitamines", op: nu + 20 * uur, herhaal: "dag")]
        d.notities = [Notitie(id: "1", tekst: "De sleutel ligt bij oma", op: nu)]
        d.verjaardagen = [Verjaardag(id: "1", naam: "Mama", dag: 3, maand: 4)]
        d.uitgaven = [Uitgave(id: "1", tekst: "Lunch", bedrag: 12.5, op: nu), Uitgave(id: "2", tekst: "Boodschappen", bedrag: 38.2, op: nu)]
        d.werk = [Item(id: "a", tekst: "Klant terugbellen", op: nu - uur, meld: true), Item(id: "b", tekst: "Offerte versturen", op: nu + uur, meld: true), Item(id: "c", tekst: "Rapport afmaken", op: nu + 26 * uur, meld: false), Item(id: "d", tekst: "Etalage opfrissen")]; d.werkt = nu - 2.5 * uur
        d.openen[0].op = nu; d.openen[1].op = nu; d.overdracht = [Overdracht(id: "1", tekst: "Levering controleren", op: nu)]
        d.timers = [Wekker(id: "1", eind: nu + 594_000, duur: 600)]
        return d
    }
}

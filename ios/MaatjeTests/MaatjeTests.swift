import XCTest
@testable import Maatje

@MainActor final class MaatjeTests: XCTestCase {
    private func vraag(_ z: String, _ g: Gegevens = Gegevens(), boek: [Contact] = []) async -> (Antwoord, Gegevens) { await Brein.deel.vraag(z, g, adresboek: boek) }
    func testLijstEnTimer() async {
        var (a, g) = await vraag("zet melk en brood op mijn lijst")
        XCTAssertEqual(g.lijst.map(\.tekst), ["Melk", "Brood"]); XCTAssertEqual(a.say, "Melk en brood staan op je lijst.")
        (a, g) = await vraag("zet een timer van 10 minuten", g)
        XCTAssertEqual(g.timers.first?.duur, 600); XCTAssertEqual(g.lijst.count, 2)
    }
    func testHerhaling() async { let (_, g) = await vraag("herinner me elke dag om 8 uur aan mijn vitamines"); XCTAssertEqual(g.herinneringen.first?.herhaal, "dag"); XCTAssertNotNil(g.herinneringen.first?.op) }
    func testAgendaEnContact() async {
        let (a, _) = await vraag("zet tandarts morgen om 15 uur in mijn agenda"); XCTAssertEqual(a.afspraak?.titel, "Tandarts")
        let (b, g) = await vraag("bel jan", boek: [Contact(naam: "Jan", nummer: "0470 11 22 33")]); XCTAssertEqual(b.url, "tel:0470112233"); XCTAssertTrue(g.contacten.isEmpty)
    }
    func testWerk() async { var (_, g) = await vraag("zet rapport afmaken op mijn werklijst"); XCTAssertEqual(g.werk.first?.tekst, "Rapport afmaken"); (_, g) = await vraag("ik begin met werken", g); XCTAssertGreaterThan(g.werkt, 0); g.klok(); XCTAssertEqual(g.uren.count, 1); XCTAssertEqual(g.werkt, 0) }
    func testWerkMetTijd() async { let (a, g) = await vraag("herinner me morgen om 10 uur voor het werk aan de offerte"); XCTAssertEqual(g.werk.first?.meld, true); XCTAssertNotNil(g.werk.first?.op); XCTAssertTrue(a.say?.contains("melding") ?? false); XCTAssertEqual(Brein.deel.zinnen("Morgen om 15:00. Tot dan."), ["Morgen om 15 uur.", "Tot dan."]) }
    func testWinkel() async { var (a, g) = await vraag("noteer voor morgen: levering controleren"); XCTAssertEqual(g.overdracht.first?.tekst, "Levering controleren"); (a, g) = await vraag("klok in", g); XCTAssertTrue(a.say?.contains("Levering controleren") ?? false); XCTAssertEqual(g.overdracht.first?.nieuw, false); (a, g) = await vraag("vink kassa opstarten af", g); XCTAssertEqual(g.openen[1].klaar, true); (a, g) = await vraag("blijft het droog in Gent", g); print("WEER:", a.say ?? ""); XCTAssertTrue(a.say?.contains("in Gent") ?? false) }
    func testTaakInspreken() async { var (a, g) = await vraag("nieuwe werktaak"); XCTAssertEqual(a.say, "Wat moet je doen voor je werk?"); (a, g) = await vraag("klant bellen morgen om 10 uur", g); XCTAssertEqual(g.werk.first?.tekst, "Klant bellen"); XCTAssertEqual(g.werk.first?.meld, true); (a, g) = await vraag("zet op mijn werklijst dat ik de rekken moet vullen", g); XCTAssertEqual(g.werk.last?.tekst, "De rekken vullen") }
    func testBediening() async { let (a, _) = await vraag("zet het volume op 50 procent"); XCTAssertEqual(a.apparaat?.getal, 0.5) }
    func testRekenenEnMerktekens() async { let (a, _) = await vraag("hoeveel is 12,5 keer 2"); XCTAssertEqual(a.say, "Dat is 25."); let (b, _) = await vraag("hoeveel is 5 mijl in kilometer"); XCTAssertEqual(b.say, "5 mijl is 8,04672 kilometer.") }
    func testOudeBackup() { let g = Gegevens.lees(Data(#"{"naam":"X","lijst":[{"id":"1","tekst":"Oud","klaar":false}],"auto":null}"#.utf8)); XCTAssertEqual(g?.lijst.first?.tekst, "Oud"); XCTAssertEqual(g?.spreek, true); XCTAssertNil(Gegevens.lees(Data(#"{"lijst":5}"#.utf8))) }
    func testWeerEchtNetwerk() async { let (a, _) = await vraag("weer in Gent"); XCTAssertNotNil(a.say); print("WEER:", a.say ?? "") ; let (b, _) = await vraag("wie is Stromae"); print("WIKI:", b.say ?? ""); let (c, _) = await vraag("hoeveel is 20 dollar in euro"); print("KOERS:", c.say ?? "") }
}

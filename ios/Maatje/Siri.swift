import AppIntents
import UIKit

struct VraagMaatje: AppIntent, ForegroundContinuableIntent {
    static var title: LocalizedStringResource = "Vraag Maatje"
    static var description = IntentDescription("Geef Maatje een commando, zoals: zet melk op mijn lijst.")
    @Parameter(title: "Commando", requestValueDialog: "Wat kan ik doen?") var zin: String

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        var b = await Winkel.deel.vraag(zin, voerUit: false)
        if let a = b.apparaat {
            // Zaklamp, scherm en klembord mogen van iOS alleen als de app open is.
            if ["zaklamp", "helderheid", "volume", "klembord", "kopieer"].contains(a.wat) { try await requestToContinueInForeground { } }
            b.tekst = await Toestel.doe(a) ?? b.tekst
        }
        if b.meteen, let u = b.url { try await requestToContinueInForeground { await UIApplication.shared.open(u) } }
        return .result(dialog: IntentDialog(stringLiteral: b.tekst))
    }
}

/// Vraagt alleen naar de taak, zodat je niets speciaals hoeft te zeggen.
struct NieuweWerktaak: AppIntent {
    static var title: LocalizedStringResource = "Nieuwe werktaak"
    static var description = IntentDescription("Zet een taak op je werklijst, met tijdstip als je dat erbij zegt.")
    @Parameter(title: "Taak", requestValueDialog: "Wat moet je doen?") var taak: String
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        .result(dialog: IntentDialog(stringLiteral: await Winkel.deel.vraag("werktaak " + taak).tekst))
    }
}

struct MijnDag: AppIntent {
    static var title: LocalizedStringResource = "Mijn dag"
    static var description = IntentDescription("Het weer, je herinneringen, verjaardagen en boodschappen.")
    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        .result(dialog: IntentDialog(stringLiteral: await Winkel.deel.vraag("mijn dag").tekst))
    }
}

struct Snelkoppelingen: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: VraagMaatje(), phrases: ["Vraag \(.applicationName)", "Vraag het aan \(.applicationName)", "Hallo \(.applicationName)", "\(.applicationName)"], shortTitle: "Vraag Maatje", systemImageName: "face.smiling")
        AppShortcut(intent: NieuweWerktaak(), phrases: ["Nieuwe werktaak in \(.applicationName)", "Werktaak voor \(.applicationName)", "Zet iets op mijn werklijst in \(.applicationName)", "Nieuwe herinnering voor werk in \(.applicationName)"], shortTitle: "Nieuwe werktaak", systemImageName: "briefcase.fill")
        AppShortcut(intent: MijnDag(), phrases: ["Mijn dag met \(.applicationName)", "Overzicht van \(.applicationName)"], shortTitle: "Mijn dag", systemImageName: "sun.max")
    }
}

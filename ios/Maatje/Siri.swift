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
        AppShortcut(intent: MijnDag(), phrases: ["Mijn dag met \(.applicationName)", "Overzicht van \(.applicationName)"], shortTitle: "Mijn dag", systemImageName: "sun.max")
    }
}

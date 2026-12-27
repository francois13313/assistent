import AppIntents
import SwiftUI

struct InstellingenView: View {
    @EnvironmentObject var w: Winkel
    @StateObject private var stem = Stem()
    @State private var backup = ""
    @State private var melding = ""
    @State private var zin = ""
    @State private var doe = ""
    @State private var soort = "antwoord"
    var body: some View {
        NavigationStack {
            Form {
                Group {
                Section("Jij en je assistent") {
                    LabeledContent("Naam assistent") { TextField("Maatje", text: $w.g.naam).multilineTextAlignment(.trailing) }
                    LabeledContent("Jouw naam") { TextField("Voornaam", text: $w.g.ik).multilineTextAlignment(.trailing).textContentType(.givenName) }
                    LabeledContent("Stad voor het weer") { TextField("Gent", text: $w.g.stad).multilineTextAlignment(.trailing) }
                    Picker("Muziek", selection: $w.g.muziek) { Text("Apple Music").tag("apple music"); Text("Spotify").tag("spotify"); Text("YouTube").tag("youtube") }
                }
                Section { Toggle("Meldingen voor werk", isOn: $w.g.werkMeld) } header: { Text("Werk") } footer: { Text("Per taak zet je de melding aan of uit met het belletje.") }
                Section {
                    Toggle("Antwoorden voorlezen", isOn: $w.g.spreek)
                    Picker("Stem", selection: $w.g.stem) { Text("Standaard").tag(""); ForEach(Stem.stemmen, id: \.identifier) { Text($0.name + ($0.quality == .premium ? ", premium" : $0.quality == .enhanced ? ", verbeterd" : "") + ($0.language == "nl-BE" ? " (Vlaams)" : "")).tag($0.identifier) } }
                    Button("Luister naar de stem") { stem.zeg("Hallo\(w.g.ik.isEmpty ? "" : " " + w.g.ik), ik ben \(w.g.naam). Zo klink ik als ik je iets vertel.", stem: w.g.stem) }
                } header: { Text("Stem") } footer: { Text(Stem.heeftGoede ? "Standaard kiest Maatje de mooiste stem op je iPhone." : "Voor een menselijkere stem: open de iPhone-instellingen, Toegankelijkheid, zoek de stemmen voor gesproken tekst, kies Nederlands en download een verbeterde of premium stem. Maatje gebruikt die daarna vanzelf.") }
                Section { SiriTipView(intent: VraagMaatje()); ShortcutsLink() } header: { Text("Siri") } footer: { Text("Zeg \"Hé Siri, vraag Maatje\", wacht op de vraag en geef je commando. Siri kent de app altijd als Maatje, ook als je hier een andere naam kiest.") }
                Section { NavigationLink("Wifi, bluetooth en andere schakelaars") { SchakelView() } } header: { Text("iPhone bedienen") }
                Section {
                    ForEach(w.g.eigen) { e in VStack(alignment: .leading) { Text(e.zin); Text(e.doe).font(.footnote).foregroundStyle(.secondary) } }.onDelete { w.g.eigen.remove(atOffsets: $0) }
                    TextField("Als ik zeg", text: $zin)
                    Picker("Dan", selection: $soort) { Text("Zeg dit terug").tag("antwoord"); Text("Open deze link").tag("link"); Text("Start deze Opdracht").tag("opdracht") }
                    TextField(soort == "antwoord" ? "Tekst" : soort == "link" ? "Link" : "Naam van de opdracht", text: $doe)
                    Button("Voeg toe") { w.g.eigen.append(Commando(id: nieuwId(), zin: zin, soort: soort, doe: soort == "link" && !doe.contains(":") ? "https://" + doe : doe)); zin = ""; doe = "" }.disabled(zin.isEmpty || doe.isEmpty)
                } header: { Text("Eigen commando's") }
                Section {
                    Button("Kopieer back-up") { UIPasteboard.general.string = String(data: w.g.json, encoding: .utf8); melding = "Gekopieerd." }
                    TextField("Plak hier een back-up", text: $backup, axis: .vertical).lineLimit(1...3)
                    Button("Zet back-up terug") { if let n = Gegevens.lees(Data(backup.utf8)) { w.g = n; w.ververs(); backup = ""; melding = "Je back-up is teruggezet." } else { melding = "Dit is geen geldige back-up. Er is niets veranderd." } }.disabled(backup.isEmpty)
                    if !melding.isEmpty { Text(melding) }
                } header: { Text("Back-up") } footer: { Text("Een back-up van de web-app werkt hier ook. Alles blijft op je iPhone.") }
                }.listRowBackground(Color.vlak)
            }
            .scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle("Instellingen").toolbarBackground(.hidden, for: .navigationBar)
        }
    }
}

/// Apple laat apps deze schakelaars niet zelf omzetten; via een eigen opdracht kan het wel.
struct SchakelView: View {
    @Environment(\.openURL) private var open
    private let namen = ["Wifi", "Bluetooth", "Niet storen", "Vliegtuigmodus", "Energiebesparing", "Mobiele data", "Donkere modus", "Lampen"]
    var body: some View {
        List {
            Group {
            Section {
                Text("1. Tik op Maak nieuwe opdracht.\n2. Zoek de taak, bijvoorbeeld Stel wifi in, en kies Uit.\n3. Geef de opdracht exact de naam hieronder, bijvoorbeeld Wifi uit.\n4. Zeg tegen Maatje: zet wifi uit.")
                Button("Maak nieuwe opdracht") { if let u = URL(string: "shortcuts://create-shortcut") { open(u) } }.font(.headline)
            } header: { Text("Eén keer instellen") } footer: { Text("Maak alleen de schakelaars die je gebruikt. Zet je wifi en mobiele data uit, dan werken weer en opzoeken niet.") }
            Section("Namen, tik om te kopiëren") {
                ForEach(namen, id: \.self) { n in
                    HStack { Text(n); Spacer(); ForEach(["aan", "uit"], id: \.self) { s in Button(s) { UIPasteboard.general.string = "\(n) \(s)" }.buttonStyle(.bordered).accessibilityLabel("Kopieer \(n) \(s)") } }
                }
            }
            Section("Alles met je stem") { Text("In andere apps tikken en typen kan met Stembediening van Apple: iPhone-instellingen, Toegankelijkheid, Stembediening. Maatje zelf mag dat niet.") }
            }.listRowBackground(Color.vlak)
        }.scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle("Schakelaars").navigationBarTitleDisplayMode(.inline)
    }
}

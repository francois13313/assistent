import AppIntents
import SwiftUI

struct InstellingenView: View {
    @EnvironmentObject var w: Winkel
    @State private var backup = ""
    @State private var melding = ""
    @State private var zin = ""
    @State private var doe = ""
    @State private var soort = "antwoord"
    var body: some View {
        NavigationStack {
            Form {
                Section("Jij en je assistent") {
                    LabeledContent("Naam assistent") { TextField("Maatje", text: $w.g.naam).multilineTextAlignment(.trailing) }
                    LabeledContent("Jouw naam") { TextField("Voornaam", text: $w.g.ik).multilineTextAlignment(.trailing).textContentType(.givenName) }
                    LabeledContent("Stad voor het weer") { TextField("Gent", text: $w.g.stad).multilineTextAlignment(.trailing) }
                    Picker("Muziek", selection: $w.g.muziek) { Text("Apple Music").tag("apple music"); Text("Spotify").tag("spotify"); Text("YouTube").tag("youtube") }
                }
                Section("Stem") {
                    Toggle("Antwoorden voorlezen", isOn: $w.g.spreek)
                    Picker("Stem", selection: $w.g.stem) { Text("Standaard").tag(""); ForEach(Stem.stemmen, id: \.identifier) { Text($0.name + ($0.language == "nl-BE" ? " (Vlaams)" : "")).tag($0.identifier) } }
                }
                Section { SiriTipView(intent: VraagMaatje()); ShortcutsLink() } header: { Text("Siri") } footer: { Text("Zeg \"Hé Siri, vraag Maatje\", wacht op de vraag en geef je commando. Siri kent de app altijd als Maatje, ook als je hier een andere naam kiest.") }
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
            }
            .scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle("Instellingen").toolbarBackground(.hidden, for: .navigationBar)
        }
    }
}

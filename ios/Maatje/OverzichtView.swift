import SwiftUI
import UserNotifications

enum Soort: String, CaseIterable, Identifiable {
    case herinneringen = "Herinneringen", lijst = "Boodschappen", notities = "Notities", verjaardagen = "Verjaardagen", uitgaven = "Uitgaven", werk = "Werk"
    var id: String { rawValue }
    var icoon: String { switch self { case .herinneringen: "bell.fill"; case .lijst: "cart.fill"; case .notities: "note.text"; case .verjaardagen: "gift.fill"; case .uitgaven: "eurosign.circle.fill"; case .werk: "briefcase.fill" } }
}

struct OverzichtView: View {
    @EnvironmentObject var w: Winkel
    private var straks: [Herinnering] { w.g.herinneringen.filter { $0.op != nil }.sorted { $0.op! < $1.op! } }
    private var maand: Double { w.g.uitgaven.filter { Calendar.current.isDate(Date(ms: $0.op), equalTo: .now, toGranularity: .month) }.reduce(0) { $0 + $1.bedrag } }
    private func uitleg(_ s: Soort) -> (String, String) {
        switch s {
        case .herinneringen: return ("\(w.g.herinneringen.count)", "")
        case .werk: return ("", "")
        case .lijst: let o = w.g.lijst.filter { !$0.klaar }; return ("\(o.count)", o.isEmpty ? "Niets nodig" : o.prefix(3).map(\.tekst).joined(separator: ", "))
        case .notities: return ("\(w.g.notities.count)", w.g.notities.first?.tekst ?? "Nog leeg")
        case .verjaardagen: let v = w.g.verjaardagen.min { $0.volgende < $1.volgende }; return ("\(w.g.verjaardagen.count)", v.map { "\($0.naam), \($0.volgende.dagTekst.lowercased())" } ?? "Nog leeg")
        case .uitgaven: return (maand.formatted(.currency(code: "EUR").locale(Date.nl).precision(.fractionLength(0))), "Deze maand")
        }
    }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text(Date.now.formatted(Date.FormatStyle(locale: Date.nl).weekday(.wide).day().month(.wide)).eersteHoofdletter).font(.headline)
                    NavigationLink(value: Soort.herinneringen) { eerst }.buttonStyle(.plain)
                    NavigationLink(value: Soort.werk) { werkKaart }.buttonStyle(.plain)
                    VStack(spacing: 0) {
                        ForEach(Soort.allCases.filter { $0 != .herinneringen && $0 != .werk }) { s in
                            NavigationLink(value: s) { regel(s) }.buttonStyle(.plain)
                            if s != .uitgaven { Divider().padding(.leading, 58) }
                        }
                    }.background(Color.vlak, in: .rect(cornerRadius: 26))
                }.padding(20)
            }
            .foregroundStyle(Color.tekst).background(Color.grond.ignoresSafeArea()).navigationTitle("Overzicht").toolbarBackground(.hidden, for: .navigationBar)
            .navigationDestination(for: Soort.self) { LijstView(soort: $0) }
        }
    }
    private func kopje(_ n: String, _ i: String) -> some View { Label { Text(n) } icon: { Image(systemName: i).foregroundStyle(Color.accent) }.font(.headline) }
    private var eerst: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack { kopje("Straks", "bell.fill"); Spacer(); Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary) }
            if straks.isEmpty { Text("Niets gepland. Zeg: herinner me om 18 uur aan de was.").opacity(0.8) }
            ForEach(straks.prefix(3)) { h in
                HStack(alignment: .firstTextBaseline) {
                    Text(Date(ms: h.op!).klok).font(.title2.weight(.heavy)).monospacedDigit()
                    VStack(alignment: .leading) { Text(h.tekst.prefix(1).uppercased() + h.tekst.dropFirst()).font(.body.weight(.semibold)); Text(Date(ms: h.op!).dagTekst + (h.herhaal.map { ", elke \($0)" } ?? "")).font(.footnote).opacity(0.8) }
                }
            }
        }.frame(maxWidth: .infinity, alignment: .leading).padding(20).background(Color.kaart, in: .rect(cornerRadius: 26)).foregroundStyle(.white)
    }
    private var werkKaart: some View {
        let open = w.g.werk.filter { !$0.klaar }.sorted { ($0.op ?? .infinity) < ($1.op ?? .infinity) }, laat = open.filter(\.teLaat).count
        return VStack(alignment: .leading, spacing: 10) {
            HStack { kopje("Werk", Soort.werk.icoon); Spacer(); Text(w.g.werkt > 0 ? "Ingeklokt sinds \(Date(ms: w.g.werkt).klok)" : "Niet ingeklokt").font(.footnote.weight(.semibold)); Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary) }
            if open.isEmpty { Text("Geen open taken").opacity(0.9) }
            if laat > 0 { Text(laat == 1 ? "1 taak te laat" : "\(laat) taken te laat").font(.footnote.weight(.bold)).foregroundStyle(Color.accent) }
            ForEach(open.prefix(3)) { t in
                HStack(alignment: .firstTextBaseline) { Text(t.tekst).font(.body.weight(.semibold)).lineLimit(1); Spacer(); if let op = t.op { Text(Date(ms: op).dagTekst + " " + Date(ms: op).klok).font(.footnote).monospacedDigit() } }
            }
            if open.count > 3 { Text("en nog \(open.count - 3)").font(.footnote) }
        }.frame(maxWidth: .infinity, alignment: .leading).padding(20).background(Color.vlak, in: .rect(cornerRadius: 26)).foregroundStyle(Color.tekst)
    }
    private func regel(_ s: Soort) -> some View {
        let (groot, klein) = uitleg(s)
        return HStack(spacing: 14) {
            Image(systemName: s.icoon).foregroundStyle(Color.accent).frame(width: 28)
            VStack(alignment: .leading, spacing: 2) { Text(s.rawValue).font(.headline); Text(klein).font(.footnote).foregroundStyle(.secondary).lineLimit(1) }
            Spacer(); Text(groot).font(.headline).monospacedDigit(); Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
        }.padding(.horizontal, 16).frame(minHeight: 64).contentShape(Rectangle())
    }
}

struct LijstView: View {
    let soort: Soort
    @EnvironmentObject var w: Winkel
    @State private var nieuw = ""
    @State private var bedrag: Double?
    @State private var dag = Date.now
    @State private var metTijd = true
    @State private var melding = true
    @State private var bewerk: Item?
    @State private var klokZin = ""
    @State private var geweigerd = false
    @Environment(\.openURL) private var open
    private var vraag: String { switch soort { case .herinneringen: "Waaraan?"; case .lijst: "Wat heb je nodig?"; case .notities: "Schrijf iets op"; case .verjaardagen: "Wie is er jarig?"; case .uitgaven: "Waarvoor?"; case .werk: "Welke taak?" } }
    private var magErbij: Bool { !nieuw.trimmingCharacters(in: .whitespaces).isEmpty && (soort != .uitgaven || bedrag != nil) }

    var body: some View {
        List {
            Group {
            if soort == .werk { winkel; uren }
            Section {
                TextField(vraag, text: $nieuw).onSubmit(erbij).submitLabel(.done)
                if soort == .uitgaven { TextField("Bedrag in euro", value: $bedrag, format: .number.locale(Date.nl)).keyboardType(.decimalPad) }
                if soort == .verjaardagen { DatePicker("Datum", selection: $dag, displayedComponents: .date) }
                if soort == .herinneringen { Toggle("Op een tijdstip", isOn: $metTijd); if metTijd { DatePicker("Wanneer", selection: $dag, in: Date.now...) } }
                if soort == .werk { Toggle("Op een tijdstip", isOn: $metTijd); if metTijd { DatePicker("Wanneer", selection: $dag, in: Date.now...); Toggle("Geef een melding", isOn: $melding) } }
                Button("Voeg toe", action: erbij).font(.headline).disabled(!magErbij)
            }
            if soort == .werk { taken }
            Section {
                switch soort {
                case .lijst: vinkjes($w.g.lijst)
                case .werk: EmptyView()
                case .herinneringen:
                    ForEach(w.g.herinneringen) { h in rij(h.tekst, h.op.map { Date(ms: $0).dagTekst + " om " + Date(ms: $0).klok + (h.herhaal.map { ", elke \($0)" } ?? "") + ($0 < Date.now.ms ? ", geweest" : "") }) }.onDelete { w.onthoud(); w.g.herinneringen.remove(atOffsets: $0) }
                case .notities: ForEach($w.g.notities) { $n in TextField("Notitie", text: $n.tekst, axis: .vertical) }.onDelete { w.onthoud(); w.g.notities.remove(atOffsets: $0) }
                case .verjaardagen: ForEach(w.g.verjaardagen) { v in rij(v.naam, v.volgende.formatted(Date.FormatStyle(locale: Date.nl).day().month(.wide))) }.onDelete { w.onthoud(); w.g.verjaardagen.remove(atOffsets: $0) }
                case .uitgaven: ForEach(w.g.uitgaven) { u in HStack { rij(u.tekst, Date(ms: u.op).dagTekst); Spacer(); Text(u.bedrag.euro).font(.headline).monospacedDigit() } }.onDelete { w.onthoud(); w.g.uitgaven.remove(atOffsets: $0) }
                }
            } footer: { Text("Veeg naar links om iets te verwijderen.") }
            if soort == .werk, w.g.werk.contains(where: \.klaar) { Button("Wis wat afgevinkt is") { w.onthoud(); w.g.werk.removeAll(where: \.klaar) } }
            if soort == .lijst, w.g.lijst.contains(where: \.klaar) { Button("Wis wat afgevinkt is") { w.onthoud(); w.g.lijst.removeAll(where: \.klaar) } }
            }.listRowBackground(Color.vlak)
        }
        .scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle(soort.rawValue).navigationBarTitleDisplayMode(.inline)
        .sheet(item: $bewerk) { TaakView(taak: $0) { t in if let i = w.g.werk.firstIndex(where: { $0.id == t.id }) { w.onthoud(); w.g.werk[i] = t } } }
        .task { if soort == .werk { metTijd = false; geweigerd = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus == .denied } }
        .toolbar { Button("Zet terug", systemImage: "arrow.uturn.backward") { w.terug() } }
    }
    private var winkel: some View {
        Section("Winkel") {
            NavigationLink { ChecklistView(naam: "Openen", lijst: $w.g.openen) } label: { stand("Openen", "sunrise.fill", w.g.openen) }
            NavigationLink { ChecklistView(naam: "Sluiten", lijst: $w.g.sluiten) } label: { stand("Sluiten", "moon.fill", w.g.sluiten) }
            NavigationLink { OverdrachtView() } label: { let n = w.g.overdracht.filter(\.nieuw).count; LabeledContent { Text(n == 0 ? "Niets nieuw" : "\(n) nieuw") } label: { rood("Overdracht", "arrow.left.arrow.right") } }
        }
    }
    private func stand(_ n: String, _ i: String, _ l: [Punt]) -> some View { LabeledContent { Text("\(l.filter(\.klaar).count) van \(l.count)").monospacedDigit() } label: { rood(n, i) } }
    private func rood(_ n: String, _ i: String) -> some View { Label { Text(n) } icon: { Image(systemName: i).foregroundStyle(Color.accent) } }
    @ViewBuilder private var taken: some View {
        let nu = Date.now, morgen = Calendar.current.startOfDay(for: nu.addingTimeInterval(86_400)).ms
        let o = w.g.werk.filter { !$0.klaar }.sorted { ($0.op ?? .infinity) < ($1.op ?? .infinity) }
        if geweigerd { Section { Text("Meldingen staan uit voor Maatje."); Button("Open Instellingen") { if let u = URL(string: UIApplication.openSettingsURLString) { open(u) } } } }
        groep("Te laat", o.filter(\.teLaat), laat: true)
        groep("Vandaag", o.filter { !$0.teLaat && ($0.op ?? .infinity) < morgen })
        groep("Later", o.filter { ($0.op ?? 0) >= morgen })
        groep("Zonder tijdstip", o.filter { $0.op == nil })
        groep("Klaar", w.g.werk.filter(\.klaar))
    }
    @ViewBuilder private func groep(_ naam: String, _ t: [Item], laat: Bool = false) -> some View {
        if !t.isEmpty {
            Section {
                ForEach(t) { x in
                    HStack(spacing: 12) {
                        Button { zet(x) { $0.klaar.toggle() } } label: { Image(systemName: x.klaar ? "checkmark.circle.fill" : "circle").font(.title2).foregroundStyle(Color.accent).frame(width: 32, height: 44) }.accessibilityLabel(x.klaar ? "Niet klaar" : "Vink af")
                        Button { bewerk = x } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(x.tekst).font(.body.weight(.semibold)).strikethrough(x.klaar).foregroundStyle(Color.tekst)
                                if let op = x.op { Text(Date(ms: op).dagTekst + " om " + Date(ms: op).klok).font(.subheadline).foregroundStyle(laat ? Color.accent : .secondary) }
                            }.frame(maxWidth: .infinity, alignment: .leading).opacity(x.klaar ? 0.6 : 1)
                        }
                        if x.op != nil, !x.klaar { Button { zet(x) { $0.meld = !($0.meld ?? false) } } label: { Image(systemName: x.meld == true ? "bell.fill" : "bell.slash").foregroundStyle(x.meld == true ? Color.accent : .secondary).frame(width: 44, height: 44) }.accessibilityLabel(x.meld == true ? "Melding aan" : "Melding uit") }
                    }.buttonStyle(.borderless)
                }.onDelete { r in let weg = r.map { t[$0].id }; w.onthoud(); w.g.werk.removeAll { weg.contains($0.id) } }
            } header: { Text("\(naam) (\(t.count))").font(.headline).foregroundStyle(laat ? Color.accent : Color.tekst).textCase(nil) }
        }
    }
    private func zet(_ x: Item, _ f: (inout Item) -> Void) { if let i = w.g.werk.firstIndex(where: { $0.id == x.id }) { w.onthoud(); f(&w.g.werk[i]) } }
    private func vinkjes(_ b: Binding<[Item]>) -> some View {
        ForEach(b) { $x in
            Button { w.onthoud(); x.klaar.toggle() } label: { Label { Text(x.tekst).strikethrough(x.klaar).opacity(x.klaar ? 0.6 : 1) } icon: { Image(systemName: x.klaar ? "checkmark.circle.fill" : "circle").foregroundStyle(Color.accent) } }.foregroundStyle(Color.tekst)
        }.onDelete { w.onthoud(); b.wrappedValue.remove(atOffsets: $0) }
    }
    private var uren: some View {
        Section("Werkuren") {
            TimelineView(.periodic(from: .now, by: 30)) { t in
                let c = Calendar(identifier: .iso8601), week = c.dateInterval(of: .weekOfYear, for: t.date)?.start ?? t.date
                VStack(spacing: 14) {
                    HStack { teller("Vandaag", w.g.gewerkt(sinds: c.startOfDay(for: t.date))); teller("Deze week", w.g.gewerkt(sinds: week)) }
                    Button { Task { klokZin = await w.vraag(w.g.werkt > 0 ? "klok uit" : "klok in").tekst } } label: { Label(w.g.werkt > 0 ? "Klok uit" : "Klok in", systemImage: w.g.werkt > 0 ? "stop.fill" : "play.fill").frame(maxWidth: .infinity) }.buttonStyle(Vol())
                    if !klokZin.isEmpty { Text(klokZin).font(.subheadline) }
                }.padding(.vertical, 6)
            }
            ForEach(w.g.uren.prefix(14)) { u in HStack { rij(Date(ms: u.van).dagTekst, Date(ms: u.van).klok + " tot " + Date(ms: u.tot).klok); Spacer(); Text(((u.tot - u.van) / 1000).uurTekst).font(.headline).monospacedDigit() } }.onDelete { w.onthoud(); w.g.uren.remove(atOffsets: $0) }
        }
    }
    private func teller(_ n: String, _ s: Double) -> some View { VStack(alignment: .leading) { Text(s.uurTekst).font(.system(size: 30, weight: .heavy, design: .rounded)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6); Text(n).font(.footnote) }.frame(maxWidth: .infinity, alignment: .leading) }
    private func rij(_ a: String, _ b: String?) -> some View { VStack(alignment: .leading, spacing: 2) { Text(a); if let b { Text(b).font(.footnote).foregroundStyle(.secondary) } } }
    private func erbij() {
        guard magErbij else { return }
        let t = nieuw.trimmingCharacters(in: .whitespaces), c = Calendar.current; w.onthoud()
        switch soort {
        case .lijst: w.g.lijst.append(Item(id: nieuwId(), tekst: t))
        case .werk: if metTijd { w.g.werk.append(Item(id: nieuwId(), tekst: t, op: dag.ms, meld: melding)) } else { Task { klokZin = await w.vraag("werktaak " + t).tekst } }
        case .notities: w.g.notities.insert(Notitie(id: nieuwId(), tekst: t, op: Date.now.ms), at: 0)
        case .herinneringen: w.g.herinneringen.append(Herinnering(id: nieuwId(), tekst: t, op: metTijd ? dag.ms : nil))
        case .verjaardagen: w.g.verjaardagen.append(Verjaardag(id: nieuwId(), naam: t, dag: c.component(.day, from: dag), maand: c.component(.month, from: dag) - 1))
        case .uitgaven: w.g.uitgaven.insert(Uitgave(id: nieuwId(), tekst: t, bedrag: bedrag ?? 0, op: Date.now.ms), at: 0)
        }
        nieuw = ""; bedrag = nil
    }
}

struct TaakView: View {
    @State var taak: Item
    var klaar: (Item) -> Void
    @Environment(\.dismiss) private var weg
    private var tijd: Binding<Date> { Binding { taak.op.map { Date(ms: $0) } ?? .now.addingTimeInterval(3600) } set: { taak.op = $0.ms } }
    var body: some View {
        NavigationStack {
            Form {
                TextField("Taak", text: $taak.tekst, axis: .vertical)
                Toggle("Op een tijdstip", isOn: Binding { taak.op != nil } set: { taak.op = $0 ? Date.now.addingTimeInterval(3600).ms : nil; taak.meld = $0 ? true : nil })
                if taak.op != nil { DatePicker("Wanneer", selection: tijd); Toggle("Geef een melding", isOn: Binding { taak.meld ?? false } set: { taak.meld = $0 }) }
            }.navigationTitle("Werktaak").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuleer") { weg() } }
                ToolbarItem(placement: .confirmationAction) { Button("Bewaar") { klaar(taak); weg() }.disabled(taak.tekst.trimmingCharacters(in: .whitespaces).isEmpty) }
            }
        }.presentationDetents([.medium, .large])
    }
}

/// Vaste lijst voor het openen of sluiten van de winkel; begint elke dag opnieuw.
struct ChecklistView: View {
    let naam: String
    @Binding var lijst: [Punt]
    @EnvironmentObject var w: Winkel
    @State private var nieuw = ""
    var body: some View {
        List {
            Group {
                Section {
                    ForEach($lijst) { $x in
                        Button { w.onthoud(); x.op = x.klaar ? nil : Date.now.ms } label: { Label { Text(x.tekst).strikethrough(x.klaar).opacity(x.klaar ? 0.6 : 1) } icon: { Image(systemName: x.klaar ? "checkmark.circle.fill" : "circle").foregroundStyle(Color.accent) } }.foregroundStyle(Color.tekst)
                    }.onDelete { w.onthoud(); lijst.remove(atOffsets: $0) }.onMove { lijst.move(fromOffsets: $0, toOffset: $1) }
                } header: { ProgressView(value: Double(lijst.filter(\.klaar).count), total: Double(max(1, lijst.count))).tint(Color.kop).accessibilityLabel("\(lijst.filter(\.klaar).count) van \(lijst.count) klaar") } footer: { Text("Begint elke dag opnieuw. Veeg om te verwijderen, tik op Wijzig om te verplaatsen.") }
                Section { TextField("Punt toevoegen", text: $nieuw).onSubmit(erbij); Button("Voeg toe", action: erbij).font(.headline).disabled(nieuw.trimmingCharacters(in: .whitespaces).isEmpty) }
            }.listRowBackground(Color.vlak)
        }.scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle(naam).navigationBarTitleDisplayMode(.inline).toolbar { EditButton() }
    }
    private func erbij() { let t = nieuw.trimmingCharacters(in: .whitespaces); if !t.isEmpty { w.onthoud(); lijst.append(Punt(id: nieuwId(), tekst: t)); nieuw = "" } }
}

struct OverdrachtView: View {
    @EnvironmentObject var w: Winkel
    @State private var nieuw = ""
    private var tekst: String { "Overdracht\n" + w.g.overdracht.filter(\.nieuw).map { "- " + $0.tekst }.joined(separator: "\n") }
    var body: some View {
        List {
            Group {
                Section { TextField("Voor de volgende keer", text: $nieuw, axis: .vertical); Button("Voeg toe") { w.onthoud(); w.g.overdracht.insert(Overdracht(id: nieuwId(), tekst: nieuw, op: Date.now.ms), at: 0); nieuw = "" }.font(.headline).disabled(nieuw.trimmingCharacters(in: .whitespaces).isEmpty) } footer: { Text("Maatje leest dit voor als je inklokt.") }
                Section {
                    ForEach($w.g.overdracht) { $x in
                        Button { w.onthoud(); x.gelezen = x.nieuw ? Date.now.ms : nil } label: { Label { VStack(alignment: .leading) { Text(x.tekst).opacity(x.nieuw ? 1 : 0.6); Text(Date(ms: x.op).dagTekst).font(.footnote).foregroundStyle(.secondary) } } icon: { Image(systemName: x.nieuw ? "circle" : "checkmark.circle.fill").foregroundStyle(Color.accent) } }.foregroundStyle(Color.tekst)
                    }.onDelete { w.onthoud(); w.g.overdracht.remove(atOffsets: $0) }
                }
            }.listRowBackground(Color.vlak)
        }.scrollContentBackground(.hidden).background(Color.grond.ignoresSafeArea()).navigationTitle("Overdracht").navigationBarTitleDisplayMode(.inline)
            .toolbar { ShareLink(item: tekst).disabled(!w.g.overdracht.contains(where: \.nieuw)) }
    }
}

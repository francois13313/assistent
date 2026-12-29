import SwiftUI

struct PraatView: View {
    @EnvironmentObject var w: Winkel
    @StateObject private var oor = Oor()
    @StateObject private var stem = Stem()
    @State private var zin = ""
    @State private var hulp = false
    /// Alles wat je nu zegt of typt wordt een werktaak.
    @State private var werkstand = false
    @State private var melding: String?
    @FocusState private var typt: Bool
    @Environment(\.openURL) private var open
    private let snel = [("Mijn dag", "sun.max.fill", "Mijn dag"), ("10 min", "timer", "Zet een timer van 10 minuten"), ("Zaklamp", "flashlight.on.fill", "Zet de zaklamp aan"), ("Agenda", "calendar", "Wat staat er vandaag in mijn agenda")]

    private var status: String {
        if oor.luistert { return oor.tekst.isEmpty ? (werkstand ? "Welke werktaak?" : "Ik luister") : oor.tekst }
        if w.bezig { return "Even kijken" }
        return melding ?? "Tik en praat met \(w.g.naam)"
    }
    var body: some View {
        NavigationStack {
            VStack(spacing: 14) {
                if !typt {
                    Button { if !oor.luistert { werkstand = false }; luister() } label: { Gezicht(luistert: oor.luistert, spreekt: stem.spreekt) }
                        .buttonStyle(.plain).frame(maxWidth: 230, maxHeight: 230).accessibilityLabel(oor.luistert ? "Stop met luisteren" : "Praat met \(w.g.naam)")
                        .sensoryFeedback(.impact, trigger: oor.luistert)
                }
                Text(status).font(.title3.weight(.semibold)).multilineTextAlignment(.center).lineLimit(3).frame(minHeight: 28)
                Lopend()
                antwoorden
                if !typt {
                    Button { if !oor.luistert { werkstand = true }; luister() } label: { Label(oor.luistert && werkstand ? "Klaar" : "Werktaak inspreken", systemImage: "briefcase.fill").frame(maxWidth: .infinity) }.buttonStyle(Stil())
                    HStack(alignment: .top) {
                        ForEach(snel, id: \.0) { n, icoon, z in
                            Button { doe(z) } label: {
                                VStack(spacing: 6) {
                                    Image(systemName: icoon).font(.title3).foregroundStyle(Color.accent).frame(width: 52, height: 52).background(Color.vlak, in: .circle)
                                    Text(n).font(.footnote).lineLimit(1)
                                }.frame(maxWidth: .infinity)
                            }.buttonStyle(.plain)
                        }
                    }
                }
                HStack(spacing: 8) {
                    TextField(werkstand ? "Klant bellen om 15 uur" : "Of typ je commando", text: $zin).focused($typt).submitLabel(.send).onSubmit(stuur).padding(.horizontal, 18).frame(height: 48).background(Color.vlak, in: .capsule)
                    if !zin.isEmpty { Button(action: stuur) { Image(systemName: "arrow.up").font(.headline).foregroundStyle(Color.opKop).frame(width: 48, height: 48).background(Color.kop, in: .circle) }.accessibilityLabel("Verstuur") }
                }
            }
            .padding(.horizontal, 20).padding(.bottom, 12).foregroundStyle(Color.tekst)
            .frame(maxWidth: .infinity, maxHeight: .infinity).background(Color.grond.ignoresSafeArea())
            .toolbar { ToolbarItem(placement: .topBarTrailing) { Button("Voorbeelden", systemImage: "questionmark") { hulp = true } } }
            .toolbarBackground(.hidden, for: .navigationBar)
            .sheet(isPresented: $hulp) { HulpView { z in hulp = false; doe(z) } }
        }
    }
    private var antwoorden: some View {
        ScrollView {
            if let b = w.gesprek.last {
                VStack(alignment: .leading, spacing: 10) {
                    Text(b.vraag).font(.subheadline).opacity(0.75)
                    Text(b.tekst).font(.title3.weight(.semibold)).textSelection(.enabled)
                    if let u = b.url, let l = b.label { Button(l) { open(u) }.buttonStyle(Vol()) }
                    if b.terug { Button("Zet terug") { melding = w.terug() }.buttonStyle(Vol()) }
                }.frame(maxWidth: .infinity, alignment: .leading).padding(18).background(Color.vlak, in: .rect(cornerRadius: 24)).accessibilityElement(children: .contain)
            }
        }.scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
    }
    private func stuur() { let z = zin; zin = ""; typt = false; verwerk(z) }
    private func verwerk(_ z: String) { let w = werkstand; werkstand = false; doe(w ? "Werktaak " + z : z) }
    private func luister() {
        if oor.luistert { oor.stop(); return }
        stem.stil(); melding = nil
        Task { if let f = await oor.start({ t in if t.isEmpty { melding = "Ik hoorde niets. Probeer het nog eens" } else { verwerk(t) } }) { melding = f } }
    }
    private func doe(_ z: String) {
        guard !z.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        stem.stil(); melding = nil
        Task {
            let b = await w.vraag(z)
            if w.g.spreek { stem.zeg(b.tekst, stem: w.g.stem) }
            if b.meteen, let u = b.url { open(u) { ok in if !ok { melding = "Die app staat niet op je iPhone" } } }
        }
    }
}

/// Lopende timers en stopwatch, elk met een stopknop.
struct Lopend: View {
    @EnvironmentObject var w: Winkel
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { t in
            HStack(spacing: 10) {
                ForEach(w.g.timers.filter { $0.eind > t.date.ms }) { x in
                    pil("timer", Text(timerInterval: Date.now...max(.now, Date(ms: x.eind)), countsDown: true)) { w.g.timers.removeAll { $0.id == x.id } }
                }
                if w.g.stopwatch > 0 { pil("stopwatch", Text(Date(ms: w.g.stopwatch), style: .timer)) { w.g.stopwatch = 0 } }
            }
        }
    }
    private func pil(_ icoon: String, _ t: Text, stop: @escaping () -> Void) -> some View {
        HStack(spacing: 8) {
            Image(systemName: icoon); t.monospacedDigit().font(.title3.weight(.bold)).fixedSize()
            Button(action: stop) { Image(systemName: "xmark").font(.footnote.weight(.bold)).frame(width: 44, height: 44) }.accessibilityLabel("Stop")
        }.padding(.leading, 16).background(Color.kop, in: .capsule).foregroundStyle(Color.opKop)
    }
}

struct KlokView: View {
    @EnvironmentObject var w: Winkel
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { t in
            VStack(spacing: 12) {
                Text(t.date.klok).font(.system(size: 110, weight: .heavy, design: .rounded)).monospacedDigit().minimumScaleFactor(0.5).lineLimit(1)
                Text(t.date.formatted(Date.FormatStyle(locale: Date.nl).weekday(.wide).day().month(.wide))).font(.title2.weight(.semibold))
                if let h = w.g.herinneringen.filter({ ($0.op ?? 0) > t.date.ms }).min(by: { $0.op! < $1.op! }) { Text("\(h.tekst), \(Date(ms: h.op!).klok)").font(.title3) }
                Lopend()
            }.padding().frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .background(Color.inkt.ignoresSafeArea()).foregroundStyle(.white).contentShape(Rectangle()).onTapGesture { w.klok = false }
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }.onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
        .accessibilityAction(named: "Sluiten") { w.klok = false }.statusBarHidden()
    }
}

struct HulpView: View {
    var kies: (String) -> Void
    @Environment(\.dismiss) private var weg
    private let alles: [(String, String, [String])] = [
        ("Elke dag", "sun.max", ["Goedemorgen", "Zet een timer van 10 minuten", "Start de stopwatch", "Klokscherm"]),
        ("Onthouden", "brain", ["Herinner me om 18 uur aan de was", "Herinner me elke dag om 8 uur aan mijn vitamines", "Zet melk en brood op mijn lijst", "Noteer dat de sleutel bij oma ligt", "Waar ligt de sleutel", "Mama is jarig op 3 mei", "Ik heb 12 euro uitgegeven aan lunch", "Maak ongedaan"]),
        ("Werk", "briefcase", ["Werktaak klant bellen morgen om 10 uur", "Voor het werk dozen bestellen", "Zet op mijn werklijst dat ik de rekken moet vullen", "Zet rapport afmaken op mijn werklijst", "Wat staat er op mijn werklijst", "Vink rapport afmaken af", "Wat staat er op mijn openingslijst", "Zet kassa tellen op mijn sluitlijst", "Noteer voor morgen: levering controleren", "Ik begin met werken", "Ik stop met werken", "Hoeveel heb ik deze week gewerkt"]),
        ("Agenda en berichten", "calendar", ["Wat staat er morgen in mijn agenda", "Zet tandarts morgen om 15 uur in mijn agenda", "Bel mama", "Stuur een bericht naar mama: ik ben onderweg", "Schrijf een mail over het feest"]),
        ("Apps en onderweg", "iphone", ["Open WhatsApp", "Speel Stromae", "Navigeer naar Brussel", "Apotheek in de buurt", "Onthoud waar ik sta", "Waar staat mijn auto"]),
        ("iPhone bedienen", "slider.horizontal.3", ["Zet de zaklamp aan", "Zet het volume op 50 procent", "Zet het scherm feller", "Pauzeer de muziek", "Volgend nummer", "Welk nummer is dit", "Hoeveel batterij heb ik nog", "Hoeveel opslag is er vrij", "Typ ik ben er over 10 minuten", "Zet wifi uit"]),
        ("Weten", "lightbulb", ["Wat voor weer wordt het morgen", "Blijft het droog", "Kan ik morgen gaan skaten", "Wie is Stromae", "15 procent van 80", "Hoeveel is 5 mijl in kilometer", "Hoeveel is 20 dollar in euro", "Vertaal goedemorgen naar het Frans", "Hoeveel dagen tot kerst"])]
    var body: some View {
        NavigationStack {
            List { ForEach(alles, id: \.0) { t, i, z in Section { ForEach(z, id: \.self) { x in Button(x) { kies(x) }.foregroundStyle(Color.tekst) } } header: { Label(t, systemImage: i) } } }
                .navigationTitle("Zeg bijvoorbeeld").navigationBarTitleDisplayMode(.inline).toolbar { Button("Sluit") { weg() } }
        }
    }
}

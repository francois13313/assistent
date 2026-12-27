import AlarmKit
import AVFoundation
import Contacts
import CoreLocation
import EventKit
import Speech
import SwiftUI
import UserNotifications

// MARK: Luisteren
@MainActor final class Oor: ObservableObject {
    @Published var luistert = false
    @Published var tekst = ""
    private let motor = AVAudioEngine()
    private var verzoek: SFSpeechAudioBufferRecognitionRequest?
    private var taak: SFSpeechRecognitionTask?
    private var stilte: Task<Void, Never>?
    private var klaar: ((String) -> Void)?

    /// Geeft een foutmelding terug, of nil als het luisteren begonnen is.
    func start(_ klaar: @escaping (String) -> Void) async -> String? {
        guard !luistert else { return nil }
        let spraak = await withCheckedContinuation { c in SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0) } }
        guard spraak == .authorized, await AVAudioApplication.requestRecordPermission() else { return "Zet de microfoon en spraakherkenning aan bij Instellingen, Maatje." }
        guard let h = SFSpeechRecognizer(locale: Locale(identifier: "nl-BE")) ?? SFSpeechRecognizer(locale: Locale(identifier: "nl-NL")), h.isAvailable else { return "Spraakherkenning is nu niet beschikbaar." }
        do {
            let s = AVAudioSession.sharedInstance()
            try s.setCategory(.playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker])
            try s.setActive(true, options: .notifyOthersOnDeactivation)
            let v = SFSpeechAudioBufferRecognitionRequest(); v.shouldReportPartialResults = true
            let invoer = motor.inputNode, vorm = invoer.outputFormat(forBus: 0)
            guard vorm.sampleRate > 0 else { return "Ik vind geen microfoon." }
            invoer.installTap(onBus: 0, bufferSize: 1024, format: vorm) { b, _ in v.append(b) }
            motor.prepare(); try motor.start()
            verzoek = v; self.klaar = klaar; tekst = ""; luistert = true
            taak = h.recognitionTask(with: v) { [weak self] r, fout in
                let t = r?.bestTranscription.formattedString, eind = r?.isFinal ?? false
                Task { @MainActor in
                    guard let self, self.luistert else { return }
                    if let t { self.tekst = t; self.wacht(1.4) }
                    if eind || fout != nil { self.stop() }
                }
            }
            wacht(6)
            return nil
        } catch { motor.inputNode.removeTap(onBus: 0); return "De microfoon start niet." }
    }
    private func wacht(_ s: Double) {
        stilte?.cancel()
        stilte = Task { try? await Task.sleep(for: .seconds(s)); if !Task.isCancelled { stop() } }
    }
    func stop() {
        guard luistert else { return }
        luistert = false; stilte?.cancel()
        motor.stop(); motor.inputNode.removeTap(onBus: 0)
        verzoek?.endAudio(); taak?.cancel(); verzoek = nil; taak = nil
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: .duckOthers)
        let k = klaar; klaar = nil; k?(tekst)
    }
}

// MARK: Spreken
@MainActor final class Stem: NSObject, ObservableObject, AVSpeechSynthesizerDelegate {
    @Published var spreekt = false
    private let s = AVSpeechSynthesizer()
    override init() { super.init(); s.delegate = self }
    /// Beste stem eerst: premium, dan verbeterd, en bij gelijke kwaliteit Vlaams.
    static var stemmen: [AVSpeechSynthesisVoice] {
        AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("nl") && !$0.voiceTraits.contains(.isNoveltyVoice) }
            .sorted { ($0.quality.rawValue, $0.language == "nl-BE" ? 1 : 0) > ($1.quality.rawValue, $1.language == "nl-BE" ? 1 : 0) }
    }
    static var heeftGoede: Bool { stemmen.contains { $0.quality != .default } }
    func zeg(_ t: String, stem: String) {
        s.stopSpeaking(at: .immediate)
        let v = AVSpeechSynthesisVoice(identifier: stem) ?? Self.stemmen.first ?? AVSpeechSynthesisVoice(language: "nl-NL")
        for z in Brein.deel.zinnen(t) {
            let u = AVSpeechUtterance(string: z)
            u.voice = v; u.rate = AVSpeechUtteranceDefaultSpeechRate * 0.97; u.postUtteranceDelay = 0.18
            s.speak(u)
        }
    }
    func stil() { s.stopSpeaking(at: .immediate) }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didStart u: AVSpeechUtterance) { Task { @MainActor in spreekt = true } }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { let nog = s.isSpeaking; Task { @MainActor in if !nog { spreekt = false } } }
    nonisolated func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { Task { @MainActor in spreekt = false } }
}

// MARK: Alarmen en meldingen
@available(iOS 26.0, *) struct MaatjeAlarm: AlarmMetadata {}

enum Seinen {
    struct Sein { var id: String; var tekst: String; var op: Date; var herhaal: String? }

    /// Plant alles opnieuw. iOS 26 krijgt echte alarmen, die ook op stil afgaan; anders gewone meldingen.
    @MainActor static func plan(_ g: Gegevens) async {
        var s = g.timers.map { Sein(id: $0.id, tekst: "Je timer is klaar", op: Date(ms: $0.eind)) }
        s += g.herinneringen.compactMap { h in h.op.map { Sein(id: h.id, tekst: h.tekst, op: Date(ms: $0), herhaal: h.herhaal) } }
        s = s.filter { $0.op > .now }
        let centrum = UNUserNotificationCenter.current()
        centrum.removeAllPendingNotificationRequests()
        await werk(g, centrum)
        if #available(iOS 26.0, *) {
            for a in (try? AlarmManager.shared.alarms) ?? [] { try? AlarmManager.shared.cancel(id: a.id) }
            if s.isEmpty { return }
            if (try? await AlarmManager.shared.requestAuthorization()) == .authorized {
                var over: [Sein] = []
                for x in s { do { try await alarm(x) } catch { over.append(x) } }
                s = over
            }
        }
        guard !s.isEmpty, (try? await centrum.requestAuthorization(options: [.alert, .sound])) == true else { return }
        for x in s.sorted(by: { $0.op < $1.op }).prefix(30) {
            let c = UNMutableNotificationContent(); c.title = "Maatje"; c.body = x.tekst; c.sound = .default
            let delen: Set<Calendar.Component> = x.herhaal == "dag" ? [.hour, .minute] : x.herhaal == "week" ? [.weekday, .hour, .minute] : [.year, .month, .day, .hour, .minute, .second]
            let t = UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents(delen, from: x.op), repeats: x.herhaal != nil)
            try? await centrum.add(UNNotificationRequest(identifier: x.id, content: c, trigger: t))
        }
    }

    /// Werktaken geven een gewone melding, met knoppen om af te vinken of uit te stellen.
    @MainActor private static func werk(_ g: Gegevens, _ centrum: UNUserNotificationCenter) async {
        let t = g.werk.filter { !$0.klaar && $0.meld == true && ($0.op ?? 0) > Date.now.ms }.sorted { $0.op! < $1.op! }
        guard g.werkMeld, !t.isEmpty, (try? await centrum.requestAuthorization(options: [.alert, .sound])) == true else { return }
        for x in t.prefix(30) {
            let c = UNMutableNotificationContent(); c.title = "Werk"; c.body = x.tekst; c.sound = .default; c.categoryIdentifier = Melder.werk; c.threadIdentifier = Melder.werk
            let tr = UNCalendarNotificationTrigger(dateMatching: Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: Date(ms: x.op!)), repeats: false)
            try? await centrum.add(UNNotificationRequest(identifier: "werk-" + x.id, content: c, trigger: tr))
        }
    }

    @available(iOS 26.0, *) private static func alarm(_ x: Sein) async throws {
        let knop = AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.fill")
        let beeld = AlarmPresentation(alert: .init(title: LocalizedStringResource(stringLiteral: x.tekst), stopButton: knop))
        let info = AlarmAttributes<MaatjeAlarm>(presentation: beeld, metadata: MaatjeAlarm(), tintColor: Color.rood)
        let wanneer: Alarm.Schedule
        if let h = x.herhaal {
            let c = Calendar.current.dateComponents([.hour, .minute, .weekday], from: x.op)
            let dagen: [Locale.Weekday] = [.sunday, .monday, .tuesday, .wednesday, .thursday, .friday, .saturday]
            wanneer = .relative(.init(time: .init(hour: c.hour ?? 9, minute: c.minute ?? 0), repeats: .weekly(h == "dag" ? dagen : [dagen[(c.weekday ?? 1) - 1]])))
        } else { wanneer = .fixed(x.op) }
        _ = try await AlarmManager.shared.schedule(id: UUID(), configuration: .alarm(schedule: wanneer, attributes: info))
    }
}

/// Toont meldingen ook als Maatje open is en verwerkt de knoppen erop.
final class Melder: NSObject, UNUserNotificationCenterDelegate {
    static let deel = Melder(), werk = "werk"
    func begin() {
        let c = UNUserNotificationCenter.current(); c.delegate = self
        c.setNotificationCategories([UNNotificationCategory(identifier: Self.werk, actions: [UNNotificationAction(identifier: "klaar", title: "Klaar"), UNNotificationAction(identifier: "later", title: "Over een uur opnieuw")], intentIdentifiers: [])])
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .sound, .list] }
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        let id = r.notification.request.identifier, knop = r.actionIdentifier
        guard id.hasPrefix("werk-"), knop == "klaar" || knop == "later" else { return }
        await Winkel.deel.taak(String(id.dropFirst(5)), klaar: knop == "klaar")
    }
}

// MARK: Agenda
@MainActor enum Agenda {
    private static let winkel = EKEventStore()
    static let geenToegang = "Ik mag niet in je agenda. Zet dat aan bij Instellingen, Maatje, Agenda's."
    static func zet(_ titel: String, _ op: Date) async -> Bool {
        guard (try? await winkel.requestFullAccessToEvents()) == true, let k = winkel.defaultCalendarForNewEvents else { return false }
        let e = EKEvent(eventStore: winkel); e.title = titel; e.startDate = op; e.endDate = op.addingTimeInterval(3600); e.calendar = k
        return (try? winkel.save(e, span: .thisEvent)) != nil
    }
    static func lees(_ van: Date, _ tot: Date, _ naam: String) async -> String {
        guard (try? await winkel.requestFullAccessToEvents()) == true else { return geenToegang }
        let e = winkel.events(matching: winkel.predicateForEvents(withStart: van, end: tot, calendars: nil)).sorted { $0.startDate < $1.startDate }
        if e.isEmpty { return "Je hebt \(naam) niets in je agenda." }
        let week = tot.timeIntervalSince(van) > 90_000
        let r = e.prefix(8).map { x in (week ? x.startDate.dagTekst + " " : "") + (x.isAllDay ? "de hele dag" : "om " + x.startDate.klok) + ": " + (x.title ?? "Afspraak") }
        return "Voor \(naam): " + r.joined(separator: ", ") + (e.count > 8 ? ", en nog \(e.count - 8) andere." : ".")
    }
}

// MARK: Contacten
enum Adresboek {
    /// Alleen opgevraagd bij bellen of een bericht; de nummers worden nergens bewaard.
    static func voor(_ zin: String) async -> [Contact] {
        guard zin.range(of: #"\b(bel|stuur|verstuur)\b"#, options: [.regularExpression, .caseInsensitive]) != nil else { return [] }
        let w = CNContactStore()
        guard (try? await w.requestAccess(for: .contacts)) == true else { return [] }
        return await Task.detached {
            let sleutels = [CNContactGivenNameKey, CNContactFamilyNameKey, CNContactNicknameKey, CNContactPhoneNumbersKey] as [CNKeyDescriptor]
            var uit: [Contact] = []
            try? w.enumerateContacts(with: CNContactFetchRequest(keysToFetch: sleutels)) { c, _ in
                let mobiel = c.phoneNumbers.first { $0.label == CNLabelPhoneNumberMobile || $0.label == CNLabelPhoneNumberiPhone } ?? c.phoneNumbers.first
                guard let n = mobiel?.value.stringValue else { return }
                for naam in Set([c.givenName + " " + c.familyName, c.givenName, c.nickname].map { $0.trimmingCharacters(in: .whitespaces) }) where !naam.isEmpty { uit.append(Contact(naam: naam, nummer: n)) }
            }
            return uit
        }.value
    }
}

// MARK: Locatie
@MainActor final class Waar: NSObject, CLLocationManagerDelegate {
    private let m = CLLocationManager()
    private var c: CheckedContinuation<CLLocation?, Never>?
    func nu() async -> CLLocation? {
        guard c == nil else { return nil }
        m.delegate = self; m.desiredAccuracy = kCLLocationAccuracyBest
        return await withCheckedContinuation { c = $0; m.authorizationStatus == .notDetermined ? m.requestWhenInUseAuthorization() : m.requestLocation() }
    }
    private func klaar(_ l: CLLocation?) { c?.resume(returning: l); c = nil }
    nonisolated func locationManagerDidChangeAuthorization(_ x: CLLocationManager) {
        Task { @MainActor in
            guard c != nil else { return }
            switch m.authorizationStatus { case .notDetermined: break; case .authorizedAlways, .authorizedWhenInUse: m.requestLocation(); default: klaar(nil) }
        }
    }
    nonisolated func locationManager(_ x: CLLocationManager, didUpdateLocations l: [CLLocation]) { Task { @MainActor in klaar(l.last) } }
    nonisolated func locationManager(_ x: CLLocationManager, didFailWithError e: Error) { Task { @MainActor in klaar(nil) } }
}

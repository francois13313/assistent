import AVFoundation
import MediaPlayer
import UIKit

/// Wat iOS een app zelf laat bedienen. Geeft een eigen antwoord terug, of nil als het gewone antwoord klopt.
@MainActor enum Toestel {
    static func doe(_ a: Antwoord.Apparaat) async -> String? {
        switch a.wat {
        case "zaklamp":
            guard let c = AVCaptureDevice.default(for: .video), c.hasTorch, (try? c.lockForConfiguration()) != nil else { return "Ik kan de zaklamp nu niet bedienen." }
            defer { c.unlockForConfiguration() }
            c.torchMode = a.getal == 0 ? .off : .on
        case "helderheid":
            guard let s = scherm else { return "Open Maatje om de helderheid te veranderen." }
            s.brightness = min(1, max(0, a.getal.map { CGFloat($0) } ?? s.brightness + CGFloat(a.stap ?? 0)))
        case "volume": return await volume(a)
        case "pauze", "speel", "volgende", "vorige", "nummer": return await muziek(a.wat)
        case "batterij":
            UIDevice.current.isBatteryMonitoringEnabled = true
            let n = UIDevice.current.batteryLevel; if n < 0 { return "Ik kan je batterij nu niet aflezen." }
            return "Je batterij staat op \(Int((n * 100).rounded())) procent" + ([.charging, .full].contains(UIDevice.current.batteryState) ? " en laadt op." : ".")
        case "opslag":
            guard let v = try? URL.homeDirectory.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage else { return "Ik kan je opslag nu niet aflezen." }
            return "Je hebt nog ongeveer \(v / 1_000_000_000) gigabyte vrij."
        case "klembord": return UIPasteboard.general.string.map { "Op je klembord staat: " + $0.prefix(600) } ?? "Er staat geen tekst op je klembord."
        case "kopieer": UIPasteboard.general.string = a.tekst
        default: return "Dat kan ik nog niet."
        }
        return nil
    }
    private static var venster: UIWindow? { UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap(\.windows).first { $0.isKeyWindow } }
    private static var scherm: UIScreen? { venster?.windowScene?.screen }

    /// iOS heeft geen gewone functie voor het volume; de schuif van Apple zelf wel.
    private static func volume(_ a: Antwoord.Apparaat) async -> String? {
        guard let v = venster else { return "Open Maatje om het volume te veranderen." }
        let m = MPVolumeView(frame: CGRect(x: -2000, y: -2000, width: 100, height: 40)); v.addSubview(m); defer { m.removeFromSuperview() }
        try? await Task.sleep(for: .milliseconds(200))
        guard let s = m.subviews.compactMap({ $0 as? UISlider }).first else { return "Ik kan het volume nu niet veranderen." }
        let nu = AVAudioSession.sharedInstance().outputVolume
        s.setValue(min(1, max(0, a.getal.map { Float($0) } ?? nu + Float(a.stap ?? 0))), animated: false); s.sendActions(for: .valueChanged)
        try? await Task.sleep(for: .milliseconds(200))
        return nil
    }
    private static func muziek(_ wat: String) async -> String? {
        let ok = await withCheckedContinuation { c in MPMediaLibrary.requestAuthorization { c.resume(returning: $0 == .authorized) } }
        guard ok else { return "Ik mag je muziek niet bedienen. Zet dat aan bij Instellingen, Maatje." }
        let p = MPMusicPlayerController.systemMusicPlayer
        if wat == "nummer" { return p.nowPlayingItem.map { "Dit is \($0.title ?? "een onbekend nummer")" + ($0.artist.map { " van " + $0 } ?? "") + "." } ?? "Er speelt niets in Apple Music." }
        if p.nowPlayingItem == nil { return "Er staat niets klaar in Apple Music. Andere muziekapps kan ik niet bedienen." }
        switch wat { case "pauze": p.pause(); case "speel": p.play(); case "volgende": p.skipToNextItem(); default: p.skipToPreviousItem() }
        return nil
    }
}

import Foundation
import JavaScriptCore

struct Antwoord: Decodable {
    struct Afspraak: Decodable { var titel: String; var op: Double }
    struct Agenda: Decodable { var van: Double; var tot: Double; var naam: String }
    struct Apparaat: Decodable, Equatable { var wat: String; var getal: Double?; var stap: Double?; var tekst: String? }
    var say: String?
    var apparaat: Apparaat?
    var url: String?, label: String?
    var undo: Bool?, kanTerug: Bool?, klok: Bool?, plaats: Bool?
    var afspraak: Afspraak?, agenda: Agenda?
}

/// Voert brein.js uit, dezelfde commando's als in de web-app.
@MainActor final class Brein {
    static let deel = Brein()
    private let js = JSContext()!

    private init() {
        js.exceptionHandler = { _, e in print("brein:", e?.toString() ?? "?") }
        // JavaScriptCore heeft zelf geen netwerk: fetch loopt via URLSession.
        let haal: @convention(block) (String, JSValue, JSValue) -> Void = { adres, goed, fout in
            guard let u = URL(string: adres), u.scheme == "https" else { fout.call(withArguments: ["adres"]); return }
            var vraag = URLRequest(url: u); vraag.timeoutInterval = 9
            URLSession.shared.dataTask(with: vraag) { data, antwoord, _ in
                let ok = (antwoord as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
                let tekst = data.flatMap { String(data: $0, encoding: .utf8) }
                DispatchQueue.main.async {
                    if ok, let tekst { goed.call(withArguments: [tekst]) } else { fout.call(withArguments: ["net"]) }
                }
            }.resume()
        }
        js.setObject(haal, forKeyedSubscript: "_haal" as NSString)
        js.evaluateScript("""
        var setTimeout = () => 0, clearTimeout = () => {};
        var AbortController = class { constructor() { this.signal = null } abort() {} };
        var fetch = u => new Promise((ja, nee) => _haal(u, t => ja({ok: true, json: async () => JSON.parse(t)}), e => nee(new Error(e))));
        """)
        if let pad = Bundle.main.url(forResource: "brein", withExtension: "js"), let bron = try? String(contentsOf: pad, encoding: .utf8) { js.evaluateScript(bron) }
        js.evaluateScript("""
        function _vraag(zin, json, klaar) {
          const d = JSON.parse(json); let r;
          try { r = Brein.verwerk(zin, d) } catch (e) { r = {say: 'Daar ging iets mis. Probeer het anders te zeggen.'} }
          delete d.native; delete d.adresboek; const na = JSON.stringify(d);
          Promise.resolve(r).then(x => klaar(JSON.stringify(x), na), () => klaar('{"say":"Dat lukt nu niet."}', na));
        }
        """)
    }

    /// Het antwoord in losse zinnen, zoals je het zou uitspreken.
    func zinnen(_ t: String) -> [String] {
        (js.objectForKeyedSubscript("Brein")?.invokeMethod("zinnen", withArguments: [t])?.toArray() as? [String]) ?? [t]
    }

    func vraag(_ zin: String, _ g: Gegevens, adresboek: [Contact]) async -> (Antwoord, Gegevens) {
        var d = (try? JSONSerialization.jsonObject(with: g.json) as? [String: Any]) ?? [:]
        d["native"] = true
        d["adresboek"] = adresboek.map { ["naam": $0.naam, "nummer": $0.nummer] }
        let json = (try? JSONSerialization.data(withJSONObject: d)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        let (a, na): (String, String) = await withCheckedContinuation { c in
            let klaar: @convention(block) (String, String) -> Void = { c.resume(returning: ($0, $1)) }
            guard let f = js.objectForKeyedSubscript("_vraag"), !f.isUndefined else { c.resume(returning: ("{}", "{}")); return }
            f.call(withArguments: [zin, json, JSValue(object: klaar, in: js)!])
        }
        let antwoord = (try? JSONDecoder().decode(Antwoord.self, from: Data(a.utf8))) ?? Antwoord(say: "Daar ging iets mis.")
        return (antwoord, Gegevens.lees(Data(na.utf8)) ?? g)
    }
}

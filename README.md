# Mijn assistent

Nederlandstalige spraakassistent met vaste commando's, als web-app voor de iPhone. Geen server of account nodig.
Zet `index.html`, `brein.js`, `sw.js`, `icon.png` en `manifest.webmanifest` op een https-adres, bijvoorbeeld GitHub Pages.

## Starten met Siri

Maak in de app Opdrachten een opdracht met de naam van je assistent (standaard **Maatje**):

1. **Dicteer tekst**, taal Nederlands.
2. **URL-codering** (Engels: URL Encode) van de gedicteerde tekst.
3. **Tekst**: `https://jouw-adres/#q=` met de gecodeerde tekst er direct achter, zonder spatie of nieuwe regel.
4. **Open URL's**, met als invoer alleen de variabele **Tekst**.

Zeg "Hé Siri, Maatje" en spreek je commando in. In de app staat bij Instellingen het juiste adres om te kopiëren.

- iOS laat geluid pas toe na een tik: tik op het gezichtje om het antwoord te horen.
- Apps en telefoongesprekken starten na een tik op de knop.
- Gebruik de app in Safari. Een versie op het beginscherm bewaart aparte lijsten.

Testen: `node test.js`

## iPhone-app

De map `ios` bevat een echte iPhone-app (SwiftUI) die dezelfde `brein.js` gebruikt. GitHub Actions test hem in de simulator en maakt
`Maatje.ipa` (Actions, laatste run van "iPhone-app", onderdeel `Maatje-iPhone`). Dat bestand is niet ondertekend: installeer het met
bijvoorbeeld iloader en SideStore, of onderteken het met een Apple-ontwikkelaarsaccount. Zet nooit sleutels of klantgegevens in deze repository.

### Zelf op je iPhone zetten met een Mac

Download deze branch als zip, open `ios/Maatje.xcodeproj` in Xcode, kies bij Signing & Capabilities je eigen team, sluit je iPhone aan
en klik op Run. Met een gratis Apple-account werkt de app 7 dagen; daarna klik je opnieuw op Run. Je gegevens blijven dan staan.

Verander je `ios/project.yml` of voeg je bestanden toe, maak het project dan opnieuw met `xcodegen` (of via de workflow Xcode-project).

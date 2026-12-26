# Mijn assistent

Nederlandstalige spraakassistent met vaste commando's, als web-app voor de iPhone. Geen server of account nodig.
Zet `index.html`, `brein.js`, `sw.js`, `icon.png` en `manifest.webmanifest` op een https-adres, bijvoorbeeld GitHub Pages.

## Starten met Siri

Maak in de app Opdrachten een opdracht met de naam van je assistent (standaard **Maatje**):

1. **Dicteer tekst**, taal Nederlands.
2. **URL-codering** (Engels: URL Encode) van de gedicteerde tekst.
3. **Open URL's**: `https://jouw-adres/#q=` met de gecodeerde tekst er direct achter.

Zeg "Hé Siri, Maatje" en spreek je commando in. In de app staat bij Instellingen het juiste adres om te kopiëren.

- iOS laat geluid pas toe na een tik: tik op het gezichtje om het antwoord te horen.
- Apps en telefoongesprekken starten na een tik op de knop.
- Gebruik de app in Safari. Een versie op het beginscherm bewaart aparte lijsten.

Testen: `node test.js`

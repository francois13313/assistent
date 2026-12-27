// node test.js
const {verwerk, moment, reken} = require('./brein.js'), assert = require('assert');
const nu = new Date(2026, 11, 26, 10, 0); // zaterdag
const nieuw = () => ({naam:'Maatje',ik:'',stad:'Gent',timers:[],lijst:[],notities:[],herinneringen:[],contacten:[{naam:'Mama',nummer:'+32 470 00 00 00'}],uitgaven:[],verjaardagen:[{naam:'Oma',dag:28,maand:11}],stopwatch:0,auto:null,eigen:[{zin:'welterusten',soort:'opdracht',doe:'Slaap'}]});
let fout = 0;
const t = (zin, check) => { const d = nieuw(); let r; try { r = verwerk(zin, d, nu); check(r, d); } catch (e) { fout++; console.log('FOUT', zin, '\n ', e.message.split('\n')[0], JSON.stringify(r), JSON.stringify(d.herinneringen)); } };
const zegt = re => r => assert.match(r.say, re);
const url = re => r => assert.match(r.url, re);
const om = (re, ...w) => (r, d) => { assert.match(d.herinneringen[0].tekst, re); assert.equal(new Date(d.herinneringen[0].op).toString(), new Date(2026, ...w).toString()); };
t('Hoe laat is het?', zegt(/10:00/));
t('welke dag is het morgen', zegt(/zondag 27 december/));
t('Hey Maatje, zet een timer van 10 minuten', (r, d) => assert.equal(d.timers[0].duur, 600));
t('zet een timer van anderhalf uur', (r, d) => assert.equal(d.timers[0].duur, 5400));
t('timer 1 uur en 20 minuten', (r, d) => assert.equal(d.timers[0].duur, 4800));
t('timer van een half uur', (r, d) => assert.equal(d.timers[0].duur, 1800));
t('herinner me om 18 uur aan de was', om(/^de was$/, 11, 26, 18, 0));
t('herinner me morgen om half 9 aan de vuilnis', om(/^de vuilnis$/, 11, 27, 8, 30));
t('herinner me over 20 minuten aan de oven', om(/^de oven$/, 11, 26, 10, 20));
t('herinner me eraan om mama te bellen morgenavond om 8 uur', om(/^mama te bellen$/, 11, 27, 20, 0));
t('herinner me maandag om kwart voor 4 aan school', om(/^school$/, 11, 28, 15, 45));
t('herinner me vanavond aan de medicatie', om(/^de medicatie$/, 11, 26, 19, 0));
t('herinner me aan de sleutels', (r, d) => { assert.equal(d.herinneringen[0].tekst, 'de sleutels'); assert.equal(d.herinneringen[0].op, null); });
t('zet tandarts morgen om 15 uur in mijn agenda', r => { assert.match(r.ics, /SUMMARY:Tandarts\r/); assert.match(r.ics, /DTSTART:20261227T150000/); });
t('maak een afspraak met Jan op dinsdag om 14:30', r => { assert.match(r.ics, /SUMMARY:Met Jan\r/); assert.match(r.ics, /20261229T143000/); });
t('wat staat er in mijn agenda', url(/calshow/));
t('zet melk, brood en eieren op mijn boodschappenlijst', (r, d) => assert.deepEqual(d.lijst.map(i => i.tekst), ['Melk','Brood','Eieren']));
t('voeg kaas toe aan de lijst', (r, d) => assert.equal(d.lijst[0].tekst, 'Kaas'));
t('noteer dat de code van de fiets 4 is', (r, d) => assert.equal(d.notities[0].tekst, 'De code van de fiets 4 is'));
t('bel mama', url(/^tel:\+32470000000$/));
t('stuur een whatsapp naar mama: ik ben onderweg', url(/wa\.me\/32470000000\?text=Ik%20ben/));
t('stuur een bericht naar mama dat ik later ben', url(/^sms:\+32470000000&body=Ik%20later/));
t('open whatsapp', url(/^whatsapp/)); t('open vrt.be', url(/^https:\/\/vrt\.be/));
t('speel Stromae op spotify', url(/^spotify:search:Stromae$/));
t('navigeer naar Brussel', url(/daddr=Brussel/));
t('hoeveel is 12 keer 7', zegt(/ 84\./)); t('15 procent van 80', zegt(/ 12\./)); t('wat is 3,5 plus 2', zegt(/5,5/)); t('10 gedeeld door 0', zegt(/nul/));
t('herinner me elke dag om 8 uur aan mijn vitamines', (r, d) => { om(/^mijn vitamines$/, 11, 27, 8, 0)(r, d); assert.equal(d.herinneringen[0].herhaal, 'dag'); });
t('herinner me elke maandag om 19 uur aan het vuilnis', (r, d) => { om(/^het vuilnis$/, 11, 28, 19, 0)(r, d); assert.equal(d.herinneringen[0].herhaal, 'week'); });
t('herinner me elke avond aan de medicatie', om(/^de medicatie$/, 11, 26, 19, 0));
t('zet feest op 3 mei om 20 uur in mijn agenda', r => { assert.match(r.ics, /SUMMARY:Feest\r/); assert.match(r.ics, /20270503T200000/); });
t('mama is jarig op 3 mei', (r, d) => { assert.equal(d.verjaardagen[1].naam, 'Mama'); assert.equal(d.verjaardagen[1].maand, 4); });
t('mama is jarig op 31 februari', zegt(/bestaat niet/)); t('wie is er binnenkort jarig', zegt(/Oma over 2 dagen/)); t('wanneer is oma jarig', zegt(/28 december, over 2/));
t('hoeveel dagen tot nieuwjaar', zegt(/Nog 6 dagen/)); t('hoeveel nachten nog tot kerst', zegt(/364/));
t('ik heb 12,50 euro uitgegeven aan lunch', (r, d) => { assert.equal(d.uitgaven[0].bedrag, 12.5); assert.equal(d.uitgaven[0].tekst, 'Lunch'); });
t('ik heb €8 betaald voor koffie', (r, d) => assert.equal(d.uitgaven[0].bedrag, 8)); t('ik heb 20 euro aan boodschappen uitgegeven', (r, d) => assert.equal(d.uitgaven[0].tekst, 'Boodschappen'));
t('hoeveel heb ik deze maand uitgegeven', zegt(/nog geen/));
t('hoeveel is 5 mijl in kilometer', zegt(/8,04672 kilometer/)); t('hoeveel gram is 2 kilo', zegt(/2\.?000 gram/)); t('hoeveel is 20 graden in fahrenheit', zegt(/68 graden/));
t('welk weeknummer is het', zegt(/week 52/)); t('start de stopwatch', (r, d) => assert.equal(d.stopwatch, +nu)); t('stop de stopwatch', zegt(/loopt niet/));
t('waar staat mijn auto', zegt(/geen plek/)); t('onthoud waar ik sta', r => assert.equal(r.plaats, true)); t('klokscherm', r => assert.equal(r.klok, true));
t('vertaal goede reis naar het Frans', url(/tl=fr&text=goede%20reis/)); t('apotheek in de buurt', url(/q=apotheek$/)); t('kies tussen pizza en pasta', zegt(/^(Pizza|Pasta)\.$/));
t('bel 112', url(/^tel:112$/)); t('wat is mijn wificode', zegt(/geen notitie/));
{ const d = nieuw(); verwerk('noteer dat de sleutel bij oma ligt', d, nu); assert.match(verwerk('waar ligt de sleutel', d, nu).say, /bij oma/); }
{ const b = require('./brein.js'); assert.equal(b.naar(+new Date(2026, 11, 20, 8), 'dag', +nu), +new Date(2026, 11, 27, 8)); }
{ const d = {...nieuw(), native: true, adresboek: [{naam: 'Jan', nummer: '0470 11 22 33'}]};
  assert.deepEqual(verwerk('zet tandarts morgen om 15 uur in mijn agenda', d, nu).afspraak, {titel: 'Tandarts', op: +new Date(2026, 11, 27, 15)});
  assert.deepEqual(verwerk('wat staat er morgen in mijn agenda', d, nu).agenda, {van: +new Date(2026, 11, 27), tot: +new Date(2026, 11, 28), naam: 'morgen'});
  assert.equal(verwerk('bel jan', d, nu).url, 'tel:0470112233'); }
{ const n = z => verwerk(z, {...nieuw(), native: true}, nu), a = (z, w) => assert.deepEqual(n(z).apparaat, w, z);
  a('zet de zaklamp aan', {wat: 'zaklamp', getal: 1}); a('doe de zaklamp uit', {wat: 'zaklamp', getal: 0}); a('zet het volume op 50 procent', {wat: 'volume', getal: .5}); a('zet het scherm feller', {wat: 'helderheid', stap: .15});
  a('harder', {wat: 'volume', stap: .15}); a('pauzeer de muziek', {wat: 'pauze'}); a('speel verder', {wat: 'speel'}); a('volgend nummer', {wat: 'volgende'}); a('vorig nummer', {wat: 'vorige'}); a('hoeveel batterij heb ik nog', {wat: 'batterij'}); a('typ ik ben er zo', {wat: 'kopieer', tekst: 'Ik ben er zo'});
  assert.match(n('zet wifi uit').url, /name=Wifi%20uit&x-success=maatje/); assert.match(n('schakel niet storen in').url, /name=Niet%20storen%20aan/);
  assert.match(n('speel Stromae').url, /term=Stromae/); assert.equal(n('stop de timer').say, 'Er loopt geen timer.'); assert.equal(n('zet melk op mijn lijst').say, 'Melk staat op je lijst.'); assert.match(n('facetime mama').url || n('facetime mama').say, /facetime:\/\/\+32/); assert.equal(n('stop de stopwatch').say, 'De stopwatch loopt niet.'); }
t('zet bluetooth uit', url(/run-shortcut\?name=Bluetooth%20uit$/)); t('open snapchat', url(/^snapchat/));
t('zet rapport afmaken op mijn werklijst', (r, d) => { assert.equal(d.werk[0].tekst, 'Rapport afmaken'); assert.equal(d.lijst.length, 0); });
t('voeg offerte toe aan werk', (r, d) => assert.equal(d.werk[0].tekst, 'Offerte')); t('werktaak: klant bellen', (r, d) => assert.equal(d.werk[0].tekst, 'Klant bellen'));
t('wat moet ik doen voor het werk', zegt(/geen open/)); t('klok uit', zegt(/niet ingeklokt/)); t('zet melk op mijn lijst', (r, d) => { assert.equal(d.lijst.length, 1); assert.equal(d.werk.length, 0); });
t('zet vergadering op het werk morgen om 15 uur in mijn agenda', r => assert.match(r.ics, /20261227T150000/));
{ const d = nieuw(), l = new Date(+nu + 90 * 60000); verwerk('ik begin met werken', d, nu); assert.match(verwerk('hoeveel heb ik vandaag gewerkt', d, l).say, /1 uur en 30 minuten/); assert.match(verwerk('ik stop met werken', d, l).say, /1 uur en 30 minuten/); assert.equal(d.uren.length, 1); assert.equal(d.werkt, 0); assert.match(verwerk('hoeveel heb ik deze week gewerkt', d, l).say, /deze week 1 uur/);
  verwerk('werktaak rapport', d, l); assert.match(verwerk('vink rapport af', d, l).say, /afgevinkt/); assert.equal(d.werk[0].klaar, true); }
t('herinner me morgen om 10 uur voor het werk aan de offerte', (r, d) => { assert.equal(d.werk[0].tekst, 'De offerte'); assert.equal(d.werk[0].op, +new Date(2026, 11, 27, 10)); assert.equal(d.werk[0].meld, true); assert.equal(d.herinneringen.length, 0); assert.match(r.ics, /VALARM/); });
t('zet klant bellen op mijn werklijst morgen om half 3', (r, d) => { assert.equal(d.werk[0].tekst, 'Klant bellen'); assert.equal(d.werk[0].op, +new Date(2026, 11, 27, 14, 30)); });
t('zet rapport voor maandag op mijn werklijst zonder melding', (r, d) => { assert.equal(d.werk[0].tekst, 'Rapport'); assert.equal(d.werk[0].meld, false); });
t('werktaak bestelling nakijken om 16 uur', (r, d) => assert.equal(d.werk[0].op, +new Date(2026, 11, 26, 16)));
t('herinner me om 18 uur aan de was', om(/^de was$/, 11, 26, 18, 0));
{ const d = nieuw(); verwerk('werktaak offerte om 16 uur', d, nu); d.werk[0].gemeld = true; assert.match(verwerk('verzet offerte naar morgen om 9 uur', d, nu).say, /morgen om 09:00/); assert.equal(d.werk[0].gemeld, undefined);
  assert.match(verwerk('wat staat er op mijn werklijst', d, new Date(2026, 11, 28)).say, /Te laat: Offerte/); assert.match(verwerk('wat staat er vandaag op mijn werklijst', d, nu).say, /vandaag geen/); }
{ const b = require('./brein.js'); assert.equal(b.spreekbaar('Tandarts, morgen om 15:00. Om 09:05 bus (lijn 3).'), 'Tandarts, morgen om 15 uur. Om 9 uur 5 bus, lijn 3.'); assert.equal(b.zinnen('Hallo. Het is 3.5 graden! Goed?').length, 3); }
{ const d = nieuw(); verwerk('zet kassa tellen op mijn sluitlijst', d, nu); verwerk('zet lichten aan op de openingslijst', d, nu); assert.equal(d.sluiten[0].tekst, 'Kassa tellen'); assert.equal(d.openen[0].tekst, 'Lichten aan'); assert.equal(d.lijst.length, 0);
  assert.match(verwerk('noteer voor morgen: levering controleren', d, nu).say, /overdracht/); assert.equal(d.overdracht[0].tekst, 'Levering controleren'); assert.equal(d.notities.length, 0);
  assert.match(verwerk('klok in', d, nu).say, /Overdracht: Levering controleren.*1 punt op je openingslijst/); assert.match(verwerk('wat is de overdracht', d, nu).say, /geen nieuwe/);
  assert.match(verwerk('vink lichten aan af', d, nu).say, /afgevinkt/); assert.match(verwerk('openingslijst', d, nu).say, /helemaal klaar/); assert.match(verwerk('wat staat er op mijn openingslijst', d, new Date(2026, 11, 27, 9)).say, /Lichten aan/);
  assert.match(verwerk('klok uit', d, nu).say, /1 punt open op je sluitlijst/); assert.match(verwerk('haal kassa tellen van mijn sluitlijst', d, nu).say, /is van/); }
for (const [z, w] of [["zet op mijn werklijst klant bellen", "Klant bellen"], ["zet op mijn werklijst dat ik de klant moet bellen", "De klant bellen"], ["voeg toe aan mijn werklijst klant bellen", "Klant bellen"], ["nieuwe herinnering voor het werk morgen om 9 uur klant bellen", "Klant bellen"], ["zet een herinnering bij mijn werklijst om de etalage te doen", "De etalage doen"], ["zet een herinnering bij mijn werklijst om een klant te bellen", "Een klant bellen"], ["morgen moet ik op het werk de levering controleren", "De levering controleren"], ["op het werk moet ik nog de rekken vullen", "De rekken vullen"], ["ik moet voor het werk nog dozen bestellen", "Dozen bestellen"], ["kan je klant bellen op mijn werklijst zetten", "Klant bellen"], ["wil je mij herinneren aan de offerte voor het werk", "De offerte"], ["vergeet niet voor het werk de sleutel mee te nemen", "De sleutel meenemen"], ["zet klant bellen op de werk lijst", "Klant bellen"], ["noteer voor werk klant bellen", "Klant bellen"], ["nieuwe taak klant bellen", "Klant bellen"], ["werktaak batterij bestellen", "Batterij bestellen"], ["werktaak schrijf mail naar Nike", "Schrijf mail naar Nike"], ["ik moet morgen om 9 uur op het werk zijn", "Op het werk zijn"]]) t(z, (r, d) => assert.equal(d.werk[0]?.tekst, w));
for (const z of ["wat staat er op mijn werklijst", "werklijst", "toon mijn werklijst", "lees mijn werklijst voor", "mijn werklijst voor vandaag", "noteer dat de sleutel op het werk ligt", "hoeveel heb ik deze week gewerkt", "ik begin met werken", "navigeer naar het werk", "zet koffie op mijn lijst", "zet melk en brood op mijn lijst", "zet kassa tellen op mijn sluitlijst", "noteer voor morgen: levering controleren", "herinner me om 18 uur aan de was", "herinner me elke dag om 8 uur aan mijn vitamines", "zet overleg op het werk morgen om 15 uur in mijn agenda", "zet een timer van 10 minuten", "vink rapport af", "ik heb 12 euro uitgegeven op het werk", "is het druk op het werk", "werk ze", "stuur een bericht naar mama: ik ben op het werk"]) t(z, (r, d) => assert.equal(d.werk?.length || 0, 0));
{ const d = nieuw(); assert.match(verwerk('nieuwe werktaak', d, nu).say, /Wat moet je doen/); verwerk('klant bellen morgen om 10 uur', d, nu); assert.equal(d.werk[0].tekst, 'Klant bellen'); assert.equal(d.werk[0].op, +new Date(2026, 11, 27, 10));
  verwerk('zet iets op mijn werklijst', d, nu); assert.match(verwerk('laat maar', d, nu).say, /niets/); assert.equal(d.werk.length, 1);
  verwerk('nieuwe werktaak', d, nu); verwerk('welterusten', d, new Date(+nu + 18e4)); assert.equal(d.werk.length, 1); }
t('welterusten', url(/name=Slaap/)); t('blabla', zegt(/ken ik niet/));
assert.equal(reken('2+3*4'), 14); assert.equal(reken('(2+3)*4'), 20); assert.equal(reken('1.000 plus 1'), 1001);
const uur = (dag, u) => `2026-12-${dag}T${String(u).padStart(2, '0')}:00`;
const REGEN = {current: {time: '2026-12-26T10:15'}, hourly: {time: [...Array(48)].map((_, i) => uur(26 + Math.floor(i / 24), i % 24)), precipitation: [...Array(48)].map((_, i) => i === 9 || i === 15 || i === 16 ? 1 : 0), precipitation_probability: [...Array(48)].map((_, i) => i === 15 || i === 16 ? 80 : 5), wind_speed_10m: Array(48).fill(40), temperature_2m: Array(48).fill(8)}};
global.fetch = async u => ({ok: true, json: async () => /hourly/.test(u) ? REGEN : /geocoding/.test(u) ? {results:[{name:'Gent',timezone:'America/New_York',latitude:51,longitude:3.7}]} : /frankfurter/.test(u) ? {rates:{EUR:.9}} : /sunrise/.test(u) ? {daily:{sunrise:['2026-12-26T08:45'],sunset:['2026-12-26T16:41']}} : /wikipedia/.test(u) ? {query:{pages:{1:{title:'Stromae',extract:'Stromae is een zanger.'}}}} : {current:{temperature_2m:6.4,weather_code:3},daily:{weather_code:[3,61],temperature_2m_max:[8,7],temperature_2m_min:[2,1],precipitation_probability_max:[10,80]}}});
(async () => {
  assert.match((await verwerk('wat voor weer wordt het morgen', nieuw(), nu)).say, /Morgen in Gent: regen/);
  assert.match((await verwerk('wie is Stromae', nieuw(), nu)).say, /zanger/);
  assert.match((await verwerk('hoeveel is 20 dollar in euro', nieuw(), nu)).say, /18 euro/);
  assert.match((await verwerk('hoe laat is het in New York', nieuw(), new Date(Date.UTC(2026, 11, 26, 10)))).say, /05:00/);
  assert.match((await verwerk('wanneer gaat de zon onder', nieuw(), nu)).say, /16:41/);
  assert.match((await verwerk('goedemorgen', nieuw(), nu)).say, /Goedemorgen.*Gent.*geen herinneringen/);
  assert.equal((await verwerk('blijft het droog', nieuw(), nu)).say, 'Vandaag in Gent kans op regen van 15 tot 17 uur. Droog van 17 tot 23 uur.');
  assert.match((await verwerk('blijft het morgen droog', nieuw(), nu)).say, /Morgen in Gent blijft het droog/);
  assert.match((await verwerk('kan ik gaan skaten', nieuw(), nu)).say, /^Ja.*nog nat.*wind, tot 40/);
  console.log(fout ? fout + ' fouten' : 'alles ok'); process.exit(fout ? 1 : 0);
})();

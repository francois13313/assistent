// Het brein: zet een zin om in een antwoord. Geen DOM hier, zodat het los te testen is.
// verwerk(zin, data, nu) geeft {say, url?, label?, ics?, search?, undo?} of een Promise daarvan.
(function (root) {
const DAGEN = ['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'];
const MAANDEN = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const DATUM = `(\\d{1,2})(?:e|ste|de)?\\s+(${MAANDEN.join('|')})`;
const WOORD = {een:1,'één':1,twee:2,drie:3,vier:4,vijf:5,zes:6,zeven:7,acht:8,negen:9,tien:10,elf:11,twaalf:12,vijftien:15,twintig:20,dertig:30,veertig:40,vijftig:50,zestig:60};
const WRE = Object.keys(WOORD).sort((a, b) => b.length - a.length).join('|');
const GETAL = `(?:\\d+(?:[.,]\\d+)?|${WRE})`;
const num = s => WOORD[s.toLowerCase()] ?? parseFloat(s.replace(',', '.'));
const enc = encodeURIComponent;
const net = s => s.replace(/\s+/g, ' ').replace(/^[\s,.:;]+|[\s,.:;!?]+$/g, '').trim();
const groot = s => s.charAt(0).toUpperCase() + s.slice(1);
const klok = d => d.toLocaleTimeString('nl-BE', {hour: '2-digit', minute: '2-digit'});
const datum = d => d.toLocaleDateString('nl-BE', {weekday: 'long', day: 'numeric', month: 'long'});
const getal = n => (Math.round(n * 1e6) / 1e6).toLocaleString('nl-BE', {maximumFractionDigits: 6});
const opsom = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' en ' + a[a.length - 1];
const euro = n => n.toLocaleString('nl-BE', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' euro';
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function wanneer(d, nu) {
  const dag = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((dag(d) - dag(nu)) / 864e5);
  return (n === 0 ? 'vandaag' : n === 1 ? 'morgen' : n === 2 ? 'overmorgen' : datum(d)) + ' om ' + klok(d);
}

// "een half uur", "1 uur en 20 minuten", "90 seconden" -> seconden
function duur(t) {
  t = t.toLowerCase().replace(/anderhalf uur/g, '90 minuten').replace(/anderhalve minuut/g, '90 seconden')
    .replace(/(?:een )?half ?uur|halfuur/g, '30 minuten').replace(/drie kwartier/g, '45 minuten').replace(/(?:een )?kwartier/g, '15 minuten')
    .replace(/(?:een )?halve minuut/g, '30 seconden');
  let s = 0;
  for (const m of t.matchAll(new RegExp(`(${GETAL})\\s*(uur|uren|min(?:uut|uten)?|sec(?:onde|onden)?)(?![a-z])`, 'g')))
    s += num(m[1]) * (m[2][0] === 'u' ? 3600 : m[2][0] === 'm' ? 60 : 1);
  return Math.round(s);
}
function duurTekst(s) {
  const u = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return opsom([u && u + ' uur', m && m + (m === 1 ? ' minuut' : ' minuten'), r && r + (r === 1 ? ' seconde' : ' seconden')].filter(Boolean));
}

// Eerstvolgende keer dat het deze dag en maand is, vandaag inbegrepen
function volgende(dag, maand, nu) {
  const d = new Date(nu.getFullYear(), maand, dag);
  if (d < new Date(nu.getFullYear(), nu.getMonth(), nu.getDate())) d.setFullYear(d.getFullYear() + 1);
  return d;
}
const dagenTot = (d, nu) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(nu.getFullYear(), nu.getMonth(), nu.getDate())) / 864e5);
const over = n => n === 0 ? 'vandaag' : n === 1 ? 'morgen' : `over ${n} dagen`;

// Haalt dag en uur uit een zin: {when, rest, tijd}
function moment(zin, nu, letterlijk) {
  let t = ' ' + zin + ' ', d = new Date(nu), dag = false, uur = null, min = 0, deel = '', exact = false, m;
  const pak = re => { const r = t.match(re); if (r) t = t.replace(r[0], ' '); return r; };
  const over = t.match(/\sover\s+((?:(?!\s(?:aan|dat|om|te)\s).)*?(?:uur|uren|halfuur|kwartier|minuut|minuten|seconden?))(?=\s)/i);
  if (over && duur(over[1])) return {when: new Date(+nu + duur(over[1]) * 1000), rest: net(t.replace(over[0], ' ')), tijd: true};
  if (m = pak(/\s(?:'s|’s|s)\s?(morgens|ochtends|middags|avonds|nachts)(?=\s)/i)) deel = m[1].toLowerCase();
  if (m = pak(/\s(morgen|vandaag|overmorgen)?(ochtend|voormiddag|namiddag|middag|avond)(?=\s)/i)) {
    deel = m[2].toLowerCase(); if (m[1]) { t += m[1] + ' '; }
  } else if (m = pak(/\svan(ochtend|middag|avond|nacht)(?=\s)/i)) { deel = m[1].toLowerCase(); dag = true; }
  if (m = pak(/\s(?:op\s+)?(overmorgen|morgen|vandaag)(?=\s)/i)) {
    dag = true; d.setDate(d.getDate() + ({morgen: 1, overmorgen: 2}[m[1].toLowerCase()] || 0));
  } else if (m = pak(new RegExp(`\\s(?:op\\s+)?${DATUM}(?=\\s)`, 'i'))) {
    dag = true; d = volgende(+m[1], MAANDEN.indexOf(m[2].toLowerCase()), nu); d.setHours(nu.getHours(), nu.getMinutes());
  } else if (m = pak(new RegExp(`\\s(?:op\\s+|volgende\\s+)?(${DAGEN.join('|')})(?=\\s)`, 'i'))) {
    dag = true; d.setDate(d.getDate() + ((DAGEN.indexOf(m[1].toLowerCase()) - d.getDay() + 7) % 7 || 7));
  }
  if (m = pak(new RegExp(`\\s(?:om\\s+)?half\\s+(${GETAL})(?:\\s*uur)?(?=\\s)`, 'i'))) { uur = num(m[1]) - 1; min = 30; if (uur === 0) uur = 12; }
  else if (m = pak(new RegExp(`\\s(?:om\\s+)?(kwart|${GETAL})\\s+(voor|na|over)\\s+(${GETAL})(?:\\s*uur)?(?=\\s)`, 'i'))) {
    const x = m[1].toLowerCase() === 'kwart' ? 15 : num(m[1]); uur = num(m[3]); min = x;
    if (m[2].toLowerCase() === 'voor') { uur = uur - 1 || 12; min = 60 - x; }
  } else if (m = pak(/\s(?:om\s+)?(\d{1,2})[:.](\d{2})(?:\s*uur)?(?=\s)/i)) { uur = +m[1]; min = +m[2]; exact = m[1].length === 2; }
  else if (m = pak(/\s(?:om\s+)?(\d{1,2})\s*(?:u|uur|h)\s*(\d{2})?(?=\s)/i)) { uur = +m[1]; min = +(m[2] || 0); }
  else if (m = pak(new RegExp(`\\s(?:om\\s+)(${GETAL})(?:\\s*uur)?(?=\\s)`, 'i'))) uur = num(m[1]);
  const tijd = uur !== null && uur < 24 && min < 60 && Number.isInteger(uur);
  if (!tijd && !dag && !deel) return {when: null, rest: net(t), tijd: false};
  if (tijd) {
    if (/middag|avond/.test(deel) && uur < 12) uur += 12;
    else if (!deel && !exact && uur >= 1 && uur < 7) uur += 12;           // "om 3 uur" is bijna altijd 's middags
  } else { uur = /avond/.test(deel) ? 19 : /middag/.test(deel) ? 14 : 9; min = 0; }
  d.setHours(uur, min, 0, 0);
  if (!dag && d <= nu) {
    if (!letterlijk && !deel && !exact && uur < 12 && +d + 432e5 > +nu) d.setHours(uur + 12); else d.setDate(d.getDate() + 1);
  }
  return {when: d, rest: net(t), tijd};
}

// Kleine rekenmachine: + - * / ( ) en ^, zonder eval
function reken(zin) {
  let s = ' ' + zin.toLowerCase() + ' ';
  s = s.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(\d)/g, '$1.$2');
  s = s.replace(new RegExp(`(^|\\s)(${WRE})(?=\\s)`, 'g'), (a, b, w) => b + WOORD[w]);
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:procent|%)\s*van/g, '$1/100*').replace(/gedeeld door/g, '/').replace(/vermenigvuldigd met|keer|maal|(?<=\d\s*)x(?=\s*\d)|×/g, '*')
    .replace(/plus/g, '+').replace(/min(?![a-z])/g, '-').replace(/÷|:/g, '/').replace(/tot de macht/g, '^').replace(/(?:de )?wortel van\s*(\d+(?:\.\d+)?)/g, '($1^0.5)').replace(/kwadraat/g, '^2').replace(/−/g, '-');
  s = s.replace(/\s/g, '');
  if (!/^[\d.+\-*/^()]+$/.test(s) || !/\d[^\d.]+.*\d|\^/.test(s)) return null;
  let i = 0;
  const atoom = () => {
    if (s[i] === '-') { i++; return -macht(); }
    if (s[i] === '(') { i++; const v = som(); if (s[i++] !== ')') throw 0; return v; }
    const m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return +m[0];
  };
  const macht = () => { const a = atoom(); if (s[i] === '^') { i++; return Math.pow(a, macht()); } return a; };
  const maal = () => { let a = macht(); while (s[i] === '*' || s[i] === '/') a = s[i++] === '*' ? a * macht() : a / macht(); return a; };
  const som = () => { let a = maal(); while (s[i] === '+' || s[i] === '-') a = s[i++] === '+' ? a + maal() : a - maal(); return a; };
  try { const v = som(); return i === s.length ? v : null; } catch { return null; }
}

const APPS = {
  whatsapp: 'whatsapp://', instagram: 'instagram://', facebook: 'fb://', messenger: 'fb-messenger://', youtube: 'youtube://', spotify: 'spotify://', netflix: 'nflx://',
  tiktok: 'tiktok://', telegram: 'tg://', gmail: 'googlegmail://', 'google maps': 'comgooglemaps://', waze: 'waze://', mail: 'message://', agenda: 'calshow://', kalender: 'calshow://',
  herinneringen: 'x-apple-reminderkit://', notities: 'mobilenotes://', muziek: 'music://', "foto's": 'photos-redirect://', fotos: 'photos-redirect://', kaarten: 'maps://',
  berichten: 'sms://', telefoon: 'tel://', opdrachten: 'shortcuts://', bestanden: 'shareddocuments://', podcasts: 'podcasts://', 'app store': 'itms-apps://',
  snapchat: 'snapchat://', x: 'twitter://', twitter: 'twitter://', signal: 'sgnl://', discord: 'discord://', pinterest: 'pinterest://', linkedin: 'linkedin://', reddit: 'reddit://', twitch: 'twitch://', shazam: 'shazam://', chrome: 'googlechromes://', outlook: 'ms-outlook://', teams: 'msteams://', zoom: 'zoomus://', uber: 'uber://', 'prime video': 'aiv://', gezondheid: 'x-apple-health://', wallet: 'shoebox://', boeken: 'ibooks://', facetime: 'facetime://', dictafoon: 'voicememos://', 'google drive': 'googledrive://', chatgpt: 'chatgpt://', instellingen: 'app-settings:',
  google: 'https://www.google.com', vinted: 'https://www.vinted.be', nieuws: 'https://www.vrt.be/vrtnws/nl/', wikipedia: 'https://nl.wikipedia.org', claude: 'https://claude.ai'
};
const MOPPEN = ['Het is groen en het rolt van een berg. Een skiwi.', 'Waarom nam de klok ontslag? Er zat geen toekomst in, alleen maar tijd.', 'Wat zegt een nul tegen een acht? Mooie riem.'];
const WEER = c => c === 0 ? 'helder' : c < 3 ? 'licht bewolkt' : c === 3 ? 'bewolkt' : c < 50 ? 'mistig' : c < 60 ? 'motregen' : c < 70 ? 'regen' : c < 80 ? 'sneeuw' : c < 83 ? 'regenbuien' : c < 90 ? 'sneeuwbuien' : 'onweer';

const opdracht = (naam, tekst) => `shortcuts://run-shortcut?name=${enc(naam)}` + (tekst == null ? '' : `&input=text&text=${enc(tekst)}`);
const zoek = q => 'https://www.google.com/search?q=' + enc(q);

function ics(titel, d) {
  const p = n => String(n).padStart(2, '0');
  const f = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
  const esc = titel.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mijn assistent//NL','BEGIN:VEVENT','UID:' + id() + '@assistent','DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART:' + f(d), 'DTEND:' + f(new Date(+d + 36e5)), 'SUMMARY:' + esc, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + esc, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

async function haal(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(url, {signal: c.signal}); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
async function weer(stad, morgen) {
  if (!stad) return {say: 'Voor welke stad? Zeg bijvoorbeeld "weer in Gent", of vul je stad in bij Instellingen.'};
  try {
    const g = (await haal(`https://geocoding-api.open-meteo.com/v1/search?name=${enc(stad)}&count=1&language=nl`)).results?.[0];
    if (!g) return {say: `Ik vind geen plaats met de naam ${stad}.`};
    const w = await haal(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`);
    const i = morgen ? 1 : 0, y = w.daily, r = Math.round;
    const dag = `tussen ${r(y.temperature_2m_min[i])} en ${r(y.temperature_2m_max[i])} graden, ${y.precipitation_probability_max[i] ?? 0} procent kans op neerslag`;
    return {say: morgen ? `Morgen in ${g.name}: ${WEER(y.weather_code[1])}, ${dag}.` : `In ${g.name} is het nu ${r(w.current.temperature_2m)} graden en ${WEER(w.current.weather_code)}. Vandaag ${dag}.`};
  } catch { return {say: 'Ik kan het weer nu niet ophalen.', url: zoek('weer ' + stad), label: 'Zoek het weer op'}; }
}
async function plek(stad) { return (await haal(`https://geocoding-api.open-meteo.com/v1/search?name=${enc(stad)}&count=1&language=nl`)).results?.[0]; }
async function wereldtijd(stad, nu) {
  try { const g = await plek(stad); return {say: g ? `In ${g.name} is het ${nu.toLocaleTimeString('nl-BE', {hour: '2-digit', minute: '2-digit', timeZone: g.timezone})}.` : `Ik vind geen plaats met de naam ${stad}.`}; }
  catch { return {say: 'Ik kan dat nu niet opzoeken.', url: zoek('tijd in ' + stad), label: 'Zoek op het web'}; }
}
async function zon(stad) {
  if (!stad) return {say: 'Vul eerst je stad in bij Instellingen.'};
  try {
    const g = await plek(stad); if (!g) return {say: `Ik vind geen plaats met de naam ${stad}.`};
    const y = (await haal(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&daily=sunrise,sunset&timezone=auto&forecast_days=1`)).daily;
    return {say: `In ${g.name} komt de zon vandaag op om ${y.sunrise[0].slice(11, 16)} en gaat ze onder om ${y.sunset[0].slice(11, 16)}.`};
  } catch { return {say: 'Ik kan dat nu niet opzoeken.', url: zoek('zonsondergang ' + stad), label: 'Zoek op het web'}; }
}
const MUNT = {euro: 'EUR', dollar: 'USD', pond: 'GBP', frank: 'CHF', yen: 'JPY', kroon: 'SEK', zloty: 'PLN', lira: 'TRY'};
async function wissel(n, a, b) {
  try { const v = (await haal(`https://api.frankfurter.dev/v1/latest?base=${MUNT[a]}&symbols=${MUNT[b]}`)).rates[MUNT[b]]; return {say: `${getal(n)} ${a} is ongeveer ${(n * v).toLocaleString('nl-BE', {maximumFractionDigits: 2})} ${b}.`}; }
  catch { return {say: 'Ik kan de wisselkoers nu niet ophalen.', url: zoek(`${n} ${a} in ${b}`), label: 'Zoek op het web'}; }
}
async function overzicht(data, nu) {
  const vandaag = x => new Date(x).toDateString() === nu.toDateString();
  const z = [`${nu.getHours() < 12 ? 'Goedemorgen' : nu.getHours() < 18 ? 'Goedemiddag' : 'Goedenavond'}${data.ik ? ' ' + data.ik : ''}. Het is ${datum(nu)}, ${klok(nu)}.`];
  if (data.stad) { const w = await weer(data.stad); if (!w.url) z.push(w.say); }
  const h = data.herinneringen.filter(h => h.op && vandaag(h.op)).sort((a, b) => a.op - b.op);
  z.push(h.length ? 'Vandaag: ' + opsom(h.map(h => `${h.tekst} om ${klok(new Date(h.op))}`)) + '.' : 'Je hebt vandaag geen herinneringen meer.');
  const j = data.verjaardagen.filter(v => dagenTot(volgende(v.dag, v.maand, nu), nu) === 0); if (j.length) z.push(`${opsom(j.map(v => v.naam))} ${j.length > 1 ? 'zijn' : 'is'} jarig!`);
  const b = data.lijst.filter(i => !i.klaar).length; if (b) z.push(`Er ${b === 1 ? 'staat 1 ding' : `staan ${b} dingen`} op je boodschappenlijst.`);
  const t = (data.werk || []).filter(i => !i.klaar).length; if (t) z.push(`Voor je werk ${t === 1 ? 'staat er 1 taak' : `staan er ${t} taken`} open.`);
  return {say: z.join(' ')};
}
// Eenheden: [groep, factor]
const EH = {kilometer: ['l', 1000], km: ['l', 1000], meter: ['l', 1], centimeter: ['l', .01], cm: ['l', .01], millimeter: ['l', .001], mm: ['l', .001], mijl: ['l', 1609.344], voet: ['l', .3048], inch: ['l', .0254], duim: ['l', .0254],
  kilo: ['g', 1000], kilogram: ['g', 1000], kg: ['g', 1000], gram: ['g', 1], ons: ['g', 100], pond: ['g', 500], ounce: ['g', 28.349523], lbs: ['g', 453.59237],
  liter: ['v', 1], deciliter: ['v', .1], dl: ['v', .1], centiliter: ['v', .01], cl: ['v', .01], milliliter: ['v', .001], ml: ['v', .001], gallon: ['v', 3.785411784], eetlepel: ['v', .015], theelepel: ['v', .005],
  minuten: ['t', 60], uur: ['t', 3600], dagen: ['t', 86400], weken: ['t', 604800], seconden: ['t', 1]};
const eh = w => EH[w] ? w : EH[w.replace(/s$/, '')] ? w.replace(/s$/, '') : null;
function reknOm(n, a, b) {
  a = a.replace(/^graden\s+/, ''); b = b.replace(/^graden\s+/, '');
  if (/^(celsius|graden)$/.test(a) && b === 'fahrenheit') return `${getal(n)} graden Celsius is ${getal(Math.round((n * 1.8 + 32) * 10) / 10)} graden Fahrenheit.`;
  if (a === 'fahrenheit' && /^(celsius|graden)$/.test(b)) return `${getal(n)} graden Fahrenheit is ${getal(Math.round((n - 32) / .18) / 10)} graden Celsius.`;
  const x = eh(a), y = eh(b); if (!x || !y || EH[x][0] !== EH[y][0]) return null;
  return `${getal(n)} ${a} is ${getal(+(n * EH[x][1] / EH[y][1]).toPrecision(6))} ${b}.`;
}
const FEEST = {kerst: [25, 11], kerstmis: [25, 11], nieuwjaar: [1, 0], oudjaar: [31, 11], valentijn: [14, 1], sinterklaas: [6, 11], halloween: [31, 9], koningsdag: [27, 3], 'de nationale feestdag': [21, 6]};
const TAAL = {frans: 'fr', engels: 'en', duits: 'de', spaans: 'es', italiaans: 'it', portugees: 'pt', turks: 'tr', arabisch: 'ar', pools: 'pl', nederlands: 'nl', grieks: 'el', japans: 'ja', chinees: 'zh-CN', roemeens: 'ro', oekraïens: 'uk'};
const inNota = (q, data) => { const w = q.toLowerCase().split(/[^\p{L}\d]+/u).filter(x => x.length > 2 && !/^(mijn|een|het|van|voor|over)$/.test(x)); return w.length ? data.notities.filter(n => w.every(x => n.tekst.toLowerCase().replace(/[-\s]/g, '').includes(x) || n.tekst.toLowerCase().includes(x))) : []; };

// Schakelaars die iOS alleen via Opdrachten toelaat: "zet wifi uit" start de opdracht "Wifi uit".
const SCHAKEL = {wifi: 'Wifi', 'wi-fi': 'Wifi', bluetooth: 'Bluetooth', 'niet storen': 'Niet storen', vliegtuigmodus: 'Vliegtuigmodus', vliegtuigstand: 'Vliegtuigmodus', energiebesparing: 'Energiebesparing', spaarstand: 'Energiebesparing', energiebesparingsmodus: 'Energiebesparing',
  'mobiele data': 'Mobiele data', hotspot: 'Hotspot', 'donkere modus': 'Donkere modus', 'stille modus': 'Stille modus', slaapfocus: 'Slaapfocus', werkfocus: 'Werkfocus', rotatievergrendeling: 'Rotatievergrendeling', lampen: 'Lampen', licht: 'Lampen', lichten: 'Lampen'};
const start = (naam, data) => data.native ? `shortcuts://x-callback-url/run-shortcut?name=${enc(naam)}&x-success=${enc('maatje://')}&x-cancel=${enc('maatje://')}&x-error=${enc('maatje://')}` : opdracht(naam);
function bediening(z, l, data) {
  let m;
  const aan = /\b(aan|in)$|^activeer|^schakel .* in\b/.test(l), uit = /\b(uit|af)$|^deactiveer/.test(l);
  if (aan || uit) {
    const w = net(l.replace(/^(?:zet|doe|schakel|maak|activeer|deactiveer)\s+/, '').replace(/^(?:de|het|mijn)\s+/, '').replace(/\s+(?:aan|uit|in|af)$/, ''));
    if (data.native && /^(zaklamp|zaklantaarn|lampje)$/.test(w)) return {say: `Zaklamp ${uit ? 'uit' : 'aan'}.`, apparaat: {wat: 'zaklamp', getal: uit ? 0 : 1}};
    if (SCHAKEL[w]) { const n = `${SCHAKEL[w]} ${uit ? 'uit' : 'aan'}`; return {say: `Ik start "${n}".`, url: start(n, data), label: n}; }
  }
  if (!data.native) return null;
  if ((m = l.match(/\b(volume|geluid|helderheid|scherm)\b/)) && !/^open/.test(l)) {
    const wat = /volume|geluid/.test(m[1]) ? 'volume' : 'helderheid', n = l.match(/(\d{1,3})\s*(?:procent|%)?$/);
    const g = n ? Math.min(100, +n[1]) : /maxim|voluit/.test(l) ? 100 : /minim/.test(l) || (wat === 'volume' && /\b(uit|af)$/.test(l)) ? 0 : /\bhalf|helft/.test(l) ? 50 : null;
    if (g !== null) return {say: `${groot(wat)} op ${g} procent.`, apparaat: {wat, getal: g / 100}};
    if (/hoger|harder|luider|omhoog|feller|meer/.test(l)) return {say: `${groot(wat)} omhoog.`, apparaat: {wat, stap: .15}};
    if (/lager|zachter|stiller|omlaag|donkerder|minder/.test(l)) return {say: `${groot(wat)} omlaag.`, apparaat: {wat, stap: -.15}};
  }
  if (/^(?:harder|luider)$/.test(l)) return {say: 'Volume omhoog.', apparaat: {wat: 'volume', stap: .15}};
  if (/^(?:zachter|stiller)$/.test(l)) return {say: 'Volume omlaag.', apparaat: {wat: 'volume', stap: -.15}};
  if (/^(?:pauze|pauzeer|stop)(?: (?:de |het )?(?:muziek|liedje|nummer))?$/.test(l)) return {say: 'Muziek gepauzeerd.', apparaat: {wat: 'pauze'}};
  if (/^(?:speel|ga) (?:maar )?(?:verder|door)$|^hervat(?: de muziek)?$|^(?:speel|start) (?:de )?muziek(?: af)?$/.test(l)) return {say: 'Muziek speelt.', apparaat: {wat: 'speel'}};
  if (/(?:volgende?|sla .* over).*(?:nummer|liedje)?$/.test(l) && /nummer|liedje|^volgende?$/.test(l)) return {say: 'Volgend nummer.', apparaat: {wat: 'volgende'}};
  if (/vorige? (?:nummer|liedje)/.test(l)) return {say: 'Vorig nummer.', apparaat: {wat: 'vorige'}};
  if (/(?:welk|wat voor) (?:nummer|liedje) (?:is|speelt)/.test(l)) return {say: 'Ik kijk.', apparaat: {wat: 'nummer'}};
  if (/batterij|accu\b/.test(l)) return {say: 'Ik kijk.', apparaat: {wat: 'batterij'}};
  if (/opslag|geheugen vrij|vrije ruimte/.test(l)) return {say: 'Ik kijk.', apparaat: {wat: 'opslag'}};
  if (/klembord/.test(l)) return {say: 'Ik kijk.', apparaat: {wat: 'klembord'}};
  if (m = z.match(/^(?:kopieer|typ|tik)\s+(.+)$/i)) return {say: 'Gekopieerd. Houd je vinger in een tekstveld en kies Plak.', apparaat: {wat: 'kopieer', tekst: groot(m[1])}};
  return null;
}

// Werk: een takenlijst en in- en uitklokken
function gewerkt(data, van, nu) {
  const blok = [...data.uren, ...(data.werkt ? [{van: data.werkt, tot: +nu}] : [])];
  return Math.round(blok.reduce((s, u) => s + Math.max(0, u.tot - Math.max(u.van, van)), 0) / 60000) * 60;
}
// Checklists beginnen elke dag opnieuw: een punt is klaar als het vandaag is afgevinkt.
const zelfdeDag = (ms, nu) => !!ms && new Date(ms).toDateString() === nu.toDateString();
const open = (lijst, nu) => lijst.filter(i => !zelfdeDag(i.op, nu));
const CHECK = {openen: 'openingslijst', sluiten: 'sluitlijst'};
function winkel(z, l, data, nu) {
  data.openen ??= []; data.sluiten ??= []; data.overdracht ??= [];
  let m;
  const welke = t => /openingslijst|openlijst|(?:lijst|checklist) (?:voor|van|om) (?:het |te )?open|om te openen/i.test(t) ? 'openen' : /sluit(?:ings)?lijst|(?:lijst|checklist) (?:voor|van|om) (?:het |te )?sluit|om te sluiten|om af te sluiten/i.test(t) ? 'sluiten' : null;
  const k = welke(l);
  if (k) {
    if (m = z.match(/^(?:zet|voeg|schrijf)\s+(.+?)\s+(?:toe\s+)?(?:op|aan|bij)\s+(?:mijn |de )?\S*lijst.*$/i)) { data[k].push({id: id(), tekst: groot(m[1])}); return {say: `${groot(m[1])} staat op je ${CHECK[k]}.`}; }
    if (m = z.match(/^(?:haal|schrap|verwijder)\s+(.+?)\s+(?:van|uit)\s+(?:mijn |de )?\S*lijst.*$/i)) { const n = data[k].length; data[k] = data[k].filter(i => i.tekst.toLowerCase() !== m[1].toLowerCase()); return {say: n > data[k].length ? `${groot(m[1])} is van je ${CHECK[k]}.` : `${groot(m[1])} staat niet op je ${CHECK[k]}.`}; }
    const o = open(data[k], nu);
    return {say: !data[k].length ? `Je ${CHECK[k]} is leeg. Zeg bijvoorbeeld "zet kassa tellen op mijn ${CHECK[k]}".` : o.length ? `Nog te doen op je ${CHECK[k]}: ${opsom(o.map(i => i.tekst))}.` : `Je ${CHECK[k]} is helemaal klaar.`};
  }
  if ((m = z.match(/^(?:noteer|schrijf op|schrijf|onthoud) voor (?:morgen|overmorgen|de volgende (?:shift|keer|dag)|de overdracht|mijn collega'?s?|(?:de )?collega'?s?)\s*(?::|,|dat)?\s+(.+)$/i)) || (m = z.match(/^(?:nieuwe )?overdracht[\s:]+(?!lezen|tonen)(.+)$/i))) {
    data.overdracht.unshift({id: id(), tekst: groot(m[1]), op: +nu}); return {say: `Staat in de overdracht. Je hoort het als je weer inklokt.`};
  }
  if (/overdracht/.test(l)) { const o = data.overdracht.filter(i => !i.gelezen); return {say: o.length ? `Overdracht: ${o.map(i => i.tekst).join('. ')}.` : 'Er is geen nieuwe overdracht.'}; }
  return null;
}
// Werktaken herkennen in gewone spreektaal: "zet op mijn werklijst dat ik morgen de klant moet bellen".
const WL = String.raw`(?:(?:mijn|m'n|de|het|onze|een)\s+)?(?:werks?[\s-]?lijst(?:je)?|werk[\s-]?taken|taken[\s-]?lijst(?:\s+(?:van|voor)\s+(?:het\s+|mijn\s+)?werk)?|lijst(?:je)?\s+(?:van|voor|op)\s+(?:het\s+|mijn\s+)?werk)`;
const W1 = String.raw`(?:(?:mijn|m'n|het|de)\s+)?werk`, ZETTEN = String.raw`(?:\s+(?:toe|(?:te\s+)?zetten|toe\s?te\s?voegen|toevoegen|plaatsen|schrijven|noteren))?(?=[\s,:]|$)`;
const LIJSTM = new RegExp(String.raw`(?:^|\s)(?:(?:voor|op|in|aan|bij|naar)\s+)?${WL}${ZETTEN}[,:]?`, 'i'), WERKM = new RegExp(String.raw`(?:^|\s)(?:voor|op|bij|aan)\s+${W1}${ZETTEN}[,:]?`, 'i');
const TAAK = /^(?:(?:maak|zet|noteer|voeg|schrijf)\s+)?(?:een\s+|mijn\s+)?(?:nieuwe?\s+)?(?:werk[\s-]?(?:taak|herinnering)|taak(?:\s+(?:voor|op|bij)\s+(?:het\s+|mijn\s+)?werk)?)(?:\s+toe)?(?=[\s:,]|$)[\s:,]*/i;
const GEENTAAK = /^(?:wat|welke|hoe|hoeveel|wanneer|waar|wie|toon|lees|geef|laat|heb|staat|staan|is|zijn|moet ik|moeten we|haal|verwijder|wis|schrap|vink|streep|(?:ik ben )?klaar|verzet|verplaats|verschuif|open|navigeer|route|bel|stuur|zoek|speel|start|stop|ik ben|ik werk)(?=\s|$)/i;
// Haalt de aanloop weg, zodat alleen de taak overblijft.
function kern(t) {
  let dat = false, om = false, oud;
  t = net(t.replace(/^[\s,:;-]+/, ''));
  do {
    oud = t;
    t = net(t.replace(/^(?:zet|voeg|plaats|maak|noteer|onthoud|schrijf(?: op)?)(?=\s|$)(?=\s*(?:$|er\b|dat\b|om\b|een\b|nieuwe?\b|nog\b|ook\b|even\b|toe\b|:))/i, '').replace(/^(?:herinner|help)\s+(?:me|mij)(?=\s|$)|^(?:me|mij)\s+(?:er\s?aan\s+)?herinneren(?=\s|$)|^(?:vergeet|vergeten)(?:\s+niet)?(?=\s|$)|^niet\s+vergeten(?=\s|$)|^denk(?=\s+(?:er\s?)?aan)/i, x => { if (/verge/i.test(x)) om = true; return ''; })
      .replace(/^(?:een\s+)?(?:nieuwe?\s+)?(?:herinnering|reminder|werktaak|taak)(?=\s|$)/i, '').replace(/^(?:ik\s+moet|we\s+moeten|moet\s+ik|moeten\s+we|ik\s+wil)(?=\s)/i, '')
      .replace(/^dat(?:\s+(?:ik|we|wij))?(?=\s)/i, x => { dat = true; return ''; }).replace(/^om(?=\s)/i, () => { om = true; return ''; }).replace(/^(?:er\s?aan|aan|te denken|te|toe|nog|ook|even|eens|voor|:|,)(?=\s|$)/i, ''));
  } while (t !== oud);
  if (dat) t = t.replace(/\s(?:moet|moeten|wil)(?=\s\S+(?:\s\S+)?$)/i, '').replace(/\s(?:moet|moeten)$/i, '').replace(/^(.+)\s(\S+)\s(is|zijn)$/i, '$1 $3 $2');
  if (om || dat) t = t.replace(/\s(mee|op|af|aan|uit|in|na|door|weg|terug|klaar)\s+te\s+(\S+)$/i, ' $1$2').replace(/(^|\s)te\s+(\S+)$/i, '$1$2');
  return net(t.replace(/^[\s,:;-]+|[\s,:;.!-]+$/g, '').replace(/\s+(?:voor|tegen|om|op|zetten|toevoegen)$/i, ''));
}
function nieuweTaak(ruw, data, nu, alles) {
  const stil = /\s+zonder (?:een )?melding\b/i, kaal = net(ruw.replace(stil, '').replace(/\s+met (?:een )?melding\b/i, ''));
  const vast = alles || TAAK.test(kaal);
  if (!vast && GEENTAAK.test(kaal) || /\b(?:elke|iedere|dagelijks)\b/i.test(kaal) && !vast) return null;
  // "om een klant te bellen" is geen uur, en "voor maandag" is gewoon maandag
  const zin = kaal.replace(TAAK, '').replace(/\bom een (?!uur\b)(?=\S)/i, 'om eén ').replace(new RegExp(`(^|\\s)(?:voor|tegen)\\s+(?=(?:morgen|overmorgen|vandaag|${DAGEN.join('|')})(?:\\s|$))`, 'i'), '$1');
  const x = moment(zin, nu), t = net((x.when ? x.rest : zin).replace('eén ', 'een '));
  const lijst = LIJSTM.test(t), werk = !lijst && WERKM.test(t);
  if (!vast) {
    if (/openingslijst|sluit\w*lijst|overdracht/i.test(t)) return null;
    const begin = new RegExp(String.raw`^(?:voor|op|bij)\s+${W1}[\s,:]+(?!(?:is|was|ben|heb|had|gaat|ging)\b)\S`, 'i').test(t);
    const zet = new RegExp(String.raw`^(?:zet|voeg|plaats|schrijf)\s.*\s(?:op|aan|bij)\s+${W1}(?:\s+toe)?$|^(?:zet|voeg|plaats|schrijf(?:\s+op)?|noteer|onthoud)\s+(?:toe\s+)?(?:voor|op|bij|aan)\s+${W1}(?=[\s,:]|$)`, 'i').test(t);
    const zeg = /^(?:herinner (?:me|mij)|help (?:me|mij)|(?:me|mij) (?:er ?aan )?herinneren|vergeet|niet vergeten|denk (?:er ?)?aan|ik moet|we moeten|moet ik|moeten we|(?:maak |zet |voeg )?(?:een )?(?:nieuwe )?(?:herinnering|reminder))(?=\s|$)/i.test(t);
    const los = /^werk[\s:,]+(?!(?:ze|je|jij|jullie|mee|aan|is|was|af|uit|door|samen|in|op)\b)\S/i.test(t) && t;
    if (!lijst && (/\b(?:agenda|timer|wekker|boodschap\w*)\b|\bmijn lijst(?:je)?\b/i.test(t) || !(werk && (begin || zet || zeg)) && !los)) return null;
  }
  const v = q => net(net(q).replace(/^(?:zet|voeg|plaats|noteer|onthoud|schrijf(?:\s+op)?)(?=\s|$)/i, '').replace(/\stoe$/i, ''));
  let taak = kern(lijst ? v(t.replace(LIJSTM, ' ')) : werk ? (vast ? net : v)(t.replace(WERKM, ' ')) : t.replace(/^werk[\s:,]+/i, ''));
  if (/^(?:zijn|komen|blijven)$/i.test(taak)) taak = 'op het werk ' + taak;
  if (!vast && lijst && !/^(?:zet|voeg|plaats|maak|noteer|onthoud|schrijf|herinner|nieuwe?|een)\b/i.test(t) && (!taak || /^(?:voor)?lezen$|^(?:tonen|bekijken|openen|wissen|leeg\w*)$/i.test(taak))) return null;
  if (!taak || /^(?:iets|wat|een taak|dit|dat)$/i.test(taak)) { data.wachtOp = +nu; return {say: 'Wat moet je doen voor je werk?', luister: true}; }
  if (/^maak .*\bleeg$/i.test(t)) return null;
  data.wachtOp = 0;
  const meld = !!x.when && !stil.test(ruw); data.werk.push({id: id(), tekst: groot(taak), klaar: false, ...(x.when ? {op: +x.when, meld} : {})});
  if (!x.when) return {say: `${groot(taak)} staat bij je werk.`};
  const kort = `${groot(taak)} staat bij je werk, ${wanneer(x.when, nu)}.`;
  if (!meld) return {say: kort};
  if (data.native) return {say: kort + (data.werkMeld === false ? ' Je werkmeldingen staan uit.' : ' Je krijgt een melding.')};
  return {say: kort + ' Tik op de knop voor een melding via je agenda.', ics: ics('Werk: ' + groot(taak), x.when), label: 'Melding via agenda'};
}
function werk(z, l, data, nu) {
  const w = winkel(z, l, data, nu); if (w) return w;
  data.werk ??= []; data.uren ??= []; data.werkt ??= 0;
  let m;
  if (/^(?:ik begin (?:nu )?(?:met werken|te werken|aan mijn werk)|ik start met werken|start (?:mijn )?werk(?:dag)?|(?:ik )?klok (?:me )?in|inklokken)$/.test(l)) {
    if (data.werkt) return {say: `Je bent al ingeklokt sinds ${klok(new Date(data.werkt))}.`};
    data.werkt = +nu;
    const v = data.overdracht.filter(i => !i.gelezen), o = open(data.openen, nu).length; v.forEach(i => { i.gelezen = +nu; });
    return {say: `Ingeklokt om ${klok(nu)}.` + (v.length ? ` Overdracht: ${v.map(i => i.tekst).join('. ')}.` : '') + (o ? ` Nog ${o} ${o === 1 ? 'punt' : 'punten'} op je openingslijst.` : '') + ' Werk ze!'};
  }
  if (/^(?:ik (?:stop|ben klaar) met (?:werken|mijn werk)|stop (?:mijn )?werk(?:dag)?|(?:ik )?klok (?:me )?uit|uitklokken)$/.test(l)) {
    if (!data.werkt) return {say: 'Je bent niet ingeklokt.'};
    const s = Math.round((nu - data.werkt) / 60000) * 60; data.uren.unshift({id: id(), van: data.werkt, tot: +nu}); data.werkt = 0;
    return {say: `Uitgeklokt om ${klok(nu)}. Je werkte ${duurTekst(s) || 'minder dan een minuut'}.` + ((o => o ? ` Let op: nog ${o} ${o === 1 ? 'punt' : 'punten'} open op je sluitlijst.` : '')(open(data.sluiten, nu).length))};
  }
  if (/gewerkt|werkuren/.test(l)) {
    const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate()); let p = 'vandaag';
    if (/week/.test(l)) { p = 'deze week'; d.setDate(d.getDate() - (d.getDay() + 6) % 7); } else if (/maand/.test(l)) { p = 'deze maand'; d.setDate(1); }
    const s = gewerkt(data, +d, nu); return {say: s ? `Je werkte ${p} ${duurTekst(s)}.` : `Je hebt ${p} nog geen werkuren.`};
  }
  const t0 = nieuweTaak(z, data, nu); if (t0) return t0;
  const x = moment(z, nu), rest = x.rest;
  if (x.when && (m = rest.match(/^(?:verzet|verplaats|verschuif)\s+(?:mijn |de |het )?(.+?)(?:\s+(?:naar|tot))?$/i))) {
    const t = data.werk.find(t => !t.klaar && t.tekst.toLowerCase().includes(m[1].toLowerCase()));
    if (!t) return {say: `Ik vind ${m[1]} niet bij je werk.`};
    t.op = +x.when; t.meld ??= true; delete t.gemeld; return {say: `${t.tekst} is verzet naar ${wanneer(x.when, nu)}.`};
  }
  if ((m = z.match(/^(?:vink|streep)\s+(.+?)\s+af$/i)) || (m = z.match(/^(?:ik ben )?klaar met\s+(.+)$/i))) {
    const t = [...data.werk, ...data.lijst].find(t => !t.klaar && t.tekst.toLowerCase() === m[1].toLowerCase()) || data.werk.find(t => !t.klaar && t.tekst.toLowerCase().includes(m[1].toLowerCase()));
    const c = t ? null : [...open(data.openen, nu), ...open(data.sluiten, nu)].find(i => i.tekst.toLowerCase().includes(m[1].toLowerCase()));
    if (c) { c.op = +nu; return {say: `${c.tekst} is afgevinkt.`}; }
    if (!t) return {say: `Ik vind ${m[1]} niet op je lijsten.`}; t.klaar = true; return {say: `${t.tekst} is afgevinkt.`};
  }
  if (/werklijst|werktaken|taken/.test(l) || /^wat (?:moet|staat|is|heb).*\bwerk\b/.test(l)) {
    const eind = +new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + 1), dag = /vandaag/.test(l);
    const o = data.werk.filter(t => !t.klaar && (!dag || (t.op && t.op < eind))).sort((a, b) => (a.op || 9e15) - (b.op || 9e15));
    const laat = o.filter(t => t.op && t.op < +nu), rest = o.filter(t => !laat.includes(t));
    if (!o.length) return {say: dag ? 'Je hebt vandaag geen werktaken met een tijdstip.' : 'Je hebt geen open werktaken.'};
    return {say: (laat.length ? `Te laat: ${opsom(laat.map(t => t.tekst))}. ` : '') + (rest.length ? `Voor je werk: ${opsom(rest.map(t => t.tekst + (t.op ? ' ' + wanneer(new Date(t.op), nu) : '')))}.` : '')};
  }
  return null;
}

// De extra's: geeft null als de zin er niet bij hoort
function extra(z, l, data, nu) {
  let m;
  if (/^goeie?morgen$|^goedemorgen$|\bmijn dag\b|dagoverzicht|^(?:geef )?(?:een )?overzicht/.test(l)) return overzicht(data, nu);
  if (/klokscherm|grote klok|bureauklok/.test(l)) return {say: 'Klok aan. Tik om te sluiten.', klok: true};
  if (m = z.match(/^hoe laat is het (?:nu )?in (.+)$/i)) return wereldtijd(m[1], nu);
  if (/\bdroog\b|wanneer (?:regent|gaat het regenen)|(?:gaat|zal) het regenen|regen per uur|kan ik .*(?:skaten|skateboarden|longboarden|buiten sporten)|skateweer/.test(l) && !/noteer|herinner|lijst/.test(l)) return droog(net((z.match(/\s(?:in|te)\s+(.+)$/i)?.[1] || data.stad || '').replace(/\b(morgen|vandaag|nu|buiten)\b/gi, '')) || data.stad, /\bmorgen\b/.test(l), /skate|longboard|sporten/.test(l), nu);
  if (/zonsondergang|zonsopgang|\bzon (?:onder|op)\b/.test(l)) return zon(z.match(/\sin\s+(.+)$/i)?.[1] || data.stad);
  if (/weeknummer|welke week|hoeveelste week/.test(l)) { const d = new Date(Date.UTC(nu.getFullYear(), nu.getMonth(), nu.getDate())); d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); return {say: `Het is week ${Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)}.`}; }
  if (/stopwatch/.test(l)) {
    if (/stop(?!watch)|hoe ?lang|hoeveel/.test(l)) { if (!data.stopwatch) return {say: 'De stopwatch loopt niet.'}; const t = duurTekst(Math.max(1, Math.round((nu - data.stopwatch) / 1000))); if (/stop(?!watch)/.test(l)) { data.stopwatch = 0; return {say: `Gestopt op ${t}.`}; } return {say: `De stopwatch staat op ${t}.`}; }
    data.stopwatch = +nu; return {say: 'De stopwatch loopt. Zeg "stop de stopwatch" om te stoppen.'};
  }
  // Auto
  if (/(onthoud|bewaar) waar (?:ik|mijn auto|de auto|mijn fiets)|ik sta hier geparkeerd|ik heb hier geparkeerd/.test(l)) return {say: 'Ik bewaar je plek.', plaats: true};
  if (/waar (?:staat|is|heb ik) (?:mijn|de) (?:auto|fiets|wagen)|waar sta ik geparkeerd|waar heb ik geparkeerd/.test(l)) return data.auto ? {say: `Je bewaarde die plek ${wanneer(new Date(data.auto.op), nu).replace(/^vandaag /, 'vandaag ')}.`, url: `https://maps.apple.com/?daddr=${data.auto.lat},${data.auto.lon}&dirflg=w`, label: 'Wandel ernaartoe'} : {say: 'Ik heb geen plek bewaard. Zeg "onthoud waar ik sta" als je parkeert.'};
  // Verjaardagen
  if (m = z.match(new RegExp(`^(.+?) is jarig op ${DATUM}$`, 'i')) || z.match(new RegExp(`^(?:de )?verjaardag van (.+?) (?:is|valt)(?: op)? ${DATUM}$`, 'i'))) {
    const v = {id: id(), naam: groot(m[1]), dag: +m[2], maand: MAANDEN.indexOf(m[3].toLowerCase())}; if (v.dag < 1 || v.dag > new Date(2024, v.maand + 1, 0).getDate()) return {say: 'Die datum bestaat niet.'};
    data.verjaardagen = data.verjaardagen.filter(x => x.naam.toLowerCase() !== v.naam.toLowerCase()).concat(v); return {say: `Onthouden. ${v.naam} is jarig op ${v.dag} ${MAANDEN[v.maand]}.`};
  }
  if (m = z.match(/^wanneer is (.+?) jarig$/i) || z.match(/^wanneer is de verjaardag van (.+)$/i)) { const v = data.verjaardagen.find(v => v.naam.toLowerCase() === m[1].toLowerCase()); return {say: v ? `${v.naam} is jarig op ${v.dag} ${MAANDEN[v.maand]}, ${over(dagenTot(volgende(v.dag, v.maand, nu), nu))}.` : `Dat weet ik niet. Zeg bijvoorbeeld "${m[1]} is jarig op 3 mei".`}; }
  if (/^wie is (?:er )?(?:\S+ )?jarig|verjaardagen/.test(l)) { const v = data.verjaardagen.map(v => [dagenTot(volgende(v.dag, v.maand, nu), nu), v.naam]).sort((a, b) => a[0] - b[0]).slice(0, 3); return {say: v.length ? groot(opsom(v.map(([n, w]) => `${w} ${over(n)}`))) + '.' : 'Ik ken nog geen verjaardagen. Zeg bijvoorbeeld "mama is jarig op 3 mei".'}; }
  if (m = z.match(/^(?:hoe ?veel|hoe ?lang)\s*(?:dagen|nachten|nog)?.*?\btot\s+(.+)$/i)) {
    const q = net(m[1].toLowerCase()), f = FEEST[q], x = q.match(new RegExp(`^${DATUM}$`)), v = data.verjaardagen.find(v => q.includes(v.naam.toLowerCase()));
    const d = f ? volgende(f[0], f[1], nu) : x ? volgende(+x[1], MAANDEN.indexOf(x[2]), nu) : v ? volgende(v.dag, v.maand, nu) : null;
    if (d) { const n = dagenTot(d, nu); return {say: n ? `Nog ${n} ${n === 1 ? 'dag' : 'dagen'} tot ${m[1]}.` : `Dat is vandaag!`}; }
  }
  // Uitgaven
  if (/uitgegeven|uitgaven?|betaald/.test(l)) {
    if (m = l.match(new RegExp(`(?:€\\s*)?(${GETAL})\\s*(?:€|euro)?(?:\\s*(\\d{2})(?!\\d))?\\s+(?:(?:uitgegeven|betaald)\\s+)?(?:aan|voor|bij)\\s+(?:de |het |een )?(.+?)(?:\\s+(?:uitgegeven|betaald))?$`))) {
      const b = num(m[1]) + (m[2] ? +m[2] / 100 : 0); data.uitgaven.unshift({id: id(), tekst: groot(m[3]), bedrag: b, op: +nu}); return {say: `Genoteerd: ${euro(b)} voor ${m[3]}.`};
    }
    const d = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate()); let p = 'deze maand';
    if (/vandaag/.test(l)) p = 'vandaag'; else if (/week/.test(l)) { p = 'deze week'; d.setDate(d.getDate() - (d.getDay() + 6) % 7); } else d.setDate(1);
    const u = data.uitgaven.filter(u => u.op >= +d); return {say: u.length ? `Je gaf ${p} ${euro(u.reduce((s, u) => s + u.bedrag, 0))} uit, in ${u.length} ${u.length === 1 ? 'uitgave' : 'uitgaven'}.` : `Je hebt ${p} nog geen uitgaven genoteerd.`};
  }
  // Omrekenen
  if (m = l.match(new RegExp(`^(?:hoeveel is|wat is|reken|zet)?\\s*(-?${GETAL})\\s*(graden(?: celsius| fahrenheit)?|[a-z]+)\\s+(?:is\\s+)?(?:in|naar|om in)\\s+(graden(?: celsius| fahrenheit)?|[a-z]+)(?:\\s+om)?$`)) || ((m = l.match(new RegExp(`^hoeveel\\s+([a-z]+)\\s+(?:is|zijn|zit(?:ten)? in)\\s+(-?${GETAL})\\s+([a-z]+)$`))) && (m = [0, m[2], m[3], m[1]]))) {
    const munt = w => MUNT[w] ? w : MUNT[w.replace(/s$/, '')] ? w.replace(/s$/, '') : null, n = num(m[1]), a = munt(m[2]), b = munt(m[3]);
    if (a && b && a !== b) return wissel(n, a, b);
    const r = reknOm(n, m[2], m[3]); if (r) return {say: r};
  }
  // Kiezen, vertalen, in de buurt, notities
  if (m = z.match(/^(?:kies|beslis)(?: tussen)?\s+(.+?\s+(?:en|of)\s+.+)$/i)) { const k = m[1].split(/\s*,\s*|\s+(?:en|of)\s+/i).map(net).filter(Boolean); return {say: groot(k[Math.floor(Math.random() * k.length)]) + '.'}; }
  if (m = l.match(/(?:willekeurig )?getal tussen (\d+) en (\d+)/)) { const a = Math.min(+m[1], +m[2]), b = Math.max(+m[1], +m[2]); return {say: `${a + Math.floor(Math.random() * (b - a + 1))}.`}; }
  if ((m = z.match(/^vertaal\s+(.+?)\s+(?:naar|in)\s+(?:het\s+)?(\S+)$/i) || z.match(/^hoe zeg (?:je|ik)\s+(.+?)\s+in (?:het\s+)?(\S+)$/i)) && TAAL[m[2].toLowerCase()]) return {say: `Hier is de vertaling naar het ${groot(m[2])}.`, url: `https://translate.google.com/?sl=auto&tl=${TAAL[m[2].toLowerCase()]}&text=${enc(m[1])}&op=translate`, label: 'Bekijk vertaling'};
  if (m = z.match(/^(?:zoek|vind|toon)?\s*(?:een |de |het )?(.+?)\s+(?:in de buurt|dichtbij|hier vlakbij)$/i) || z.match(/^(?:waar is|zoek)\s+(?:de|het) dichtstbijzijnde\s+(.+)$/i)) return {say: `Ik zoek ${m[1]} in de buurt.`, url: 'https://maps.apple.com/?q=' + enc(m[1]), label: 'Open kaart'};
  if (m = z.match(/^(?:zoek in (?:mijn )?notities(?: naar)?|wat weet je over|wat is mijn|waar (?:is|zijn|ligt|liggen|staat) (?:mijn|de|het))\s+(.+)$/i)) { const n = inNota(m[1], data); if (n.length) return {say: n.slice(0, 3).map(x => x.tekst).join('. ') + '.'}; if (!/^waar (is|staat) (de|het)/i.test(z)) return {say: `Daar heb ik geen notitie over. Zeg bijvoorbeeld "noteer dat ...".`}; }
  return null;
}

// Regen per uur: "blijft het droog", "wanneer regent het", "kan ik gaan skaten"
async function droog(stad, morgen, skaten, nu) {
  if (!stad) return {say: 'Voor welke stad? Vul je stad in bij Instellingen, of zeg bijvoorbeeld "blijft het droog in Gent".'};
  try {
    const g = await plek(stad); if (!g) return {say: `Ik vind geen plaats met de naam ${stad}.`};
    const w = await haal(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m&hourly=precipitation,precipitation_probability,wind_speed_10m,temperature_2m&timezone=auto&forecast_days=2`);
    const h = w.hourly, dag = w.current.time.slice(0, 10), nuUur = w.current.time.slice(0, 13), dagen = [...new Set(h.time.map(t => t.slice(0, 10)))], d = morgen ? dagen[dagen.indexOf(dag) + 1] : dag;
    const uren = h.time.map((t, i) => ({t, u: +t.slice(11, 13), nat: h.precipitation[i] >= .1 && h.precipitation_probability[i] >= 30 || h.precipitation_probability[i] >= 55, mm: h.precipitation[i], wind: h.wind_speed_10m[i], gr: h.temperature_2m[i]}));
    const kijk = uren.filter(x => x.t.slice(0, 10) === d && (morgen ? x.u >= 8 : x.t.slice(0, 13) >= nuUur) && x.u <= 22);
    if (!kijk.length) return {say: 'De dag is bijna om. Vraag het voor morgen.'};
    const blok = []; for (const x of kijk) { const b = blok[blok.length - 1]; if (b && b.nat === x.nat) b.tot = x.u + 1; else blok.push({nat: x.nat, van: x.u, tot: x.u + 1}); }
    const wie = `${morgen ? 'Morgen' : 'Vandaag'} in ${g.name}`, regen = blok.filter(b => b.nat), dr = blok.filter(b => !b.nat).sort((a, b) => (b.tot - b.van) - (a.tot - a.van))[0];
    let say = !regen.length ? `${wie} blijft het droog.` : !dr ? `${wie} blijft het regenachtig.` : `${wie} kans op regen ${opsom(regen.map(b => `van ${b.van} tot ${b.tot} uur`))}. Droog van ${dr.van} tot ${dr.tot} uur.`;
    if (skaten) {
      const net2 = !morgen && uren.some(x => x.t.slice(0, 13) < nuUur && x.mm >= .1), wind = Math.max(...kijk.filter(x => !x.nat).map(x => x.wind), 0);
      say = (dr && dr.tot - dr.van >= 2 ? 'Ja, er is tijd om te skaten. ' : 'Liever binnen skaten. ') + say + (net2 ? ' Het heeft net geregend, dus de grond kan nog nat zijn.' : '') + (dr && wind >= 35 ? ` Wel veel wind, tot ${Math.round(wind)} kilometer per uur.` : '');
    }
    return {say};
  } catch { return {say: 'Ik kan het weer nu niet ophalen.', url: zoek('regen ' + stad), label: 'Zoek het weer op'}; }
}
async function wiki(q) {
  try {
    const j = await haal(`https://nl.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${enc(q)}&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`);
    const p = Object.values(j.query?.pages || {})[0];
    if (!p?.extract) return {say: `Daar vind ik niets over op Wikipedia.`, url: zoek(q), label: 'Zoek op het web'};
    return {say: p.extract.trim(), url: 'https://nl.wikipedia.org/wiki/' + enc(p.title), label: 'Lees verder op Wikipedia'};
  } catch { return {say: 'Ik kan dit nu niet opzoeken.', url: zoek(q), label: 'Zoek op het web'}; }
}

function verwerk(ruw, data, nu = new Date()) {
  let z = net(ruw.replace(/’/g, "'"));
  if (data.naam) { const n = data.naam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); z = net(z.replace(new RegExp(`^(?:(?:hey|hé|hallo|dag|ok(?:é|ay)?)\\s+)?${n}(?=[\\s,!]|$)`, 'i'), '')) || 'hallo'; }
  z = net(z.replace(/^(?:(?:kun|kan|wil) (?:je|jij)|alsjeblieft)\s+/i, '').replace(/\s+(?:alsjeblieft|alstublieft|aub)$/i, ''));
  const l = z.toLowerCase(); let m;

  // Vroeg Maatje net welke taak? Dan is dit het antwoord. "Werktaak ..." is altijd een taak, wat er ook volgt.
  data.werk ??= [];
  const vroeg = data.wachtOp && +nu - data.wachtOp < 12e4; data.wachtOp = 0;
  if (vroeg && /^(?:laat maar|stop|annuleer|niets|niks|nee)$/.test(l)) return {say: 'Goed, ik noteer niets.'};
  if (vroeg && !/^(?:wat|hoe|welke|wanneer)\s|\btimer\b/.test(l)) return nieuweTaak(z, data, nu, true);
  if (TAAK.test(z)) return nieuweTaak(z, data, nu);

  for (const e of data.eigen) if (l === net(e.zin.toLowerCase()))
    return e.soort === 'opdracht' ? {say: `Ik start ${e.doe}.`, url: opdracht(e.doe), label: `Start ${e.doe}`} : e.soort === 'link' ? {say: 'Ik open het.', url: e.doe, label: 'Openen'} : {say: e.doe};

  if (/^(help|wat kun? je(?: allemaal)?|wat kan je(?: allemaal)?|commando'?s)$/.test(l)) return {say: 'Ik zet timers, onthoud notities, boodschappen, uitgaven en verjaardagen, reken om, zoek dingen op en open apps. Tik op Hulp voor alle voorbeelden.'};
  if (/^(hallo|hey|hoi|dag|goedemiddag|goedenavond)$/.test(l)) return {say: (nu.getHours() < 12 ? 'Goedemorgen' : nu.getHours() < 18 ? 'Goedemiddag' : 'Goedenavond') + (data.ik ? ' ' + data.ik : '') + '. Wat kan ik doen?'};
  if (/^(dank ?je|dank je wel|dankjewel|bedankt|merci)/.test(l)) return {say: 'Graag gedaan.'};
  if (/hoe laat is het(?! (?:nu )?in )|^hoe laat$/.test(l)) return {say: `Het is ${klok(nu)}.`};
  if (!/jarig/.test(l) && /welke dag|welke datum|de hoeveelste|datum van vandaag/.test(l)) { const d = new Date(nu); if (/morgen/.test(l)) d.setDate(d.getDate() + 1); return {say: `${/morgen/.test(l) ? 'Morgen' : 'Vandaag'} is het ${datum(d)}.`}; }
  if (/\b(mop|grap|grapje)\b/.test(l)) return {say: MOPPEN[Math.floor(Math.random() * MOPPEN.length)]};
  if (/kop of munt/.test(l)) return {say: Math.random() < .5 ? 'Kop.' : 'Munt.'};
  if (/dobbelsteen|dobbel/.test(l)) return {say: `Je gooit ${1 + Math.floor(Math.random() * 6)}.`};
  if (/^(ongedaan maken|maak (?:dat )?ongedaan|herstel)$/.test(l)) return {undo: true};

  const b0 = bediening(z, l, data); if (b0) return b0;
  const w0 = werk(z, l, data, nu); if (w0) return w0;
  const x0 = extra(z, l, data, nu); if (x0) return x0;

  // Timers
  if (/\btimers?\b/.test(l) || /^(?:zet|start)\b.*\b(minuten|minuut|seconden)\b/.test(l)) {
    if (/stop|annuleer|verwijder|wis/.test(l)) { const n = data.timers.length; data.timers = []; return {say: n ? 'De timer is gestopt.' : 'Er loopt geen timer.'}; }
    const s = duur(l);
    if (s) {
      if (s > 86400) return {say: 'Een timer kan hoogstens 24 uur lopen. Vraag me beter om een herinnering.'};
      data.timers.push({id: id(), eind: +nu + s * 1000, duur: s});
      return {say: `Timer van ${duurTekst(s)} gestart.`, ...(data.koppel ? {url: opdracht('Assistent timer', String(Math.max(1, Math.round(s / 60)))), label: 'Ook als iPhone-timer'} : {})};
    }
    if (/hoe ?lang|hoeveel|nog/.test(l)) return {say: data.timers.length ? `Nog ${duurTekst(Math.max(0, Math.round((data.timers[0].eind - nu) / 1000)))}.` : 'Er loopt geen timer.'};
    return {say: 'Hoe lang? Zeg bijvoorbeeld "zet een timer van 10 minuten".'};
  }

  // Agenda
  if (m = z.match(/^(?:zet|plan|maak|voeg)\s+(?:een\s+)?(?:nieuwe\s+)?(?:afspraak\s+)?(.*)$/i) && /afspraak|agenda|kalender/.test(l) ? z : null) {
    const x = moment(z, nu);
    const titel = net(x.rest.replace(/^(?:zet|plan|maak|voeg)\s+/i, '').replace(/\b(?:toe\s+)?(?:in|aan)\s+(?:mijn|de)\s+(?:agenda|kalender)(?:\s+toe)?\b/i, '').replace(/^(?:een\s+)?(?:nieuwe\s+)?afspraak\b\s*(?:voor\s+|met\s+(?=$))?/i, '').replace(/\s+toe$/i, '')) || 'Afspraak';
    if (!x.when) return {say: 'Wanneer? Zeg bijvoorbeeld "zet tandarts morgen om 15 uur in mijn agenda".'};
    if (data.native) return {say: `${groot(titel)} staat in je agenda, ${wanneer(x.when, nu)}.`, afspraak: {titel: groot(titel), op: +x.when}};
    return {say: `${groot(titel)}, ${wanneer(x.when, nu)}. Tik op de knop om het in je agenda te zetten.`, ics: ics(groot(titel), x.when), label: 'Zet in agenda'};
  }
  if (data.native && /\b(agenda|afspraken)\b/.test(l) && !/^open\b/.test(l)) {
    const van = new Date(nu), tot = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + 1); let naam = 'vandaag';
    const over = /overmorgen/.test(l) ? 2 : /morgen/.test(l) ? 1 : 0;
    if (over) { naam = over === 2 ? 'overmorgen' : 'morgen'; van.setDate(van.getDate() + over); van.setHours(0, 0, 0, 0); tot.setDate(tot.getDate() + over); }
    else if (/week/.test(l)) { naam = 'de komende zeven dagen'; tot.setDate(tot.getDate() + 6); }
    return {say: 'Ik kijk in je agenda.', agenda: {van: +van, tot: +tot, naam}};
  }
  if (/\b(agenda|afspraken)\b/.test(l) && !/^open\b/.test(l)) return data.koppel ? {say: 'Ik vraag je agenda op.', url: opdracht('Assistent agenda'), label: 'Lees mijn agenda voor'} : {say: 'Je agenda kan ik openen. Voorlezen lukt zodra je de koppeling met Opdrachten hebt gemaakt, zie Instellingen.', url: APPS.agenda, label: 'Open agenda'};

  // Herinneringen
  if (m = z.match(/^(?:herinner|help) (?:me|mij)(?: eraan)?\s+(.*)$/i) || z.match(/^(?:zet|maak) (?:een )?herinnering(?: voor| om)?\s+(.*)$/i)) {
    let her = null;
    const kaal = m[1].replace(new RegExp(`(^|\\s)(?:elke|iedere)\\s+(dag|ochtend|middag|avond|week|${DAGEN.join('|')})(?=\\s|$)`, 'i'), (a, b, w) => { w = w.toLowerCase(); her = DAGEN.includes(w) || w === 'week' ? 'week' : 'dag'; return b + (DAGEN.includes(w) ? w : w === 'dag' || w === 'week' ? '' : "'s " + w + 's'); });
    const x = moment(kaal.replace(/\s+(?:er)?aan (?:te denken )?(?:om|dat)\s+/i, ' '), nu, !!her);
    const wat = net(x.rest.replace(/^(?:eraan\s+)?(?:aan|om|dat ik|dat|voor)\s+/i, '').replace(/^te\s+/i, ''));
    if (her && !x.when) { x.when = new Date(nu); x.when.setHours(9, 0, 0, 0); if (x.when <= nu) x.when.setDate(x.when.getDate() + (her === 'week' ? 7 : 1)); }
    if (!wat) return {say: 'Waaraan moet ik je herinneren?'};
    data.herinneringen.push({id: id(), tekst: wat, op: x.when ? +x.when : null, ...(her ? {herhaal: her} : {})});
    return {say: `Genoteerd: ${wat}${x.when ? ', ' + wanneer(x.when, nu) : ''}${her ? `, en daarna elke ${her}` : ''}.`, ...(data.koppel ? {url: opdracht('Assistent herinnering', wat + (x.when ? ' ' + x.when.toLocaleString('nl-BE', {dateStyle: 'short', timeStyle: 'short'}) : '')), label: 'Ook in Herinneringen'} : {})};
  }
  if (/herinneringen/.test(l) && !/^open\b/.test(l)) return {say: data.herinneringen.length ? 'Je herinneringen: ' + opsom(data.herinneringen.map(h => h.tekst + (h.op ? ' ' + wanneer(new Date(h.op), nu) : ''))) + '.' : 'Je hebt geen herinneringen.'};

  // Boodschappen
  const LIJST = "(?:mijn |de |het )?(?:boodschappenlijst(?:je)?|boodschappen|lijst(?:je)?|winkellijst(?:je)?)";
  if (m = z.match(new RegExp(`^(?:zet|voeg|schrijf)\\s+(.+?)\\s+(?:toe\\s+)?(?:op|aan|bij)\\s+${LIJST}(?:\\s+toe)?$`, 'i'))) {
    const w = m[1].split(/\s*,\s*|\s+en\s+/i).map(net).filter(Boolean);
    const heeft = t => data.lijst.some(i => i.tekst.toLowerCase() === t.toLowerCase());
    const nieuw = w.filter(t => !heeft(t)); nieuw.forEach(t => data.lijst.push({id: id(), tekst: groot(t), klaar: false}));
    return {say: nieuw.length ? `${groot(opsom(nieuw))} ${nieuw.length > 1 ? 'staan' : 'staat'} op je lijst.` : 'Dat stond al op je lijst.'};
  }
  if (m = z.match(new RegExp(`^(?:haal|schrap|verwijder|streep)\\s+(.+?)\\s+(?:van|uit)\\s+${LIJST}(?:\\s+(?:af|weg))?$`, 'i'))) {
    const n = data.lijst.length; data.lijst = data.lijst.filter(i => i.tekst.toLowerCase() !== m[1].toLowerCase());
    return {say: n > data.lijst.length ? `${groot(m[1])} is van je lijst.` : `${groot(m[1])} staat niet op je lijst.`};
  }
  if (new RegExp(`(?:wis|leeg|verwijder|maak)\\s+${LIJST}`, 'i').test(l)) { data.lijst = []; return {say: 'Je boodschappenlijst is leeg.', kanTerug: true}; }
  if (/boodschappen|winkellijst|mijn lijst/.test(l)) { const o = data.lijst.filter(i => !i.klaar).map(i => i.tekst.toLowerCase()); return {say: o.length ? `Op je lijst: ${opsom(o)}.` : 'Er staat niets meer op je lijst.'}; }

  // Notities
  if (m = z.match(/^(?:(?:maak|schrijf) (?:een )?(?:notitie|nota)|noteer|notitie|onthoud)(?: dat)?[\s:]+(.+)$/i)) { data.notities.unshift({id: id(), tekst: groot(m[1]), op: +nu}); return {say: 'Genoteerd.'}; }
  if (/\b(notities|nota's)\b/.test(l) && !/^open\b/.test(l)) return {say: data.notities.length ? 'Je laatste notities: ' + data.notities.slice(0, 3).map(n => n.tekst).join('. ') + '.' : 'Je hebt nog geen notities.'};

  // Bellen en berichten
  const nr = w => { const c = [...data.contacten, ...(data.adresboek || [])].find(c => c.naam.toLowerCase() === w.toLowerCase()); return c ? c.nummer : /^[+\d][\d\s/.-]+$/.test(w) ? w : null; };
  const geen = w => data.native ? {say: `Ik vind geen nummer van ${w} in je contacten.`} : ({say: `Ik ken geen nummer van ${w}. Voeg het toe bij Instellingen.`});
  if (m = z.match(/^bel(?:\s+naar)?\s+(.+)$/i)) { const n = nr(m[1]); return n ? {say: `Ik bel ${m[1]}.`, url: 'tel:' + n.replace(/[^\d+]/g, ''), label: `Bel ${m[1]}`} : geen(m[1]); }
  if (m = z.match(/^(?:facetime|videobel)(?:\s+(?:met|naar))?\s+(.+)$/i)) { const n = nr(m[1]); return n ? {say: `Ik bel ${m[1]} met FaceTime.`, url: 'facetime://' + n.replace(/[^\d+]/g, ''), label: `FaceTime ${m[1]}`} : geen(m[1]); }
  if (m = z.match(/^(?:stuur|verstuur)\s+(?:een\s+)?(sms|bericht|berichtje|whatsapp)(?:je)?\s+(?:naar|aan)\s+(.+?)(?:\s*:\s*|\s+dat\s+|\s+met\s+|$)(.*)$/i)) {
    const n = nr(m[2]); if (!n) return geen(m[2]);
    const wa = /whatsapp/i.test(m[1]), k = n.replace(/[^\d+]/g, '');
    if (wa && !/^(\+|00)/.test(k)) return {say: `Voor WhatsApp heb ik het nummer van ${m[2]} met landcode nodig, zoals +32.`};
    return {say: `Je bericht aan ${m[2]} staat klaar. Je verstuurt het zelf.`, url: wa ? `https://wa.me/${k.replace(/^\+|^00/, '')}?text=${enc(groot(m[3]))}` : `sms:${k}&body=${enc(groot(m[3]))}`, label: 'Open bericht'};
  }
  if (/^(?:stuur|schrijf|maak|verstuur)\s+(?:een\s+)?(?:e-?mail|mail)/i.test(z)) {
    const a = z.match(/[^\s@]+@[^\s@]+\.\w+/)?.[0] || '', o = z.match(/\s(?:over|met onderwerp)\s+(.+)$/i)?.[1] || '';
    return {say: 'Je mail staat klaar. Je verstuurt hem zelf.', url: `mailto:${a}?subject=${enc(groot(o))}`, label: 'Open mail'};
  }
  if (/\be-?mails?\b|\bmails\b/.test(l) && !/^open\b/.test(l)) return {say: 'Mails voorlezen kan ik niet, maar ik kan Mail voor je openen.', url: APPS.mail, label: 'Open Mail'};

  // Apps, muziek, route, web
  if (m = z.match(/^(?:speel|draai)\s+(.+?)(?:\s+(?:op|via|in)\s+(spotify|apple music|youtube))?(?:\s+af)?$/i)) {
    const w = net(m[1].replace(/^(?:muziek|liedjes)\s+van\s+/i, '')), b = (m[2] || data.muziek || 'apple music').toLowerCase();
    return {say: `Ik zoek ${w}.`, url: b === 'spotify' ? 'spotify:search:' + enc(w) : b === 'youtube' ? 'https://www.youtube.com/results?search_query=' + enc(w) : 'https://music.apple.com/search?term=' + enc(w), label: 'Open muziek'};
  }
  if (m = z.match(/^(?:navigeer|route|breng me|breng mij|rijd|hoe (?:kom|rijd) ik)\s+(?:naar\s+)?(.+)$/i)) return {say: `Route naar ${m[1]}.`, url: 'https://maps.apple.com/?daddr=' + enc(m[1]), label: 'Start route'};
  if (m = z.match(/^start (?:de )?opdracht\s+(.+)$/i)) return {say: `Ik start ${m[1]}.`, url: opdracht(m[1]), label: `Start ${m[1]}`};
  if (m = z.match(/^(?:open|start)\s+(?:de\s+|het\s+|mijn\s+)?(.+?)(?:[\s-]app)?$/i)) {
    const w = m[1].toLowerCase(), u = APPS[w] || (/^[\w-]+(\.[\w-]+)+$/.test(w) ? 'https://' + w : null);
    return u ? {say: `Ik open ${m[1]}.`, url: u, label: `Open ${m[1]}`} : {say: `Ik weet niet hoe ik ${m[1]} moet openen. Maak er een eigen commando voor bij Instellingen.`};
  }
  if (m = z.match(/^(?:zoek|google)\s+(?:op\s+|naar\s+)?(.+?)(?:\s+op)?$/i)) return {say: `Ik zoek ${m[1]}.`, url: zoek(m[1]), label: 'Bekijk resultaten'};

  // Weer, rekenen, opzoeken
  if (/\b(weer|regent|regenen|temperatuur|paraplu)\b/.test(l)) return weer(net((z.match(/\s(?:in|te)\s+(.+)$/i)?.[1] || data.stad || '').replace(/\b(morgen|vandaag|nu)\b/gi, '')), /\bmorgen\b/.test(l));
  const som = reken(z.replace(/^(?:hoeveel is|wat is|bereken|reken uit)\s+/i, ''));
  if (som !== null) return {say: Number.isFinite(som) ? `Dat is ${getal(som)}.` : 'Delen door nul gaat niet.'};
  if (m = z.match(/^(?:wie|wat)\s+(?:is|zijn|was|waren|betekent)\s+(?:(?:een|de|het)\s+)?(.+)$/i) || z.match(/^(?:vertel(?: me)?(?: iets)? over|zoek op wikipedia)\s+(.+)$/i)) return wiki(m[1]);
  return {say: 'Dat commando ken ik niet.', url: zoek(z), label: 'Zoek op het web'};
}
const naar = (op, her, nu) => { const d = new Date(op); do d.setDate(d.getDate() + (her === 'week' ? 7 : 1)); while (d <= nu); return +d; };
// Maakt een antwoord natuurlijker om voor te lezen: "15:00" wordt "15 uur".
const spreekbaar = t => t.replace(/\b0?(\d{1,2}):00\b/g, '$1 uur').replace(/\b0?(\d{1,2}):0?(\d{1,2})\b/g, '$1 uur $2').replace(/€\s*(\d+(?:,\d+)?)/g, '$1 euro').replace(/["„”]/g, '').replace(/\s*\(([^)]*)\)/g, ', $1,').replace(/\s+/g, ' ').replace(/,\s*([.,])/g, '$1').trim();
const zinnen = t => spreekbaar(t).match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?](?=\S)[^.!?]*)*[.!?]*/g)?.map(x => x.trim()).filter(Boolean) || [];
const api = {open, spreekbaar, zinnen, ics, gewerkt, naar, euro, over, dagenTot, volgende, verwerk, moment, duur, duurTekst, reken, wanneer, opdracht, id};
if (typeof module !== 'undefined') module.exports = api; else root.Brein = api;
})(this);

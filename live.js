// Controleert de vragen die een echte weerdienst nodig hebben: node live.js
const {verwerk} = require('./brein.js');
const nieuw = () => ({naam:'Maatje',ik:'',stad:'Gent',timers:[],lijst:[],notities:[],herinneringen:[],contacten:[{naam:'Mama',nummer:'+32 470 00 00 00'}],uitgaven:[],verjaardagen:[{naam:'Oma',dag:28,maand:11}],stopwatch:0,auto:null,eigen:[{zin:'welterusten',soort:'opdracht',doe:'Slaap'}]});
(async () => {
  let fout = 0;
  await Promise.all(['weer in Gent', 'blijft het droog in Gent', 'blijft het morgen droog in Gent', 'kan ik morgen gaan skaten in Gent'].map(async z => {
    const r = await verwerk(z, nieuw(), new Date());
    console.log('LIVE', z, '->', r.say); if (!/Gent/.test(r.say) || /niet ophalen/.test(r.say)) fout = 1;
  }));
  process.exit(fout);
})();

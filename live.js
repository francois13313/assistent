// Controleert de vragen die een echte weerdienst nodig hebben: node live.js
const {verwerk} = require('./brein.js');
(async () => {
  let fout = 0;
  await Promise.all(['weer in Gent', 'blijft het droog in Gent', 'blijft het morgen droog in Gent', 'kan ik morgen gaan skaten in Gent'].map(async z => {
    const r = await verwerk(z, {lijst: [], notities: [], herinneringen: [], timers: [], stad: ''}, new Date());
    console.log('LIVE', z, '->', r.say); if (!/Gent/.test(r.say) || /niet ophalen/.test(r.say)) fout = 1;
  }));
  process.exit(fout);
})();

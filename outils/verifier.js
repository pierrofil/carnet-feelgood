/* Contrôle programme.json avant mise en ligne. Usage : node outils/verifier.js AAAA-MM-JJ (lundi de la semaine à ouvrir) */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const L = require('../lecture.js'), P = JSON.parse(fs.readFileSync(path.join(R, 'programme.json'), 'utf8')), cible = process.argv[2], err = [], avis = [];
const plus = (d, n) => { const [a, m, j] = d.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10); };
const wd = d => new Date(d + 'T00:00:00Z').getUTCDay();
if (!/^\d{4}-\d\d-\d\d$/.test(cible || '') || wd(cible) !== 1) { console.error('Donne la date d’un lundi.'); process.exit(2); }
if (!Array.isArray(P.semaines) || !P.semaines.length || P.semaines.length > 2) err.push('il faut 1 ou 2 semaines');
if (Object.keys(P).some(k => !['maj', 'semaines'].includes(k))) err.push('champ en trop à la racine');
const vus = new Set();
(P.semaines || []).forEach((s, i, T) => {
  const lun = plus(cible, i === T.length - 1 ? 0 : -7);
  if (Object.keys(s).some(k => !['nom', 'theme', 'jours'].includes(k))) err.push('champ en trop dans ' + s.nom);
  if (!s.jours?.length) err.push('semaine vide : ' + s.nom);
  if (s.jours?.length !== 5) avis.push(`${s.nom} : ${s.jours?.length} séances au lieu de 5`);
  (s.jours || []).forEach(j => {
    if (Object.keys(j).sort().join() !== 'act,d,force,hyrox,wod') err.push('champs inattendus le ' + j.d);
    if (j.d < lun || j.d > plus(lun, 6)) err.push(`${j.d} n’est pas dans la semaine du ${lun}`);
    if (vus.has(j.d)) err.push('jour en double : ' + j.d); vus.add(j.d);
    if (!j.force && !j.wod) err.push('séance vide : ' + j.d);
    const tout = [j.act, j.force, j.wod].join('\n');
    if (/stimulus\s*:|points clés\s*:|orga\s*:|accueil \+ activation/i.test(tout)) err.push('note coach ou timing le ' + j.d);
    if (/https?:|www\.|@[\w-]+\.\w|<\w/i.test(tout)) err.push('lien, adresse ou code le ' + j.d);
    if (tout.length > 2500) err.push('texte anormalement long le ' + j.d);
    for (const x of ['h', 'b']) {
      const f = L.lireForce(L.pourSexe(j.force, x)), w = L.lireWod(L.pourSexe(j.wod, x), j.hyrox), m = [...(f?.lignes || []), ...(w?.secs.flatMap(y => y.lignes) || [])].filter(o => o.mv);
      if (x === 'h') {
        if (!w) avis.push('pas de WOD le ' + j.d); if (f && !f.lignes.some(o => o.mv)) avis.push('aucune charge à noter en force le ' + j.d);
        console.log(j.d, '|', j.hyrox ? 'HYROX' : f?.titre || '-', '|', w?.titre || '-', '|', w?.secs.map(y => y.score?.l).filter(Boolean).join(', ') || 'sans score');
      }
      m.forEach(o => { if (o.kg && o.kg[0] > 300) avis.push(`charge à relire le ${j.d} : ${o.t}`); });
      console.log(x === 'h' ? '   hommes :' : '   femmes :', m.map(o => o.mv + (o.pct ? ` ${o.pct}%` : o.kg ? ` ${o.n > 1 ? o.n + '×' : ''}${o.kg[0]}kg` : ' sans charge') + (o.reps ? ` x${o.reps}` : '')).join(' ; '));
    }
  });
});
avis.forEach(a => console.log('À RELIRE :', a)); err.forEach(e => console.log('ERREUR :', e));
console.log(err.length ? 'NE PAS METTRE EN LIGNE' : 'CONTRÔLE OK'); process.exit(err.length ? 1 : 0);

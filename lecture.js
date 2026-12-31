/* Lit le texte du coach (cases Strength et WOD de l'Excel) et en tire les charges, les répétitions et le score à noter. */
(function (root) {
  'use strict';
  const num = s => parseFloat(String(s).replace(',', '.'));
  const CHARGE = /\b(DB|KB|[12]DB|[12]KB)\b|goblet|front rack|power clean|power snatch|clean & jerk|front squat|back squat|push jerk|push press|thruster|deadlift|STOH|shoulder to overhead|strict press|bench press|wall ?ball|medball|sled|farmer|lest[ée]/i;
  const SANS = /burpee|box jump|^renfo|^\d+ ateliers/i;
  const HALTERE = /\b2?(DB|KB)\b/i;
  const DEUX = /\b2 ?(DB|KB)\b|par main|floor press|farmer/i;
  const CHOIX = /\bDB\b.*(thruster|lunge|floor press|clean & jerk|clean|press)|(thruster|lunge).*\bDB\b/i;

  function nom(s) {
    let n = s.replace(/\([^)]*\)/g, '').replace(/@.*$/, '').replace(/\balt\.?\s*/i, '').replace(/\bavec passe\b|\blestés?\b/i, '').replace(/\s+/g, ' ').trim();
    n = n.replace(/^2(?=(DB|KB)\b)/i, '');
    if (/^STOH$/i.test(n)) n = 'Shoulder to overhead';
    if (/farmer/i.test(n)) n = 'Farmer carry';
    if (/^walking lunge db$|^db lunges?$/i.test(n)) n = 'DB walking lunge';
    if (/^walking lunge plate$/i.test(n)) n = 'Walking lunge disque';
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  /* Une ligne de WOD → { t: texte, mv, kg:[haut,bas], reps, dist, n } ; mv absent = rien à noter */
  function ligne(raw) {
    const o = { t: raw.trim() }; let s = o.t, m;
    if ((m = s.match(/^(P?\d)\s*:\s+(.*)$/))) s = m[2];
    if ((m = s.match(/@\s*(\d+)(?:\s*à\s*(\d+))?\s*%/))) { o.pct = +m[1]; if (m[2]) o.pct2 = +m[2]; }
    else if ((m = s.match(/@\s*(?:(\d)\s*x\s*)?(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?\s*(cm|kg)?/i)) && !/cm/i.test(m[4] || '')) { o.kg = [num(m[2]), num(m[3] || m[2])]; if (m[1]) o.n = +m[1]; }
    let q = s.replace(/@.*$/, '').trim();
    if ((m = q.match(/^(\d+)\s*m\s+(.*)$/))) { o.dist = +m[1]; q = m[2]; }
    else if ((m = q.match(/^(\d+)\s*sec\b\s*(.*)$/))) { o.sec = +m[1]; q = m[2]; }
    else if ((m = q.match(/^(\d+)(?:\/\d+)?\s+(cal\b.*)$/i))) { q = m[2]; o.cal = +m[1]; }
    else if ((m = q.match(/^(\d+)\s+(.*)$/))) { o.reps = +m[1]; q = m[2]; }
    if (!SANS.test(q) && (o.kg || CHARGE.test(q)) && /[a-z]/i.test(q)) {
      o.mv = nom(q);
      if (DEUX.test(s)) o.n = o.n || 2;
      o.n = o.n || 1;
      o.choix = CHOIX.test(q) && !/^2(DB|KB)/i.test(q);
      o.unite = HALTERE.test(q) || /farmer/i.test(q) ? 'halt' : /sled/i.test(q) ? 'sled' : /ball|medball/i.test(q) ? 'balle' : /disque|plate/i.test(q) ? 'disque' : /goblet/i.test(q) ? 'halt' : 'barre';
    }
    return o;
  }
  const lignes = t => String(t || '').split('\n').map(l => l.trim());

  function lireForce(t) {
    const L = lignes(t), plein = L.filter(Boolean); if (!plein.length) return null;
    const f = { type: 'force', test: /\bTEST\b/.test(t), lignes: [], sets: 1 };
    let m = t.match(/x\s*(\d+)\s*(sets|tours)/i); if (m) f.sets = +m[1];
    f.titre = plein[0].replace(/\s*-?\s*TEST$/, '') || plein[1] || 'Test';
    f.circuit = /^renfo/i.test(plein[0]);
    let avant = f.titre;
    L.forEach((l, i) => {
      let o = { t: l };
      if (!l) { f.lignes.push(o); return; }
      if ((m = l.match(/^(\d+)\s*RM\b/i))) { o.mv = nom(avant); o.rm = +m[1]; o.reps = +m[1]; o.n = 1; o.unite = 'barre'; }
      else if ((m = l.match(/^\d+x\s+max\s+(.*)$/i))) { o.mv = nom(m[1]); o.max = true; }
      else if (f.circuit && /^\d\s*:/.test(l)) { o = ligne(l); if (o.mv) o.tours = f.sets; }
      else if (!f.circuit && (m = l.match(/^(\d+)\s+(.+)$/)) && !/ateliers|pers\b/i.test(l)) {
        const p = ligne(l), generique = /^(reps?|répétitions)\b/i.test(m[2]);
        if (p.pct || p.kg || (p.mv && /lest/i.test(l))) { o = p; o.mv = generique ? nom(f.titre) : (p.mv || nom(m[2])); o.reps = +m[1]; o.n = o.n || 1; o.unite = o.unite || 'barre'; if (/lest/i.test(l)) { o.lest = true; o.unite = 'lest'; } }
      }
      const p0 = f.lignes[i - 1];
      if (o.mv && /\bgauche$/i.test(o.mv) && p0?.mv && /\bdroite$/i.test(p0.mv)) { p0.mv = p0.mv.replace(/\s*droite$/i, ''); p0.cotes = 2; delete o.mv; }
      if (/[a-z]{4}/i.test(l) && !/^(test|puis|every)\b/i.test(l)) avant = l;
      f.lignes.push(o);
    });
    return f;
  }

  function lireWod(t, hyrox) {
    const L = lignes(t); if (!L.some(Boolean)) return null;
    const w = { type: 'wod', secs: [] }, tout = L.join('\n');
    let m = tout.match(/^Benchmark\s*-\s*(.+)$/im); if (m) w.ref = m[1].trim();
    if ((m = tout.match(/Cap\s*:\s*(\d+)'/i))) w.cap = +m[1];
    if ((m = tout.match(/^WORKOUT\s*-\s*(.+)$/m))) w.nom = m[1].trim();
    const equipe = /teams?\s*2/i.test(tout), libre = /partage libre/i.test(tout), chacun = /chacun/i.test(tout), ggAmrap = /^(\d+\s*x\s*)?AMRAP/i.test(L[0]);
    const tete = [], blocs = []; let cur = null;
    L.forEach(l => { const s = l.match(/^([A-Z])\)\s*(.*)$/); if (s) { cur = { cle: s[1], titre: s[2], l: [] }; blocs.push(cur); } else if (cur) cur.l.push(l); else tete.push(l); });
    const fixe = s => { let r; if ((r = s.match(/^(\d+)\s*Rounds\b/im)) || (r = s.match(/x\s*(\d+)\s*(?:Rounds|sets)\b/i)) || (r = s.match(/\((\d+)\s*tours\)/i))) return +r[1]; return null; };
    const faire = (cle, titre, ls, global) => {
      const corps = [titre, ...ls].join('\n'), s = { cle, titre, lignes: [], tours: fixe(corps) };
      const sch = ls.find(l => /^\d+(\s*-\s*\d+)+$/.test(l)); if (sch) s.schema = sch.split('-').reduce((a, b) => a + +b, 0);
      let r;
      if (/\bAMRAP\b/i.test(corps) || (!global && ggAmrap)) s.score = { type: 'tours', l: chacun ? 'Tes tours à toi' : 'Tours complets' };
      else if ((r = corps.match(/Score\s*=\s*(.+)/i))) s.score = /lent|temps/i.test(r[1]) ? { type: 'temps', l: r[1].charAt(0).toUpperCase() + r[1].slice(1).replace('le + lent', 'le plus lent') } : { type: 'nombre', l: r[1].charAt(0).toUpperCase() + r[1].slice(1) };
      else if (/for time/i.test(corps)) s.score = { type: 'temps', l: 'Ton temps', cap: w.cap };
      else if (/max distance/i.test(corps)) s.score = { type: 'nombre', l: 'Distance' };
      let cx = null, last = null;
      ls.forEach((l, i) => {
        if (!l) { cx = null; s.lignes.push({ t: '' }); return; }
        let o = { t: l };
        if (/^\(partage\)$/i.test(l)) { const p = s.lignes[s.lignes.length - 1]; if (p && p.mv) p.moitie = true; }
        else if ((r = l.match(/^\d+\s+complexe/i))) { o = Object.assign(ligne(l), { mv: 'Complexe', reps: 0, n: 1, unite: 'barre' }); cx = o; }
        else if (cx) { const p = ligne(l); if (p.reps) { cx.reps += p.reps; cx.detail = (cx.detail || []).concat(nom(l.replace(/^\d+\s+/, ''))); } }
        else if (!/^(score|cap|objectif|every|emom|amrap|\d+\s*x?\s*amrap|for time|teams|benchmark|workout|sprint|monter|barre lourde|switch|départ|puis|p\d\s*:\s*travaille)/i.test(l) && !/rounds\b|stations?\s*:|ateliers|groupes de|vagues|pers \//i.test(l)) {
          o = ligne(l);
          if (o.mv) {
            if (o.reps == null && s.schema && !o.dist) o.reps = s.schema;
            if (libre) o.moitie = true;
            if (equipe && !libre && !chacun && !s.score?.type.startsWith('tours')) o.libre = true;
            if (hyrox && !s.tours && s.score?.type !== 'tours' && s.score?.type !== 'temps') o.libre = true;
            if (!o.kg && last && last.unite === o.unite) { o.kg = last.kg; }
            if (o.kg) last = o;
          }
        }
        s.lignes.push(o);
      });
      if (cx = s.lignes.find(o => o.detail)) cx.mv = 'Complexe ' + cx.detail.map(x => x.toLowerCase()).join(' + ');
      return s;
    };
    if (blocs.length) { const g = faire('', '', tete, true); g.score = null; if (tete.some(Boolean)) w.secs.push(g); blocs.forEach(b => w.secs.push(faire(b.cle, b.titre, b.l))); }
    else w.secs.push(faire('', '', L, true));
    /* Titre court */
    const h = L[0]; w.titre = w.ref ? w.ref : w.nom || (/^for time/i.test(h) || /^every/i.test(h) || /amrap|emom|rounds/i.test(h) ? h : 'WOD');
    return w;
  }
  const API = { ligne, lireForce, lireWod, nom };
  if (typeof module !== 'undefined') module.exports = API; else root.Lecture = API;
})(this);

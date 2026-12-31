/* Lit le texte du coach (cases Strength et WOD de l'Excel) et en tire les charges, les répétitions et le score à noter. */
(function (root) {
  'use strict';
  const num = s => parseFloat(String(s).replace(',', '.'));
  /* « 22/15 », « 15/12 Cal », « 60/50cm » : le premier chiffre est pour les hommes (h), le deuxième pour les femmes (b).
     Un couple n'est lu ainsi que si le premier est plus grand : « 70/75% », « RPE 8/9 » ou « 3/4 » ne bougent pas. */
  function pourSexe(t, sexe) {
    const f = sexe === 'b';
    return String(t || '').split('\n').map(l => {
      const g = l.match(/^\s*(hommes?|h|femmes?|f)\s*:/i); if (g) return /^f/i.test(g[1]) === f ? l : '';
      return l.replace(/(@\s*(?:\d\s*x\s*)?)?(?<![\d.,/'’])(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)(?![\d.,]*\s*[%/])(\s*(?:kg|cm)\b)?/gi, (tout, at, a, b, u, pos) => {
        if (num(a) <= num(b) || /rpe\s*$/i.test(l.slice(0, pos))) return tout;
        const v = f ? b : a, debut = /^\s*(?:(?:min\s*)?P?\d+\s*[:\-]\s*|[A-Z]\)\s*|\+\s*)?$/i.test(l.slice(0, pos));
        return (at || (!debut && !u ? '@' : '')) + v + (u || '');
      });
    }).join('\n');
  }
  const REFS = /^(angie|annie|amanda|barbara|chelsea|cindy|diane|elizabeth|eva|fran|grace|helen|isabel|jackie|karen|kelly|linda|lynne|mary|murph|nancy)\b/i;
  const ENTETE = /^(strength|strongman|skills?|force|wod|finisher|test)$/i;
  const CHARGE = /\b(DB|KB|[12]DB|[12]KB)\b|goblet|front rack|power clean|power snatch|dumbbell|barbell|cleans?\b|snatch(?:es)?\b|jerk|bench|d-?ball|\bDL\b|SDHP|OHS|overhead squat|sumo deadlift|devil press|front squat|back squat|push jerk|push press|thruster|deadlift|STOH|shoulder to overhead|strict press|bench press|wall ?ball|medball|sled|farmer|lest[ée]/i;
  const SANS = /burpee|step over|z press léger|box jump|^renfo|^\d+ ateliers/i;
  const HALTERE = /\b2?(DB|KB)\b/i;
  const DEUX = /\b2 ?(DB|KB)\b|double (db|dumbbell)|par main|floor press|farmer/i;
  const CHOIX = /\bDB\b.*(thruster|lunge|floor press|clean & jerk|clean|press)|(thruster|lunge).*\bDB\b/i;

  function nom(s) {
    let n = s.replace(/\([^)]*\)/g, '').replace(/@.*$/, '').replace(/\balt\.?\s*/i, '').replace(/\bavec passe\b|\blestés?\b/i, '').replace(/\s+/g, ' ').trim();
    n = n.replace(/\b(double )?dumbbells?\b/ig, 'DB').replace(/\bdouble (?=db)/i, '').replace(/\b2 ?(?=(DB|KB)\b)/i, '').replace(/\s*:\s*(max)?$/i, '').replace(/\s-\s.*$/, '').replace(/^(wall ball|deadlift|thruster|(?:.* )?cleans?)s$/i, '$1').trim();
    if (/^DL$/i.test(n)) n = 'Deadlift';
    n = n.replace(/(\s)([A-Z])(?=[a-zé]+)/g, (t, e, c) => e + c.toLowerCase());
    if (/^OHS$/i.test(n)) n = 'Overhead squat';
    if (/^STOH$/i.test(n)) n = 'Shoulder to overhead';
    if (/farmer/i.test(n)) n = /one arm|right|left/i.test(n) ? 'Farmer carry un bras' : 'Farmer carry';
    if (/^walking lunge db$|^db lunges?$/i.test(n)) n = 'DB walking lunge';
    if (/^walking lunge plate$/i.test(n)) n = 'Walking lunge disque';
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  /* Une ligne de WOD → { t: texte, mv, kg:[haut,bas], reps, dist, n } ; mv absent = rien à noter */
  function ligne(raw) {
    const o = { t: raw.trim() }; let s = o.t, m;
    if ((m = s.match(/^(?:min\s*)?(P?\d)\s*(?::|-(?=\s))\s*(.*)$/i))) s = m[2];
    if ((m = s.match(/@\s*(\d+)\s*%?(?:\s*(?:à|to|-|\/|->)\s*(\d+))?\s*%/i))) { o.pct = +m[1]; if (m[2]) o.pct2 = +m[2]; const b = s.match(/%\s*du\s*(\d+)\s*RM/i); if (b) o.base = +b[1]; }
    else if ((m = s.match(/@\s*(?:(\d)\s*x\s*)?(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?\s*(cm|kg)?/i)) && !/cm/i.test(m[4] || '')) { o.kg = [num(m[2]), num(m[3] || m[2])]; if (m[1]) o.n = +m[1]; }
    let q = s.replace(/@.*$/, '').trim(); if (o.kg && !q) { o.seule = true; return o; }
    if ((m = q.match(/^(\d+)\s*m\s+(.*)$/))) { o.dist = +m[1]; q = m[2]; }
    else if ((m = q.match(/^(\d+)\s*sec\b\s*(.*)$/))) { o.sec = +m[1]; q = m[2]; }
    else if ((m = q.match(/^(\d+)(?:\/\d+)?\s+(cals?\b.*)$/i))) { q = m[2]; o.cal = +m[1]; }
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
    const L = lignes(t), plein = L.filter(Boolean); if (!plein.some(l => /[a-z]/i.test(l))) return null;
    const f = { type: 'force', test: /\bTEST\b/i.test(plein[0]), lignes: [], sets: 1 };
    let m = t.match(/x\s*(\d+)\s*(?:sets?|tours)\b/i) || t.match(/every[^\n]*x\s*(\d+)/i) || t.match(/^(\d+)\s*sets?\b/im) || t.match(/^emom\s*(\d+)/im); if (m) f.sets = +m[1];
    f.titre = (plein.find(l => !ENTETE.test(l) && !/^[\d(\/@+-]|^(every|emom|amrap|rest)\b/i.test(l)) || plein[0]).replace(/\s*-\s*TEST$/, '').replace(/\s+\d\/\d$/, '');
    f.circuit = /^renfo/i.test(plein[0]);
    let avant = f.titre, prec = null;
    L.forEach((l, i) => {
      let o = { t: l };
      if (!l) { f.lignes.push(o); return; }
      if ((m = l.match(/^(\d+)\s*RM\s+(?!en\b|du\b|\d)([a-z].{3,})$/i))) { o.mv = nom(m[2]); o.rm = +m[1]; o.reps = +m[1]; o.n = 1; o.unite = 'barre'; }
      else if ((m = l.match(/^(\d+)\s*RM\b/i))) { o.mv = nom(avant); o.rm = +m[1]; o.reps = +m[1]; o.n = 1; o.unite = 'barre'; }
      else if ((m = l.match(/^\d+x\s+max\s+(.*)$/i))) { o.mv = nom(m[1]); o.max = true; }
      else if (f.circuit && /^\d\s*:/.test(l)) { o = ligne(l); if (o.mv) o.tours = f.sets; }
      else if (!f.circuit && /^@/.test(l) && prec && !prec.pct && !prec.kg) { const p = ligne(l); if (p.pct) { prec.pct = p.pct; prec.pct2 = p.pct2; prec.base = p.base; } }
      else if (!f.circuit && (m = l.match(/^(\d+)\s*x\s*(\d+)\b(?!\s*(?:m|sec|-|km))\s*(.*)$/i))) { const p = ligne(l); f.sets = +m[1]; o = { t: l, mv: nom(f.titre), reps: +m[2], n: 1, unite: 'barre' }; if (p.pct) { o.pct = p.pct; o.pct2 = p.pct2; o.base = p.base; } }
      else if (!f.circuit && (m = l.match(/^(\d+)\s+(.+)$/)) && !/ateliers|pers\b|^\d+\s*sets?\b/i.test(l)) {
        const p = ligne(l), generique = /^(reps?|répétitions)\b/i.test(m[2]);
        if (p.pct || p.kg || /lest/i.test(l) || (p.mv && plein.some(x => /^@\s*\d.*%/.test(x))) || (generique && f.titre !== plein[0] && CHARGE.test(f.titre))) { o = p; o.mv = generique ? nom(f.titre) : (p.mv || nom(m[2])); o.reps = +m[1]; o.n = o.n || 1; o.unite = o.unite || 'barre'; if (/lest/i.test(l)) { o.lest = true; o.unite = 'lest'; } }
      }
      const p0 = f.lignes[i - 1];
      if (o.mv && /\bgauche$/i.test(o.mv) && p0?.mv && /\bdroite$/i.test(p0.mv)) { p0.mv = p0.mv.replace(/\s*droite$/i, ''); p0.cotes = 2; delete o.mv; }
      if (o.pct && !o.base && /du\s*RM/i.test(l)) { const x = f.lignes.find(y => y.rm); if (x) o.base = x.rm; }
      if (o.mv) prec = o;
      if (/[a-z]{4}/i.test(l) && !/^(test|puis|every)\b/i.test(l)) avant = l;
      f.lignes.push(o);
    });
    if (ENTETE.test(f.titre)) f.titre = (f.lignes.find(o => o.mv) || {}).mv || f.titre;
    return f;
  }

  function lireWod(t, hyrox) {
    const L = lignes(t); if (!L.some(Boolean)) return null;
    const w = { type: 'wod', secs: [] }, tout = L.join('\n');
    let m = tout.match(/^Benchmark\s*-\s*(.+)$/im); if (m) w.ref = m[1].trim();
    else if ((m = tout.match(/^(?:WOD\s*-|For time\s*:)\s*(.+)$/im)) && REFS.test(m[1].trim())) w.ref = m[1].trim();
    if ((m = tout.match(/Cap\s*:?\s*(\d+)\s*'/i))) w.cap = +m[1];
    if ((m = tout.match(/^WORKOUT\s*-\s*(.+)$/m))) w.nom = m[1].trim();
    const equipe = /teams?\s*2/i.test(tout), libre = /partage libre/i.test(tout), chacun = /chacun/i.test(tout), ggAmrap = /^(\d+\s*x\s*)?AMRAP/i.test(L[0]);
    const tete = [], blocs = []; let cur = null;
    L.forEach(l => { const s = l.match(/^([A-Z])\)\s*(.*)$/); if (s) { cur = { cle: s[1], titre: s[2], l: [] }; blocs.push(cur); } else if (cur) cur.l.push(l); else tete.push(l); });
    const fixe = s => { let r; if ((r = s.match(/^(\d+)\s*Rounds\b/im)) || (r = s.match(/x\s*(\d+)\s*(?:Rounds|sets)\b/i)) || (r = s.match(/\((\d+)\s*tours\)/i))) return +r[1]; return null; };
    const faire = (cle, titre, ls, global) => {
      const corps = [titre, ...ls].join('\n'), s = { cle, titre, lignes: [], tours: fixe(corps) };
      const sch = ls.find(l => /^\d+(\s*-\s*\d+)+$/.test(l)); if (sch) s.schema = sch.split('-').reduce((a, b) => a + +b, 0);
      const em = !s.tours && corps.match(/\bEMOM\s*(\d+)/i), nb = ls.filter(l => /^(?:min\s*)?\d\s*:/i.test(l)).length || 1;
      if (em && em[1] % nb === 0) s.tours = em[1] / nb;
      let r;
      if (/\bAMRAP\b|\bmax rounds?\b/i.test(corps) || (!global && ggAmrap)) s.score = { type: 'tours', l: chacun ? 'Tes tours à toi' : 'Tours complets' };
      else if ((r = corps.match(/Score\s*=\s*(.+)/i))) s.score = /lent|temps/i.test(r[1]) ? { type: 'temps', l: r[1].charAt(0).toUpperCase() + r[1].slice(1).replace('le + lent', 'le plus lent') } : { type: 'nombre', l: r[1].charAt(0).toUpperCase() + r[1].slice(1) };
      else if (/for time/i.test(corps)) s.score = { type: 'temps', l: 'Ton temps', cap: w.cap };
      else if (w.cap && s.tours && !/emom|every/i.test(corps)) s.score = { type: 'temps', l: 'Ton temps', cap: w.cap };
      else if (/max distance/i.test(corps)) s.score = { type: 'nombre', l: 'Distance' };
      let cx = null, last = null;
      ls.forEach((l, i) => {
        if (!l) { cx = null; s.lignes.push({ t: '' }); return; }
        let o = { t: l };
        if (/^\(partage\)$/i.test(l)) { const p = s.lignes[s.lignes.length - 1]; if (p && p.mv) p.moitie = true; }
        else if ((r = l.match(/^\d+\s+complexe/i))) { o = Object.assign(ligne(l), { mv: 'Complexe', reps: 0, n: 1, unite: 'barre' }); cx = o; }
        else if (cx) { const p = ligne(l); if (p.reps) { cx.reps += p.reps; cx.detail = (cx.detail || []).concat(nom(l.replace(/^\d+\s+/, ''))); } }
        else if (!/^(score|cap|objectif|charges?\b|option|wod\b|h\s*:|f\s*:|hommes?\b|femmes?\b|rest\b|irt\b|every|emom|amrap|\d+\s*x?\s*amrap|for time|teams|benchmark|workout|sprint|monter|barre lourde|switch|départ|puis|p\d\s*:\s*travaille)/i.test(l) && !/rounds\b|stations?\s*:|ateliers|groupes de|vagues|pers \//i.test(l)) {
          o = ligne(l);
          if (o.mv) {
            if (o.reps == null && s.schema && !o.dist) o.reps = s.schema;
            if (libre) o.moitie = true;
            if (equipe && !libre && !chacun && !s.score?.type.startsWith('tours')) o.libre = true;
            if (hyrox && !s.tours && s.score?.type !== 'tours' && s.score?.type !== 'temps') o.libre = true;
            if (!o.kg && last && last.unite === o.unite) { o.kg = last.kg; o.herite = true; }
            if (o.kg) last = o;
          }
        }
        s.lignes.push(o);
      });
      /* Une charge écrite une seule fois pour tout le bloc : « Charges : 24/16kg » ou « @22/15kg » seul sur sa ligne */
      const g = ls.map(l => l.match(/^charges?\s*:/i) ? ligne('@' + l.replace(/^charges?\s*:\s*@?/i, '')) : ligne(l)).find(o => o.seule);
      if (g) s.lignes.forEach(o => { if (o.mv && !o.pct && (!o.kg || o.herite)) { o.kg = g.kg; if (g.n && g.n > 1) o.n = g.n; } });
      if (cx = s.lignes.find(o => o.detail)) cx.mv = 'Complexe ' + cx.detail.map(x => x.toLowerCase()).join(' + ');
      return s;
    };
    if (blocs.length) { const g = faire('', '', tete, true); g.score = null; if (tete.some(Boolean)) w.secs.push(g); blocs.forEach(b => w.secs.push(faire(b.cle, b.titre, b.l))); }
    else w.secs.push(faire('', '', L, true));
    /* Titre court */
    const h = (L.find(l => l && !ENTETE.test(l)) || '').replace(/^WOD\s*-\s*/i, ''); w.titre = w.ref ? w.ref : w.nom || (/^for time/i.test(h) || /^every/i.test(h) || /amrap|emom|rounds/i.test(h) ? h : /^[^\d@].{2,28}$/.test(h) && /^WOD\s*-/im.test(tout) ? h : 'WOD');
    return w;
  }
  const API = { pourSexe, ligne, lireForce, lireWod, nom };
  if (typeof module !== 'undefined') module.exports = API; else root.Lecture = API;
})(this);

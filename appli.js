/* Carnet Feelgood : la séance du jour, mes charges, mes trophées. Tout reste sur le téléphone. */
{
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nombre = s => { const v = parseFloat(String(s ?? '').replace(',', '.').replace(/\s/g, '')); return isFinite(v) && v >= 0 ? v : null; };
const fr = (n, d = 1) => (+n).toLocaleString('fr-FR', { maximumFractionDigits: d });
const kgT = n => fr(n) + '\u00a0kg';
const tonnes = n => n >= 10000 ? fr(n / 1000) + '\u00a0t' : fr(n, 0) + '\u00a0kg';
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jour = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const dateFr = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => jour(s).toLocaleDateString('fr-FR', o);
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const lundi = s => { const d = jour(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };

/* ---------- Mémoire du téléphone ---------- */
const CLE = 'carnet-feelgood';
const neuf = () => ({ v: 1, ref: null, seances: {}, max: {}, histo: {}, choix: {}, recup: {}, brouillons: {} });
let DB = neuf(), memoire = true;
try { DB = Object.assign(neuf(), JSON.parse(localStorage.getItem(CLE) || '{}')); } catch (e) { memoire = false; }
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(DB)); memoire = true; } catch (e) { memoire = false; } };
let ditT; const dire = t => { $('#dit').textContent = t; clearTimeout(ditT); ditT = setTimeout(() => { $('#dit').textContent = ''; }, 3200); };

/* ---------- Programme ---------- */
let PROG = { semaines: [] }, etat = 'attente';
const chargerProg = async () => {
  try { const c = localStorage.getItem(CLE + '-prog'); if (c) { PROG = JSON.parse(c); etat = 'ok'; } } catch (e) {}
  if (etat === 'ok') { choisirJour(); dessiner(); }
  try {
    const r = await fetch('programme.json', { cache: 'no-cache' }); if (!r.ok) throw 0;
    const p = await r.json(), avant = JSON.stringify(PROG); if (!Array.isArray(p.semaines)) throw 0;
    const d0 = p.semaines[0]?.jours[0]?.d || '9'; p.semaines = [...PROG.semaines.filter(s => s.jours[s.jours.length - 1].d < d0), ...p.semaines]; PROG = p; etat = 'ok'; try { localStorage.setItem(CLE + '-prog', JSON.stringify(p)); } catch (e) {}
    if (JSON.stringify(p) !== avant) { if (!date) choisirJour(); if (!document.activeElement || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) dessiner(); }
  } catch (e) { if (etat !== 'ok') { etat = 'erreur'; dessiner(); } }
};
let ecran = 'semaine', date = null, sem = 0, segment = 'mv';
const toutes = () => PROG.semaines.flatMap(s => s.jours);
const seance = d => toutes().find(j => j.d === d) || DB.seances[d]?.src;
const semaineDe = d => PROG.semaines.findIndex(s => s.jours.some(j => j.d === d));
/* Une séance n'apparaît que le jour même : avant, l'appli n'en montre rien, pas même le titre. */
const visible = d => d <= iso(new Date()) || !!DB.seances[d];
const semCourante = () => { const l = lundi(iso(new Date())), i = PROG.semaines.findIndex(s => lundi(s.jours[0].d) >= l); return i < 0 ? PROG.semaines.length - 1 : i; };
const pris = d => !!(DB.choix[d] || DB.seances[d]);
const mesJours = i => (PROG.semaines[i]?.jours || []).filter(j => pris(j.d));
const ouverte = i => { const c = semCourante(); return i >= 0 && (i === c || i === c - 1 || (i < c && mesJours(i).length > 0)); };
const voisine = k => { let i = sem + k; while (i >= 0 && i < PROG.semaines.length) { if (ouverte(i)) return i; i += k; } return null; };
const choisirJour = () => { sem = Math.max(0, semCourante()); };

/* ---------- Max et conseils de charge ---------- */
/* Moyenne Epley / Brzycki, la même que dans PAO. */
const facteur = n => n <= 1 ? 1 : ((1 + n / 30) + 1 / (1.0278 - 0.0278 * n)) / 2;
const listeSeances = () => Object.entries(DB.seances).map(([id, s]) => ({ id, ...s })).sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
const recordNote = mv => { const k = Object.keys(DB.max).find(x => x.toLowerCase() === mv.toLowerCase()), m = k && DB.max[k]; return m ? { k: m.k || m.kg, r: m.r || 1, kg: m.kg, d: m.d, d0: m.d0 || m.d } : null; };
/* Chaque changement de record est daté (ap : noté après la séance du jour) : le mettre à jour n'efface pas le record battu avant, ni son trophée. */
const histoDe = mv => { const k = Object.keys(DB.histo).find(x => x.toLowerCase() === mv.toLowerCase()); return k && DB.histo[k]; };
const dater = (mv, k) => {
  const a = iso(new Date()), ap = Object.values(DB.seances).some(s => s.d === a) ? 1 : 0, m = recordNote(mv);
  const h = histoDe(mv) || (DB.histo[mv] = m ? [{ d: m.d0, k: m.k }] : []), i = h.findIndex(e => e.d === a && (e.ap || 0) === ap);
  if (i >= 0) h.splice(i, 1); if (k) h.push({ d: a, k, ap });
};
const recordAvant = (mv, d) => { const m = recordNote(mv), h = histoDe(mv); return Math.max(0, ...(h?.length ? h : [{ d: m.d0, k: m.k }]).filter(e => e.d < d || (e.d === d && !e.ap)).map(e => Math.min(e.k, m.k))); };
const noterRecord = (mv, k, r) => { const c = Object.keys(DB.max).find(x => x.toLowerCase() === mv.toLowerCase()) || mv, a = iso(new Date()); dater(c, k); if (!k) delete DB.max[c]; else { r = Math.min(Math.max(Math.round(r) || 1, 1), 10); DB.max[c] = { k, r, kg: k * facteur(r), d: a, d0: DB.max[c]?.d0 || DB.max[c]?.d || a }; } garder(); };
const maxDe = (mv, avant) => {
  let r = null; const m = recordNote(mv); if (m) r = { kg: m.kg, d: m.d, src: 'max' };
  listeSeances().forEach(s => { if (avant && s.d >= avant) return; s.w.forEach(w => { if (w.mv === mv && w.rm && w.top && (!r || s.d >= r.d)) r = { kg: w.top * facteur(w.rm), d: s.d, src: 'test' }; }); });
  return r;
};
const derniere = (mv, avant, ok) => { let r = null; listeSeances().forEach(s => { if (avant && s.d >= avant) return; s.w.forEach(w => { if (w.mv === mv && w.top && !w.wod && ok(w)) r = { ...w, d: s.d }; }); }); return r; };
/* La salle a des petits disques : calcul au kilo près, arrondi à 2,5 kg proposé en plus. */
const arrondi = k => Math.round(k), rond = k => Math.round(k / 2.5) * 2.5;
const puceRond = (v, k) => v && rond(v) !== v ? `<button class="puce" data-a="mettre" data-k="${k}k" data-v="${rond(v)}">Arrondir à ${kgT(rond(v))}</button>` : '';
const conseil = (o, d) => {
  if (o.rm) { const x = derniere(o.mv, d, () => true); return x ? { t: `Ton dernier travail : ${kgT(x.top)}${x.par ? ' × ' + x.par : ''}` } : null; }
  const der = derniere(o.mv, d, w => o.pct ? w.pct : !w.rm), m = maxDe(o.mv, d); let kg = null, t = '';
  if (o.pct && m) { const b = o.base ? m.kg / facteur(o.base) : m.kg; kg = arrondi(b * o.pct / 100); return { kg, kg2: o.pct2 > o.pct ? arrondi(b * o.pct2 / 100) : null, src: 'max', t: `${o.pct}${o.pct2 > o.pct ? ' à ' + o.pct2 : ''} % de ton record` }; }
  if (o.pct && der && der.pct) { kg = arrondi(der.top / der.pct * o.pct); t = `La dernière fois : ${kgT(der.top)} à ${der.pct} %. Aujourd’hui, ça ferait ${kgT(kg)}`; }
  else if (der) { kg = der.top; t = `La dernière fois : ${kgT(der.top)}`; }
  return kg ? { kg, t } : null;
};

/* ---------- Saisie ---------- */
const empreinte = j => { let h = 0; for (const c of j.force + '|' + j.wod) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
const source = d => DB.seances[d]?.src || seance(d);
const champs = d => { const e = empreinte(source(d)); let f = DB.brouillons[d]; if (!f || f.src !== e) f = DB.brouillons[d] = { ...(DB.seances[d]?.f || {}), src: e }; return f; };
const lire = d => { const j = source(d); return j ? { j, act: Lecture.pourSexe(j.act, DB.ref), force: Lecture.lireForce(Lecture.pourSexe(j.force, DB.ref)), wod: Lecture.lireWod(Lecture.pourSexe(j.wod, DB.ref), j.hyrox) } : null; };
const defN = (o, f, k) => f[k + 'n'] ? +f[k + 'n'] : (o.n || 1);
const toursDe = (sec, f, i) => sec.tours || (sec.score?.type === 'tours' ? nombre(f[`s${i}`]) : sec.score?.type === 'temps' || sec.score?.type === 'nombre' ? 1 : null);
const repsAuto = (o, sec, f, i) => { if (o.reps == null || o.libre) return null; const t = toursDe(sec, f, i); return t == null ? null : Math.round(o.reps * t * (o.moitie ? 0.5 : 1)); };
/* Le texte est déjà lu pour un homme ou une femme : il ne reste qu'une charge. */
const refKg = o => o.kg ? o.kg[0] : refPct(o);
const refPct = o => { const m = o.pct && !o.kg && !o.detail && maxDe(o.mv); return m ? arrondi(m.kg * o.pct / 100) : null; };
/* Force : avec un record noté, la charge du pourcentage s'écrit toute seule. */
const prefForce = (o, d, f, k) => { if (!o.pct || o.rm || o.max || o.tours || f[k + 'x'] === '1') return null; const c = conseil(o, d); return c?.src === 'max' ? c.kg : null; };
/* La charge que la personne a vraiment prise la dernière fois sur ce mouvement : elle choisit elle-même ses variantes. */
const maDerniere = (o, d) => { let r = null; listeSeances().forEach(q => { if (q.d < d) q.w.forEach(w => { if (w.mv === o.mv && w.wod && w.top) r = w.top; }); }); return r && r !== refKg(o) ? r : null; };
const val = (f, k, def) => f[k] !== undefined ? nombre(f[k]) : def;

function calcul(d) {
  const S = lire(d), f = champs(d), w = []; if (!S) return { w, ton: 0 };
  const F = S.force;
  F && F.lignes.forEach((o, i) => {
    if (!o.mv) return; const k = 'f' + i;
    if (o.max) { const r = val(f, k + 'r', null); if (r) w.push({ mv: 'Max ' + o.mv.toLowerCase(), reps: r, maxi: true }); return; }
    const n = defN(o, f, k), sets = (o.tours || (o.rm ? 1 : F.sets)) * (o.cotes || 1);
    let series = []; for (let s = 0; s < sets; s++) { const v = nombre(f[`${k}k${s}`]); if (v) series.push(v); }
    const kg = val(f, k + 'k', f.fait ? prefForce(o, d, f, k) : null); if (!series.length && kg) series = Array(sets).fill(kg); if (!series.length) return;
    const r = val(f, k + 'r', o.tours ? null : o.reps);
    w.push({ mv: o.mv, top: Math.max(...series), n, reps: r ? r * series.length : 0, par: r || null, pct: o.pct || null, rm: o.rm || null, ton: o.lest || !r ? 0 : series.reduce((a, b) => a + b, 0) * r * n });
  });
  S.wod && S.wod.secs.forEach((sec, i) => sec.lignes.forEach((o, j) => {
    if (!o.mv) return; const k = `w${i}_${j}`, kg = val(f, k + 'k', f.fait ? refKg(o) : null); if (!kg) return;
    const n = defN(o, f, k), r = o.dist ? null : val(f, k + 'r', repsAuto(o, sec, f, i));
    w.push({ mv: o.mv, top: kg, n, reps: r || 0, wod: true, ton: o.unite === 'sled' || !r ? 0 : kg * r * n });
  }));
  const scores = []; S.wod && S.wod.secs.forEach((sec, i) => {
    if (!sec.score) return; const t = sec.score.type;
    if (t === 'temps') { const mn = nombre(f[`s${i}`]), s = nombre(f[`s${i}s`]) || 0, c = f[`s${i}c`]; if (c) scores.push({ t, cap: sec.score.cap, l: sec.score.l }); else if (mn != null || s) scores.push({ t, v: (mn || 0) * 60 + s, l: sec.score.l }); }
    else { const v = nombre(f[`s${i}`]), r = nombre(f[`s${i}s`]) || 0; if (v != null || r) scores.push({ t, v: v || 0, r, l: sec.score.l, c: sec.cle }); }
  });
  return { w, ton: w.reduce((a, x) => a + (x.ton || 0), 0), scores, S };
}
const scoreTxt = s => s.t === 'temps' ? (s.cap ? `cap ${s.cap}\u00a0min atteint` : `${Math.floor(s.v / 60)}:${String(s.v % 60).padStart(2, '0')}`) : s.t === 'tours' ? `${fr(s.v)} tour${s.v > 1 ? 's' : ''}${s.r ? ` + ${s.r}` : ''}` : `${fr(s.v)} ${/total/i.test(s.l) ? s.l.replace(/total\s*/i, '') : /distance/i.test(s.l) ? 'm' : ''}`;
const titreJour = S => S.j.hyrox ? 'HYROX' : S.force ? S.force.titre : S.wod?.titre || 'Séance';
const sousTitre = S => S.j.hyrox ? S.wod?.nom || '' : (S.force?.test ? 'Jour de test, puis ' : S.force ? 'Puis ' : '') + (S.wod?.ref ? `le WOD de référence ${S.wod.ref}` : S.wod?.titre || '');

/* ---------- Trophées ---------- */
/* Poids repris de PAO, où chaque source est listée. */
const OBJ = [['🦍', 'gorille', 169, 'un', 'gorilles'], ['🎹', 'piano de concert', 480, 'un', 'pianos de concert'], ['🚗', 'Renault Clio', 1202, 'une', 'Renault Clio'], ['🐘', 'éléphant', 5000, 'un', 'éléphants'], ['🦖', 'T. rex', 7000, 'un', 'T. rex'], ['🚌', 'bus', 12190, 'un', 'bus'], ['🚛', 'camion plein', 44000, 'un', 'camions pleins'], ['✈️', 'Airbus A320', 79000, 'un', 'Airbus A320'], ['🐋', 'baleine bleue', 100000, 'une', 'baleines bleues'], ['🗽', 'statue de la Liberté', 254000, 'la', 'statues de la Liberté'], ['🚄', 'TGV', 380000, 'un', 'TGV'], ['🛰️', 'Station spatiale', 419725, 'la', 'Stations spatiales'], ['🚀', 'fusée Ariane 6', 540000, 'une', 'fusées Ariane 6']];
const compare = kg => { const o = [...OBJ].reverse().find(o => o[2] <= kg); if (!o) return `${Math.round(kg / OBJ[0][2] * 100)} % d’un gorille`; const x = kg / o[2]; return x < 1.1 ? `${o[3]} ${o[1]}` : `${fr(x)}\u00a0${Math.round(x * 10) / 10 < 2 ? o[1] : o[4]}`; };
function bilan(L = listeSeances()) {
  const R = { ton: 0, n: 0, rec: [], at: {}, sem: {}, tests: new Set(), refs: {}, refait: 0, mieux: 0, hyrox: 0, simu: 0, jours: new Set() }, best = {};
  const ok = (id, d) => { if (!R.at[id]) R.at[id] = d; };
  L.forEach(s => {
    R.ton += s.ton || 0; OBJ.forEach(o => R.ton >= o[2] && ok('o' + o[1], s.d));
    Object.keys(DB.max).forEach(mv => { const k = recordAvant(mv, s.d); if (k > (best[mv] || 0)) best[mv] = k; });
    const vus = {}; s.w.forEach(w => { const v = w.maxi ? w.reps : w.top; if (v && v > (vus[w.mv]?.v || 0)) vus[w.mv] = { v, maxi: w.maxi }; });
    Object.entries(vus).forEach(([mv, { v, maxi }]) => { if (best[mv] && v > best[mv]) R.rec.push({ mv, v, de: best[mv], d: s.d, id: s.id, maxi }); if (!best[mv] || v > best[mv]) best[mv] = v; });
    [1, 5, 10, 25, 50].forEach(n => R.rec.length >= n && ok('r' + n, s.d));
    if (s.libre) return;
    R.n++; [1, 5, 10, 25, 50, 100, 150].forEach(n => R.n >= n && ok('n' + n, s.d));
    const l = lundi(s.d); R.sem[l] = (R.sem[l] || 0) + 1;
    const deux = Object.values(R.sem).filter(n => n >= 2).length; [4, 10, 20, 40].forEach(n => deux >= n && ok('s' + n, s.d));
    const suite = [0, 7, 14, 21].every(k => { const x = jour(l); x.setDate(x.getDate() - k); return R.sem[iso(x)]; }); if (suite) ok('suite', s.d);
    R.jours.add(jour(s.d).getDay()); if ([1, 2, 3, 4, 5].every(x => R.jours.has(x))) ok('tour', s.d);
    s.w.forEach(w => { if (w.rm) R.tests.add(w.mv); }); if (R.tests.size >= 1) ok('t1', s.d); if (R.tests.size >= 3) ok('t3', s.d);
    if (s.hyrox) { R.hyrox++; ok('h1', s.d); if (R.hyrox >= 10) ok('h10', s.d); if (/simulation/i.test(s.nom || '')) ok('simu', s.d); }
    if (s.ref && s.scores?.length) {
      ok('ref1', s.d); const c = s.scores[0], p = R.refs[s.ref], pt = c.t === 'temps' ? (c.cap ? -1e6 : -c.v) : c.v * 1000 + (c.r || 0);
      if (p != null) { ok('ref2', s.d); if (pt > p) ok('ref3', s.d); } R.refs[s.ref] = Math.max(p ?? -Infinity, pt);
    }
  });
  const rep = Object.keys(DB.recup).filter(d => !DB.seances[d]).sort(), parSem = {};
  rep.forEach((d, i) => { [1, 5, 15, 30, 60].forEach(n => i + 1 === n && ok('p' + n, d)); const l = lundi(d); parSem[l] = (parSem[l] || 0) + 1; });
  const eq = Object.keys(parSem).filter(l => parSem[l] >= 2 && R.sem[l] >= 2).sort(); [1, 4, 12].forEach(n => eq[n - 1] && ok('e' + n, eq[n - 1]));
  R.rep = rep.length; R.best = best; return R;
}
const TROPHEES = [
  ['Tonnage', 'Tous tes kilos additionnés', OBJ.map(o => ['o' + o[1], o[0], cap1(`${o[3]} ${o[1]}`), tonnes(o[2])])],
  ['Séances', '', [[1, 'Première séance'], [5, 'Lancé'], [10, 'Habitué'], [25, 'Pilier'], [50, 'Incontournable'], [100, 'Centenaire'], [150, 'Légende']].map(([n, t]) => ['n' + n, n, t, `${n} séance${n > 1 ? 's' : ''}`]).concat([['tour', '5/5', 'Tour de la semaine', 'Au moins une séance de chaque jour, du lundi au vendredi']])],
  ['Records', 'Une charge plus lourde que toutes les précédentes', [[1, 'Premier record'], [5, 'En progrès'], [10, 'Sur la lancée'], [25, 'Machine'], [50, 'Hors norme']].map(([n, t]) => ['r' + n, n, t, `${n} record${n > 1 ? 's' : ''}`])],
  ['Régularité', 'Une pause ne fait rien perdre', [['suite', '4', 'Un mois plein', '4 semaines de suite avec une séance'], ...[4, 10, 20, 40].map(n => ['s' + n, '×' + n, `${n} semaines à deux`, `${n} semaines avec 2 séances ou plus, pas forcément de suite`])]],
  ['Récup', 'Le repos compte aussi', [...[[1, 'Premier repos'], [5, 'Bonne pioche'], [15, 'Batteries pleines'], [30, 'Maître du repos'], [60, 'Zen']].map(([n, t]) => ['p' + n, n, t, `${n} jour${n > 1 ? 's' : ''} de récup noté${n > 1 ? 's' : ''}`]), ...[[1, 'Semaine équilibrée'], [4, 'Bel équilibre'], [12, 'Équilibriste']].map(([n, t]) => ['e' + n, n + ' = ' + n, t, `${n} semaine${n > 1 ? 's' : ''} avec 2 séances et 2 jours de récup ou plus`])]],
  ['Tests et références', '', [['t1', '3RM', 'Premier test', 'Un 3RM noté'], ['t3', '3×', 'Trio de force', '3RM noté sur 3 mouvements'], ['ref1', 'WOD', 'WOD de référence', 'Un premier score, comme sur GRACE'], ['ref2', '2e', 'La revanche', 'Le même WOD de référence refait'], ['ref3', '+', 'Mieux qu’avant', 'Un WOD de référence amélioré'], ['h1', 'H', 'Premier HYROX', 'Une séance du jeudi'], ['simu', 'H8', 'Simulation bouclée', 'Une simulation HYROX'], ['h10', 'H10', 'Hybride', '10 séances HYROX']]],
];

/* ---------- Écrans ---------- */
const LOGO = $('#tete .haut').innerHTML;
const ROUE = '<button class="rond" data-a="reglages" aria-label="Réglages"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button>';
const tete = h => { $('#tete .in').innerHTML = `<div class="haut">${LOGO}${ROUE}</div>${h}`; };
const ICO = { semaine: '<path d="M2 12h20M6 7v10M3.5 9v6M18 7v10M20.500 9v6"/>', charges: '<path d="M4 20V13M10 20V9M16 20V5M22 20H2"/>', trophees: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 5 4 5M16 6h4c0 3-1.500 5-4 5M12 14v4M8 20h8"/>' };
const nav = () => { $('#nav').innerHTML = [['semaine', 'Séances'], ['charges', 'Mes charges'], ['trophees', 'Trophées']].map(([k, t]) => `<button data-a="aller" data-v="${k}" ${(ecran === k || (k === 'semaine' && /plan|noter/.test(ecran)) || (k === 'charges' && ecran === 'records')) ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>${t}</button>`).join(''); };

const inp = (k, v, ph, mode = 'decimal') => `<input id="c-${k}" data-k="${k}" inputmode="${mode}" autocomplete="off" value="${esc(v ?? '')}" placeholder="${esc(ph ?? '')}">`;
const jourC = d => cap1(dateFr(d, { weekday: 'long' }));
const ligneP = (g, d = '') => !g ? '<div class="l sep"></div>' : `<div class="l${/^cap\s*:?\s*\d/i.test(g) ? ' cap' : ''}"><span>${esc(g)}</span>${d ? `<b>${d}</b>` : ''}</div>`;
const sansRef = t => t.replace(/\s*@\s*(\d\s*x\s*)?\d+(?:[.,]\d+)?(?![\d.,]*\s*(?:%|cm|à|to|-))\s*(kg)?/i, '');
const nBt = (o, f, k) => { if (!o.choix) return ''; const n = defN(o, f, k); return `<button class="mini" data-a="deux" data-k="${k}n" data-v="${n === 2 ? 1 : 2}">${n} haltère${n > 1 ? 's' : ''}, changer</button>`; };

/* 1. La semaine : on touche une séance pour l'ouvrir */
const lendemain = (d, n) => { const x = jour(d); x.setDate(x.getDate() + n); return iso(x); };
const suiteJours = () => { const E = new Set(listeSeances().map(s => s.d)); let d = iso(new Date()), n = 0; if (!E.has(d)) d = lendemain(d, -1); while (E.has(d)) { n++; d = lendemain(d, -1); } return n; };
function rappel() {
  const a = iso(new Date()), n = suiteJours(), oubli = Object.keys(DB.choix).filter(d => d < a && d >= lendemain(a, -7) && !DB.seances[d] && !DB.recup[d] && source(d)).sort().pop();
  if (DB.recup[a]) return `<div class="mot"><b>Jour de récup</b><p>Bien joué, c’est noté.</p><button class="mini" data-a="recup" data-v="${a}">Annuler</button></div>`;
  if (n >= 3 && !DB.seances[a]) return `<div class="mot"><b>${n} jours de suite</b><p>Et si tu soufflais aujourd’hui ?</p><button class="bt" data-a="recup" data-v="${a}">Je prends ma récup</button></div>`;
  if (n >= 3) return `<div class="mot"><b>${n} jours de suite</b><p>Pense à une journée de récup demain.</p></div>`;
  if (oubli) return `<div class="mot"><b>${jourC(oubli)}, tu y étais ?</b><p>${esc(titreJour(lire(oubli)))} : tes charges ne sont pas notées.</p><div class="paire"><button class="bt" data-a="noterJour" data-v="${oubli}">Noter</button><button class="bt vide" data-a="pasVenu" data-v="${oubli}">Je n’y étais pas</button></div></div>`;
  return '';
}
function eSemaine() {
  if (!PROG.semaines.length) {
    tete('<div class="tete"><h1>Ma semaine</h1></div>');
    return `<div class="vide-bloc"><h2>${etat === 'erreur' ? 'Programme introuvable' : 'Chargement'}</h2><p>${etat === 'erreur' ? 'Vérifie ta connexion, puis réessaie. Tes charges sont toujours là.' : 'Les séances de la salle arrivent.'}</p>${etat === 'erreur' ? '<button class="bt vide" data-a="recharger">Réessayer</button>' : ''}</div>`;
  }
  const s = PROG.semaines[sem], a = iso(new Date()), passee = sem < semCourante(), l = passee ? lundi(s.jours[0].d) : lundi(a), av = voisine(-1), ap = voisine(1);
  tete(`<div class="sem"><button data-a="sem" data-v="${av}" aria-label="Semaine précédente" ${av == null ? 'disabled' : ''}>‹</button><div><b>${passee ? 'Semaine passée' : 'Cette semaine'}</b></div><button data-a="sem" data-v="${ap}" aria-label="Semaine suivante" ${ap == null ? 'disabled' : ''}>›</button></div>
   <div class="tete"><h1>${passee ? 'Semaine du ' + dateFr(l, { day: 'numeric', month: 'long' }) : cap1(dateFr(a))}</h1></div>
   <div class="pts" role="img" aria-label="Séances et repos de la semaine">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = lendemain(l, i); return `<span class="${DB.seances[d] ? 'ok' : DB.recup[d] ? 'zz' : ''} ${d === a ? 'auj' : ''}">${'LMMJVSD'[i]}<i></i></span>`; }).join('')}</div>`);
  const carte = j => { const S = lire(j.d), q = DB.seances[j.d]; return `<button data-a="ouvrir" data-v="${j.d}" class="${q ? 'fait' : ''} ${j.d === a ? 'auj' : ''}"><span>${j.d === a ? 'Aujourd’hui' : jourC(j.d)}</span><strong>${esc(titreJour(S))}</strong><em>${q ? (q.ton ? tonnes(q.ton) + ' soulevés' : 'Séance notée') : esc(j.hyrox ? S.wod?.nom || '' : S.force?.test ? 'Test, puis WOD' : S.force && S.wod ? 'Force, puis WOD' : 'WOD')}</em></button>`; };
  const auj = passee ? null : s.jours.find(j => j.d === a), avant = s.jours.filter(j => j.d !== a && visible(j.d)).reverse(), suite = toutes().find(j => j.d > a);
  const quand = suite && (suite.d === lendemain(a, 1) ? 'demain' : dateFr(suite.d, suite.d <= lendemain(a, 6) ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }));
  const inviter = !Object.keys(DB.max).length && !DB.sansRec ? `<div class="mot"><b>Note tes records</b><p>Les charges en % s’écriront toutes seules dans tes séances.</p><div class="paire"><button class="bt" data-a="aller" data-v="records">Noter</button><button class="bt vide" data-a="sansRec">Plus tard</button></div></div>` : '';
  if (passee) return `<div class="cartes">${avant.map(carte).join('')}</div>`;
  return `${rappel()}${auj ? `<div class="cartes">${carte(auj)}</div>` : `<div class="rien"><h2>Pas de séance aujourd’hui</h2></div>`}
   <p class="petit" style="margin-top:12px">${quand ? `Prochaine séance : ${quand}. Elle s’affiche le jour même.` : 'La suite arrive bientôt.'}</p>
   ${inviter}
   ${avant.length ? `<h2 style="margin-top:30px">Plus tôt cette semaine</h2><div class="cartes" style="margin-top:12px">${avant.map(carte).join('')}</div>` : ''}
   <button class="bt vide" data-a="fRecup" style="margin-top:22px">Noter un jour de récup</button>`;
}

/* 2. Le plan de la séance : on lit, rien à remplir */
function ePlan() {
  const S = lire(date), q = DB.seances[date], a = iso(new Date()), f = champs(date);
  tete(`<button class="retour" data-a="aller" data-v="semaine">‹ Accueil</button><div class="tete"><p>${cap1(dateFr(date))}</p><h1 style="margin-top:4px">${esc(titreJour(S))}</h1></div>`);
  const F = S.force, W = S.wod;
  const vf = F ? F.lignes.map((o, i) => { if (F.test ? /^TEST$/.test(o.t) : i === 0) return ''; const c = o.mv && !o.max && !o.rm ? conseil(o, date) : null; return ligneP(o.t, c ? (c.kg2 && c.kg2 !== c.kg ? fr(c.kg) + ' à ' + kgT(c.kg2) : kgT(c.kg) + (rond(c.kg) !== c.kg ? `<small>ou ${fr(rond(c.kg))}</small>` : '')) : '') + (o.pct && !c ? `<button class="mini" data-a="max" data-v="${esc(o.mv)}">Note ton record au ${esc(o.mv.toLowerCase())} pour voir ta charge</button>` : ''); }).join('') : '';
  const vw = W ? W.secs.map((sec, i) => `${sec.cle ? `<h3 style="margin:18px 0 6px">${sec.cle}. ${esc(sec.titre || (sec.score?.type === 'tours' ? 'AMRAP' : ''))}</h3>` : ''}${sec.lignes.map((o, j) => i === 0 && j === 0 && /^(WORKOUT|Benchmark)/i.test(o.t) ? '' : o.mv && refKg(o) ? ligneP(sansRef(o.t), (o.n === 2 && !o.choix ? '2 × ' : '') + kgT(refKg(o))) : ligneP(o.t)).join('')}`).join('') : '';
  const scores = q?.scores || [];
  return `${q ? `<div class="mot"><b>${q.ton ? tonnes(q.ton) + ' soulevés' : 'Séance notée'}</b>${scores.length ? `<p>${scores.map(x => esc(x.l + ' : ' + scoreTxt(x))).join('<br>')}</p>` : ''}</div>` : ''}
   ${S.act ? `<section style="padding-block:8px"><details><summary>Échauffement</summary><div class="coach" style="padding-bottom:12px">${esc(S.act)}</div></details></section>` : ''}
   ${F ? `<section><h2>${F.test ? 'Test' : 'Force'}</h2><div class="texte">${vf}</div></section>` : ''}
   ${W ? `<section><h2>${S.j.hyrox ? esc(W.nom || 'Workout') : W.ref ? esc(W.ref) : 'WOD'}</h2><div class="texte">${vw}</div></section>` : ''}
   ${q ? '' : `<button class="lien" data-a="pasVenu" data-v="${date}" style="display:block;margin:0 auto">Je n’y étais pas</button>`}
   <div class="bas"><button class="bt" data-a="aller" data-v="noter">${q ? 'Corriger mes charges' : 'Noter mes charges'}</button></div>`;
}

/* 3. Après la séance : seulement les cases utiles */
function eNoter() {
  const S = lire(date), f = champs(date), F = S.force, W = S.wod;
  tete(`<button class="retour" data-a="aller" data-v="plan">‹ La séance</button><div class="tete"><h1>Mes charges</h1><p>${esc(titreJour(S))}, ${dateFr(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>`);
  const col = '<div class="g t"><span></span><span>kg</span><span>reps</span></div>';
  const lf = F ? F.lignes.map((o, i) => {
    if (!o.mv) return ''; const k = 'f' + i;
    if (o.max) return `<div class="g"><label for="c-${k}r">Max ${esc(o.mv.toLowerCase())}</label><span></span>${inp(k + 'r', f[k + 'r'], '', 'numeric')}</div>`;
    const sets = o.tours || (o.rm ? 1 : F.sets), c = conseil(o, date), det = f[k + 'x'] === '1', pf = prefForce(o, date, f, k);
    const rep = o.rm ? `<output>${o.rm}</output>` : inp(k + 'r', f[k + 'r'] ?? o.reps ?? '', o.tours ? '–' : '', 'numeric');
    return `<div class="g"><label for="c-${k}k${det ? 0 : ''}">${esc(o.mv)}<small>${o.rm ? `Ton ${o.rm}RM` : o.tours ? (o.cotes ? `${sets} tours, des 2 côtés` : `${sets} tours`) : `${sets} séries`}${o.lest ? ', lest' : ''}</small></label>${det ? '<span></span>' : inp(k + 'k', f[k + 'k'] ?? (pf ? fr(pf) : ''), c?.kg ? fr(c.kg) : '')}${rep}</div>
     ${det ? `<div class="ser">${Array.from({ length: sets }, (_, s) => `<label>Série ${s + 1}${inp(`${k}k${s}`, f[`${k}k${s}`], f[k + 'k'] || (c?.kg ? fr(c.kg) : ''))}</label>`).join('')}</div>` : ''}
     <div class="sous">${c?.kg && !det && val(f, k + 'k', pf) !== c.kg ? `<button class="puce" data-a="mettre" data-k="${k}k" data-v="${c.kg}">Mettre ${kgT(c.kg)}</button>` : c?.kg && !det ? puceRond(c.kg, k) : ''}${c ? `<span class="petit">${esc(c.t.split('. Aujourd')[0])}</span>` : o.pct ? `<button class="mini" data-a="max" data-v="${esc(o.mv)}">Noter mon record</button>` : ''}${nBt(o, f, k)}${sets > 1 && !o.tours ? `<button class="mini" data-a="detail" data-k="${k}x" data-v="${det ? '' : '1'}">${det ? 'Même charge partout' : 'Charges différentes'}</button>` : ''}</div>`;
  }).join('') : '';
  const lw = W ? W.secs.map((sec, i) => {
    const s = sec.score, rows = sec.lignes.map((o, j) => { if (!o.mv) return ''; const k = `w${i}_${j}`, auto = repsAuto(o, sec, f, i), sansR = o.dist || o.unite === 'sled';
      return `<div class="g"><label for="c-${k}k">${esc(o.mv)}${sansR ? `<small>${o.dist ? o.dist + ' m' : ''}</small>` : o.libre ? '<small>tes reps à toi</small>' : ''}</label>${inp(k + 'k', f[k + 'k'] ?? (refKg(o) != null ? fr(refKg(o)) : ''), '')}${sansR ? '<span></span>' : inp(k + 'r', f[k + 'r'] ?? auto ?? '', '–', 'numeric')}</div>${o.choix || maDerniere(o, date) || (!o.kg && refKg(o)) ? `<div class="sous">${!o.kg && refKg(o) && val(f, k + 'k', refKg(o)) === refKg(o) ? puceRond(refKg(o), k) : ''}${maDerniere(o, date) && nombre(f[k + 'k'] ?? fr(refKg(o) ?? 0)) !== maDerniere(o, date) ? `<button class="puce" data-a="mettre" data-k="${k}k" data-v="${maDerniere(o, date)}">Comme la dernière fois : ${kgT(maDerniere(o, date))}</button>` : ''}${nBt(o, f, k)}</div>` : ''}`; }).join('');
    const sc = !s ? '' : `<div class="score"><h3>${esc(s.l)}</h3><div class="ch">${s.type === 'temps' ? `<label>Minutes${inp(`s${i}`, f[`s${i}`], '', 'numeric')}</label><label>Secondes${inp(`s${i}s`, f[`s${i}s`], '', 'numeric')}</label>` : s.type === 'tours' ? `<label>Tours${inp(`s${i}`, f[`s${i}`], '', 'numeric')}</label><label>+ reps${inp(`s${i}s`, f[`s${i}s`], '0', 'numeric')}</label>` : `<label>${/distance/i.test(s.l) ? 'Mètres' : 'Nombre'}${inp(`s${i}`, f[`s${i}`], '', 'numeric')}</label>`}</div>${s.cap ? `<label class="coche"><input type="checkbox" id="c-s${i}c" data-k="s${i}c" ${f[`s${i}c`] ? 'checked' : ''}>Arrêté au cap (${s.cap} min)</label>` : ''}</div>`;
    if (!rows && !sc) return '';
    return `${sec.cle ? `<h3 style="margin-top:22px">${sec.cle}. ${esc((sec.titre || (s?.type === 'tours' ? 'AMRAP' : '')).replace(/\s*[-(].*$/, ''))}</h3>` : ''}${sc}${rows ? col + rows : ''}`;
  }).join('') : '';
  return `${lf ? `<section><h2>${F.test ? 'Test' : 'Force'}</h2>${col}${lf}</section>` : ''}${lw ? `<section><h2>${S.j.hyrox ? 'HYROX' : W.ref ? esc(W.ref) : 'WOD'}</h2>${W.secs.some(q => q.lignes.some(o => o.mv && refKg(o))) ? '<p class="petit" style="margin:4px 0 0">Charges du coach déjà remplies. Mets la tienne si tu as pris plus léger ou plus lourd.</p>' : ''}${lw}</section>` : ''}
   ${DB.seances[date] ? '<button class="lien" data-a="effacer" style="display:block;margin:0 auto">Effacer cette séance</button>' : ''}
   <div class="bas"><p class="petit" id="total"></p><button class="bt" id="enreg" data-a="enregistrer">Terminé</button></div>`;
}
const totalLive = () => { const p = $('#total'); if (!p) return; const f = champs(date), t = calcul0(date).ton; p.textContent = t ? `${tonnes(t)} soulevés` : 'Laisse vide ce que tu ne veux pas noter.'; };
const calcul0 = d => { const f = champs(d), a = f.fait; f.fait = 1; const r = calcul(d); if (a === undefined) delete f.fait; else f.fait = a; return r; };

const LIFTS = ['Back squat', 'Front squat', 'Overhead squat', 'Deadlift', 'Strict press', 'Push press', 'Bench press', 'Power clean', 'Clean & jerk', 'Power snatch', 'Snatch', 'Thruster'];
function eRecords() {
  tete(`<button class="retour" data-a="aller" data-v="charges">‹ Mes charges</button><div class="tete"><h1>Mes records</h1><p>Les charges en % s’écrivent toutes seules à partir d’ici</p></div>`);
  const L = [...LIFTS, ...Object.keys(DB.max).filter(k => !LIFTS.some(x => x.toLowerCase() === k.toLowerCase()))];
  return `<p style="padding-top:22px">Ta charge la plus lourde, et le nombre de reps. Laisse vide ce que tu ne connais pas.</p><div class="g t"><span></span><span>kg</span><span>reps</span></div>${L.map((mv, i) => { const m = recordNote(mv), x = maxDe(mv); return `<div class="g"><label for="x-${i}k">${esc(mv)}${x?.src === 'test' ? `<small>Dernier test : max estimé ${kgT(Math.round(x.kg))}</small>` : ''}</label><input id="x-${i}k" data-m="${esc(mv)}" inputmode="decimal" autocomplete="off" value="${m ? fr(m.k, 2) : ''}"><input id="x-${i}r" data-m="${esc(mv)}" inputmode="numeric" autocomplete="off" aria-label="Reps au ${esc(mv.toLowerCase())}" value="${m ? m.r : ''}" placeholder="1"></div>`; }).join('')}
   <button class="lien" data-a="max" data-v="" style="margin-top:14px">Ajouter un autre mouvement</button>
   <button class="bt" data-a="aller" data-v="semaine" style="margin-top:14px">Terminé</button><p class="petit" style="margin-top:10px;text-align:center">C’est enregistré au fur et à mesure.</p>`;
}
const mouvements = () => { const M = {}; listeSeances().forEach(s => s.w.forEach(w => { const m = M[w.mv] || (M[w.mv] = { mv: w.mv, maxi: !!w.maxi, h: [] }); if (!w.wod) m.force = 1; m.h.push({ v: w.maxi ? w.reps : w.top, d: s.d, par: w.par, rm: w.rm, pct: w.pct }); })); return Object.values(M).map(m => ({ ...m, best: Math.max(0, ...m.h.map(x => x.v)) }))  .sort((a, b) => (b.force || 0) - (a.force || 0) || b.h.length - a.h.length || a.mv.localeCompare(b.mv)); };
const uV = (m, v) => m.maxi ? fr(v) + '\u00a0reps' : kgT(v);
function eCharges() {
  const M = mouvements(), L = listeSeances().reverse(), R = bilan();
  tete(`<div class="tete"><h1>Mes charges</h1><p>${R.n ? `${R.n} séance${R.n > 1 ? 's' : ''} notée${R.n > 1 ? 's' : ''}, ${R.rec.length} record${R.rec.length > 1 ? 's' : ''}` : 'Ton suivi, mouvement par mouvement'}</p></div>`);
  const rc = `<button class="bt" data-a="aller" data-v="records" style="margin-top:22px">Mes records${Object.keys(DB.max).length ? ` (${Object.keys(DB.max).length})` : ''}</button>`;
  const aj = '<button class="bt vide" data-a="ajouter" style="margin-top:22px">Ajouter une charge</button>';
  if (!M.length) return `${rc}<div class="vide-bloc"><h2>Aucune séance notée</h2><p>Après ta séance, tes charges se rangent ici toutes seules.</p>${aj}</div>`;
  return `${rc}<div class="seg"><button data-a="seg" data-v="mv" aria-pressed="${segment === 'mv'}">Mouvements</button><button data-a="seg" data-v="se" aria-pressed="${segment === 'se'}">Séances</button></div>
  ${segment === 'mv' ? M.map(m => { const der = m.h[m.h.length - 1]; return `<button class="mv" data-a="mouvement" data-v="${esc(m.mv)}"><span><b>${esc(m.mv)}</b><strong>${uV(m, m.best)}</strong></span><span class="petit">${der ? `Dernière fois : ${uV(m, der.v)}, ${dateFr(der.d, { day: 'numeric', month: 'short' })}` : 'Max noté à la main'}</span></button>`; }).join('')
    : L.map(s => `<button class="mv" data-a="${s.libre ? 'supprLibre' : 'ouvrir'}" data-v="${esc(s.id)}"><span><b>${esc(s.titre)}</b><strong>${s.ton ? tonnes(s.ton) : ''}</strong></span><span class="petit">${cap1(dateFr(s.d))}${(s.scores || []).map(x => `, ${esc(scoreTxt(x))}`).join('')}</span></button>`).join('')}${aj}`;
}
function eTrophees() {
  const R = bilan(), nx = OBJ.find(o => o[2] > R.ton), i = OBJ.indexOf(nx), a = i > 0 ? OBJ[i - 1][2] : 0, p = nx ? (R.ton - a) / (nx[2] - a) * 100 : 100, nb = Object.keys(R.at).length, tot = TROPHEES.reduce((x, t) => x + t[2].length, 0);
  tete(`<div class="tete"><div class="gros">${tonnes(R.ton)}</div><p>${R.ton ? `soulevés depuis le début, soit ${esc(compare(R.ton))}` : 'Enregistre une séance pour commencer à compter'}</p>${nx ? `<div class="jauge" role="img" aria-label="${Math.round(p)} % vers ${nx[3]} ${nx[1]}"><i style="width:${Math.max(p, 1.5)}%"></i></div><p>Encore ${tonnes(nx[2] - R.ton)} pour ${esc(nx[3])} ${esc(nx[1])} ${nx[0]}</p>` : ''}</div>`);
  return `<p style="padding-top:22px;font-weight:650">${nb} trophée${nb > 1 ? 's' : ''} sur ${tot}</p>` + TROPHEES.map(([t, n, l]) => `<section style="border:0;padding-bottom:0"><h2>${t}</h2>${n ? `<p class="petit" style="margin-top:4px">${n}</p>` : ''}<div class="tr" style="margin-top:12px">${l.map(([id, e, b, s]) => `<div class="${R.at[id] ? 'ok' : ''}"><em aria-hidden="true">${e}</em><b>${esc(b)}</b><small>${R.at[id] ? 'Gagné le ' + dateFr(R.at[id], { day: 'numeric', month: 'short' }) : esc(s)}</small></div>`).join('')}</div></section>`).join('');
}
const ECRANS = { records: eRecords, semaine: eSemaine, plan: ePlan, noter: eNoter, charges: eCharges, trophees: eTrophees };
function dessiner() {
  if (/plan|noter/.test(ecran) && !(date && source(date) && visible(date))) ecran = 'semaine';
  $('#vue').innerHTML = ECRANS[ecran](); $('#vue').className = 'in ' + ecran;
  nav(); totalLive();
}
/* Le bouton retour du téléphone revient à l'écran d'avant. */
const aller = e => { if (location.hash.slice(1) === e) { ecran = e; dessiner(); scrollTo(0, 0); } else location.hash = e; };
addEventListener('hashchange', () => { const e = location.hash.slice(1) || 'semaine'; if (!ECRANS[e]) return; if (D.open && DB.ref) D.close(); ecran = e; dessiner(); scrollTo(0, 0); });

/* ---------- Fenêtres ---------- */
const D = $('#dlg');
const ouvrir = h => { D.innerHTML = h; if (!D.open) D.showModal(); D.scrollTop = 0; };
const fermer = () => { if (D.open) D.close(); };
const FERMER = '<button class="bt vide" data-a="fermer">Fermer</button>';
D.addEventListener('click', e => { if (e.target === D && DB.ref) fermer(); });
D.addEventListener('cancel', e => { if (!DB.ref) e.preventDefault(); });
const choixRef = () => `<div class="choix">${[['h', 'Homme'], ['b', 'Femme']].map(([v, t]) => `<button data-a="ref" data-v="${v}" aria-pressed="${DB.ref === v}"><strong>${t}</strong></button>`).join('')}</div>`;
const accueil = () => ouvrir(`<div class="dlg"><h2>Bienvenue dans ton carnet</h2><p>La séance de la salle s’affiche ici le jour même. Après, tu notes tes charges : le carnet garde tes records et te donne tes trophées.</p><p>Pour afficher les bonnes charges, tu es :</p>${choixRef()}<p class="petit">Tes charges restent sur ce téléphone. La salle ne les voit pas.</p></div>`);
const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone, cadre = window.top !== window;
let invite = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; });
const reglages = () => ouvrir(`<div class="dlg"><h2>Réglages</h2><p>Afficher les charges pour :</p>${choixRef()}
  ${installee || cadre ? '' : `<h3 style="margin-top:26px">Mettre le carnet sur mon écran d’accueil</h3>${invite ? '<button class="bt" data-a="installer">Installer le carnet</button>' : '<p>iPhone : ouvre cette page dans Safari, touche Partager, puis « Sur l’écran d’accueil ».<br>Android : ouvre-la dans Chrome, menu ⋮, puis « Installer l’application ».</p>'}`}
  <h3 style="margin-top:26px">Sauvegarde</h3><p>Tes données sont seulement sur ce téléphone. Garde une copie avant d’en changer.</p>
  ${cadre ? '' : '<button class="bt" data-a="fichier">Enregistrer un fichier de sauvegarde</button>'}<button class="bt vide" data-a="copier">Copier ma sauvegarde</button><button class="bt vide" data-a="restaurer">Reprendre une sauvegarde</button>
  ${memoire ? '' : '<p><b>Ce navigateur bloque la mémoire :</b> tes charges seront perdues à la fermeture. Sors de la navigation privée.</p>'}
  <button class="lien" data-a="toutEffacer">Tout effacer</button>${FERMER}</div>`);
const fMax = mv => { const m = mv ? recordNote(mv) : null; ouvrir(`<div class="dlg"><h2>${mv ? `Mon record au ${esc(mv.toLowerCase())}` : 'Un autre record'}</h2>${mv ? '' : '<label>Mouvement<input id="m-mv" autocomplete="off"></label>'}<div class="paire"><label>Charge (kg)<input id="m-kg" inputmode="decimal" autocomplete="off" value="${m ? fr(m.k, 2) : ''}"></label><label>Reps<input id="m-r" inputmode="numeric" autocomplete="off" value="${m ? m.r : 1}"></label></div><button class="bt" data-a="garderMax" data-v="${esc(mv)}">Enregistrer mon record</button>${FERMER}</div>`); };
const fMouvement = mv => {
  const m = mouvements().find(x => x.mv === mv), mx = maxDe(mv), h = m.h.slice(-12).reverse();
  ouvrir(`<div class="dlg"><h2>${esc(mv)}</h2>${m.best ? `<p>Ta meilleure ${m.maxi ? 'série' : 'charge'} : <b>${uV(m, m.best)}</b></p>` : ''}<div>${h.map(x => `<div class="barre"><span class="petit">${dateFr(x.d, { day: 'numeric', month: 'short' })}</span><i style="width:${m.best ? x.v / m.best * 100 : 0}%"></i><span>${uV(m, x.v)}${x.par ? ' × ' + x.par : ''}</span></div>`).join('')}</div>
  ${m.maxi ? '' : `<p>${mx ? (mx.src === 'test' ? `Max estimé d’après ton test : <b>${kgT(Math.round(mx.kg))}</b>` : `Record noté : <b>${kgT(recordNote(mv).k)} × ${recordNote(mv).r}</b>`) : 'Aucun record noté.'}</p><button class="bt vide" data-a="max" data-v="${esc(mv)}">Noter mon record</button>`}${FERMER}</div>`);
};
const fAjouter = () => { const noms = [...new Set([...LIFTS, ...mouvements().filter(m => !m.maxi).map(m => m.mv), ...toutes().filter(j => visible(j.d)).flatMap(j => { const f = Lecture.lireForce(j.force), w = Lecture.lireWod(j.wod, j.hyrox); return [...(f?.lignes || []), ...(w?.secs.flatMap(s => s.lignes) || [])].filter(o => o.mv && !o.max).map(o => o.mv); })])].sort((a, b) => a.localeCompare(b));
  ouvrir(`<div class="dlg"><h2>Ajouter une charge</h2><p>Pour un mouvement fait en dehors du programme.</p><label>Mouvement<input id="a-mv" list="a-l" autocomplete="off"></label><datalist id="a-l">${noms.map(n => `<option value="${esc(n)}">`).join('')}</datalist><div class="paire"><label>Charge totale (kg)<input id="a-kg" inputmode="decimal" autocomplete="off"></label><label>Reps au total<input id="a-r" inputmode="numeric" autocomplete="off"></label></div><label>Date<input id="a-d" type="date" value="${iso(new Date())}"></label><button class="bt" data-a="garderAjout">Ajouter</button>${FERMER}</div>`); };
const confirmer = (t, p, b, a, v = '') => ouvrir(`<div class="dlg"><h2>${t}</h2><p>${p}</p><button class="bt" data-a="${a}" data-v="${esc(v)}">${b}</button><button class="bt vide" data-a="fermer">Annuler</button></div>`);
const SOURIRE = '<svg class="sourire" viewBox="0 0 120 120" aria-hidden="true"><path pathLength="1" d="M60 6A54 54 0 1 0 94 18"/><path pathLength="1" d="M34 70c9 22 43 22 52-4"/><path pathLength="1" d="M44 46v5M74 42v5"/></svg>';

const presque = R => { const nx = OBJ.find(o => o[2] > R.ton), c = [];
  if (nx) c.push([R.ton / nx[2], `${nx[3]} ${nx[1]} ${nx[0]}, encore ${tonnes(nx[2] - R.ton)}`]);
  const sn = [1, 5, 10, 25, 50, 100, 150].find(n => n > R.n); if (sn) c.push([R.n / sn, `${sn} séances, encore ${sn - R.n}`]);
  const rn = [1, 5, 10, 25, 50].find(n => n > R.rec.length); if (rn && R.rec.length) c.push([R.rec.length / rn, `${rn} records, encore ${rn - R.rec.length}`]);
  return c.sort((a, b) => b[0] - a[0])[0]?.[1]; };
const feter = (avant, haut, lignes = '') => {
  const ap = bilan(), T = TROPHEES.flatMap(t => t[2]).filter(t => ap.at[t[0]] && !avant.at[t[0]]), pr = presque(ap);
  ouvrir(`<div class="fete">${SOURIRE}${haut}${T.length ? `<div class="gagnes">${T.slice(-4).map(t => `<div><em aria-hidden="true">${t[1]}</em><b>${esc(t[2])}</b></div>`).join('')}</div>${T.length > 4 ? `<p>Et ${T.length - 4} autre${T.length > 5 ? 's' : ''} trophée${T.length > 5 ? 's' : ''}</p>` : ''}` : ''}${lignes ? `<ul>${lignes}</ul>` : ''}${pr ? `<p style="margin-top:16px">Prochain trophée : ${esc(pr)}</p>` : ''}${memoire ? '' : '<p style="margin-top:14px"><b>Attention, ce navigateur ne garde pas les données.</b></p>'}<button class="bt" data-a="fini">Continuer</button></div>`);
};
/* Record noté battu en séance : un seul geste pour que les prochaines charges en % suivent. Un test (3RM) compte déjà tout seul. */
const majPossible = (r, w) => { const m = !r.maxi && recordNote(r.mv), s = w.filter(x => x.mv === r.mv && x.top === r.v && !x.rm).sort((a, b) => (b.par || 1) - (a.par || 1))[0]; return m && s && r.v > m.k ? `<button class="maj" data-a="majRecord" data-k="${r.v}x${Math.min(s.par || 1, 10)}" data-v="${esc(r.mv)}">Mettre à jour mes records</button>` : ''; };
function enregistrer() {
  const f = champs(date), avant = bilan(); f.fait = 1;
  lire(date).force?.lignes.forEach((o, i) => { const k = 'f' + i, p = o.mv && prefForce(o, date, f, k); if (p && f[k + 'k'] === undefined) f[k + 'k'] = fr(p); });
  const c = calcul(date);
  DB.seances[date] = { d: date, titre: c.S.j.hyrox ? 'HYROX : ' + (c.S.wod?.nom || '') : titreJour(c.S), nom: c.S.wod?.nom, hyrox: c.S.j.hyrox, ref: c.S.wod?.ref || null, w: c.w, ton: c.ton, scores: c.scores, f: { ...f }, src: { ...c.S.j } };
  delete DB.brouillons[date]; delete DB.recup[date]; DB.choix[date] = 1; garder(); dessiner();
  const rec = bilan().rec.filter(r => r.id === date), n = suiteJours();
  feter(avant, c.ton ? `<div class="gros">${tonnes(c.ton)}</div><p>soulevés, soit ${esc(compare(c.ton))}</p>` : '<h2 style="margin-top:14px">Séance notée</h2>',
    rec.map(r => `<li><b>Record au ${esc(r.mv.toLowerCase())}</b> : ${uV(r, r.v)} (avant ${uV(r, r.de)})${majPossible(r, c.w)}</li>`).join('') + c.w.filter(w => w.rm && w.top).map(w => `<li>Max estimé au ${esc(w.mv.toLowerCase())} : <b>${kgT(Math.round(w.top * facteur(w.rm)))}</b>. Tes prochaines charges en % en tiennent compte.</li>`).join('') + c.scores.map(s => `<li>${esc((s.c ? s.c + '. ' : '') + s.l)} : <b>${esc(scoreTxt(s))}</b></li>`).join('') + (n >= 3 && DB.seances[iso(new Date())] ? `<li>${n} jours de suite : pense à une journée de récup.</li>` : ''));
}
const fRecup = () => { const a = iso(new Date()); ouvrir(`<div class="dlg"><h2>Jour de récup</h2><p>Touche les jours où tu t’es reposé.</p><div class="reps7">${[6, 5, 4, 3, 2, 1, 0].map(i => { const d = lendemain(a, -i), q = DB.seances[d]; return `<button data-a="recupDlg" data-v="${d}" aria-pressed="${!!DB.recup[d]}" ${q ? 'disabled' : ''}>${i === 0 ? 'Aujourd’hui' : i === 1 ? 'Hier' : cap1(dateFr(d, { weekday: 'long', day: 'numeric' }))}<small>${q ? 'séance' : DB.recup[d] ? 'récup' : ''}</small></button>`; }).join('')}</div><button class="bt" data-a="finRecup">Terminé</button></div>`); };
let avantRecup = null;

/* ---------- Actions ---------- */
const poser = (k, v) => { const f = champs(date); if (v === '' && k.endsWith('x')) { delete f[k]; const s = k.slice(0, -1) + 'k'; Object.keys(f).forEach(x => { if (x.startsWith(s) && x !== s) delete f[x]; }); } else f[k] = String(v); garder(); };
const sauvegarde = () => JSON.stringify({ carnet: 1, ref: DB.ref, seances: DB.seances, max: DB.max, histo: DB.histo, choix: DB.choix, recup: DB.recup });
const A = {
  aller: v => { fermer(); aller(v); },
  ouvrir: v => { if (!source(v) || !visible(v)) { dire('Cette séance n’est plus dans le programme'); return; } date = v; if (!DB.choix[v]) { DB.choix[v] = 1; garder(); } aller('plan'); },
  noterJour: v => { date = v; aller('noter'); },
  pasVenu: v => { delete DB.choix[v]; delete DB.brouillons[v]; garder(); aller('semaine'); },
  sem: v => { sem = +v; dessiner(); },
  recup: v => { const av = bilan(); if (DB.recup[v]) delete DB.recup[v]; else DB.recup[v] = 1; garder(); dessiner(); if (DB.recup[v]) feter(av, '<h2 style="margin-top:14px">Bonne récup</h2>'); },
  fRecup: () => { avantRecup = bilan(); fRecup(); },
  recupDlg: v => { if (DB.recup[v]) delete DB.recup[v]; else DB.recup[v] = 1; garder(); fRecup(); $(`[data-a=recupDlg][data-v="${v}"]`)?.focus(); },
  finRecup: () => { dessiner(); const n = Object.keys(bilan().at).length; if (n > Object.keys(avantRecup.at).length) feter(avantRecup, '<h2 style="margin-top:14px">Bonne récup</h2>'); else fermer(); },
  fini: () => { fermer(); aller('semaine'); },
  seg: v => { segment = v; dessiner(); },
  mettre: (v, k) => { poser(k, fr(v)); dessiner(); }, deux: (v, k) => { poser(k, v); dessiner(); }, detail: (v, k) => { poser(k, v); dessiner(); },
  enregistrer, recharger: () => { etat = 'attente'; dessiner(); chargerProg(); },
  effacer: () => confirmer('Effacer cette séance ?', 'Ses charges et son score disparaissent de ton suivi.', 'Effacer la séance', 'effacerOui', date),
  effacerOui: v => { delete DB.seances[v]; delete DB.brouillons[v]; delete DB.choix[v]; garder(); fermer(); aller(ecran === 'charges' ? 'charges' : 'semaine'); dire('Effacé'); },
  supprLibre: v => confirmer('Effacer cette charge ?', 'Elle ne comptera plus dans tes records ni dans ton tonnage.', 'Effacer la charge', 'effacerOui', v),
  reglages, fermer, max: v => fMax(v), mouvement: v => fMouvement(v), ajouter: fAjouter,
  garderMax: v => { const k = nombre($('#m-kg').value), r = nombre($('#m-r').value) || 1, mv = v || cap1(($('#m-mv')?.value || '').trim()); if (!k || !mv) { dire(mv ? 'Écris une charge en kilos' : 'Écris le mouvement'); return; } noterRecord(mv, k, r); fermer(); dessiner(); dire('Record enregistré'); },
  majRecord: (v, k) => { const [kg, n] = k.split('x').map(Number); noterRecord(v, kg, n); const b = $('[data-a=majRecord][data-v="' + CSS.escape(v) + '"]', D); if (b) b.outerHTML = `<span class="maj" role="status">Noté dans tes records : ${kgT(kg)} × ${n}</span>`; },
  sansRec: () => { DB.sansRec = 1; garder(); dessiner(); },
  garderAjout: () => { const mv = $('#a-mv').value.trim(), kg = nombre($('#a-kg').value), r = nombre($('#a-r').value) || 0, d = $('#a-d').value; if (!mv || !kg || !d) { dire('Il manque le mouvement, la charge ou la date'); return; } const nomv = mouvements().find(m => m.mv.toLowerCase() === mv.toLowerCase())?.mv || cap1(mv); DB.seances['m' + Date.now()] = { d, libre: true, titre: nomv, w: [{ mv: nomv, top: kg, n: 1, reps: r, ton: kg * r }], ton: kg * r, scores: [] }; garder(); fermer(); dessiner(); dire('Charge ajoutée'); },
  ref: v => { const premiere = !DB.ref; DB.ref = v; garder(); if (premiere) fermer(); else reglages(); dessiner(); },
  installer: async () => { if (invite) { invite.prompt(); await invite.userChoice; invite = null; fermer(); } },
  fichier: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([sauvegarde()], { type: 'application/json' })); a.download = `carnet-feelgood-${iso(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  copier: async () => { try { await navigator.clipboard.writeText(sauvegarde()); dire('Sauvegarde copiée. Colle-la dans tes notes.'); } catch (e) { ouvrir(`<div class="dlg"><h2>Copie ce texte</h2><textarea readonly>${esc(sauvegarde())}</textarea>${FERMER}</div>`); $('textarea', D).select(); } },
  restaurer: () => ouvrir(`<div class="dlg"><h2>Reprendre une sauvegarde</h2><p>Elle remplace ce qui est noté sur ce téléphone.</p><label>Fichier de sauvegarde<input id="r-f" type="file" accept=".json,application/json,text/plain" style="font-size:16px"></label><label>Ou colle ta sauvegarde ici<textarea id="r-t"></textarea></label><button class="bt" data-a="restaurerOui">Remplacer mes données</button>${FERMER}</div>`),
  restaurerOui: async () => { const fi = $('#r-f').files[0]; let o; try { o = JSON.parse(fi ? await fi.text() : $('#r-t').value); if (!o.carnet || typeof o.seances !== 'object' || !Object.values(o.seances).every(s => /^\d{4}-\d\d-\d\d$/.test(s.d) && Array.isArray(s.w))) throw 0; } catch (e) { dire('Ce n’est pas une sauvegarde du carnet'); return; } DB = Object.assign(neuf(), { ref: o.ref || DB.ref, seances: o.seances, max: o.max || {}, histo: o.histo || {}, choix: o.choix || {}, recup: o.recup || {} }); choisirJour(); garder(); fermer(); dessiner(); aller('semaine'); dire('Sauvegarde reprise'); },
  toutEffacer: () => confirmer('Tout effacer ?', 'Séances, records et trophées seront perdus, sauf si tu as une sauvegarde.', 'Tout effacer', 'toutOui'),
  toutOui: () => { DB = neuf(); garder(); choisirJour(); dessiner(); accueil(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset.v, b.dataset.k); });
document.addEventListener('input', e => {
  if (e.target.dataset?.m) { const i = e.target.id.slice(0, -1); noterRecord(e.target.dataset.m, nombre($('#' + i + 'k').value), nombre($('#' + i + 'r').value)); return; }
  const k = e.target.dataset?.k; if (!k || !date) return; const f = champs(date);
  f[k] = e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value; garder();
  if (/^s\d+$/.test(k)) { const i = +k.slice(1), sec = lire(date).wod.secs[i]; sec.lignes.forEach((o, j) => { const c = $(`#c-w${i}_${j}r`); if (c && f[`w${i}_${j}r`] === undefined) c.value = repsAuto(o, sec, f, i) ?? ''; }); }
  totalLive();
});
if (/^#(charges|trophees)$/.test(location.hash)) ecran = location.hash.slice(1);
dessiner(); chargerProg(); if (!DB.ref) accueil();
let vuLe = iso(new Date());
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const a = iso(new Date()); if (a !== vuLe) { vuLe = a; choisirJour(); if (ecran === 'semaine') dessiner(); chargerProg(); } });
if ('serviceWorker' in navigator && !cadre && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}

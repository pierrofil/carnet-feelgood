/* Vérifie la lecture des façons d'écrire du coach. Usage : node outils/tests/lecture.js (exemples inventés) */
const L = require('../../lecture.js'), assert = require('assert');
const w = (t, x, h) => L.lireWod(L.pourSexe(t, x), h), it = (t, x, h) => w(t, x, h).secs.flatMap(s => s.lignes).filter(o => o.mv);
const eq = (a, b, m) => assert.deepStrictEqual(a, b, m);
// deux valeurs : hommes / femmes, partout ; le reste ne bouge pas
eq(L.pourSexe('15/12 Cal ergo\n@60/50cm\n10 Thruster 40/30\n12 Swing @2x24/16', 'h'), '15 Cal ergo\n@60cm\n10 Thruster @40\n12 Swing @2x24');
eq(L.pourSexe('15/12 Cal ergo\n@60/50cm\n10 Thruster 40/30\n12 Swing @2x24/16', 'b'), '12 Cal ergo\n@50cm\n10 Thruster @30\n12 Swing @2x16');
for (const t of ['RPE 8/9', '5 reps @70/75%', '2/3 reps en réserve', 'Front squat 3/4', '45sec On / 15sec Off', '70/60/50 Burpees', '6 / côté']) eq(L.pourSexe(t, 'b'), t);
eq(L.pourSexe('H : 60/70kg\nF : 40/45kg', 'b'), '\nF : 40/45kg');
// charge écrite sans @, une fois pour tout le bloc, ou seule sur sa ligne
eq(it('5 Rounds\n\n8 Deadlift 90/60\nCap 12\'', 'b')[0].kg[0], 60);
eq(it('AMRAP 10\'\n\n12 KB swing\n12 KB push press\nCharges : 20/12kg', 'b').map(o => o.kg[0]), [12, 12]);
eq(it('EMOM 12\'\n\nMin 1 : 15 KB swing\nMin 2 : 10 Box jump\nMin 3 : Rest\n\n@28/20kg', 'h').map(o => [o.kg[0], o.reps]), [[28, 15]]);
eq(w('EMOM 12\'\n\nMin 1 : 15 KB swing\nMin 2 : 10 Box jump\nMin 3 : Rest', 'h').secs[0].tours, 4);
eq(it('3 Rounds\n\n10 Double DB thruster @20/12', 'h').map(o => [o.mv, o.n]), [['DB thruster', 2]]);
eq(it('12/9 wall balls', 'b').map(o => [o.mv, o.reps]), [['Wall ball', 9]]);
eq(w('4 Rounds\n\n8 Thruster @40/30\nCap : 9\'', 'h').secs[0].score.cap, 9);
eq(w('C) Max round\n8 Deadlift 90/60', 'h', true).secs.pop().score.type, 'tours');
eq([w('WOD - Cindy\n\nAMRAP 20\'', 'h').ref, w('For time : Elizabeth\n\n21 - 15 - 9', 'h').ref, w('WOD - For time\n\n9 Thruster', 'h').titre], ['Cindy', 'Elizabeth', 'For time']);
// force
const f = t => { const x = L.lireForce(L.pourSexe(t, 'h')), o = x.lignes.find(y => y.mv) || {}; return [x.titre, x.sets, o.mv, o.reps, o.pct]; };
eq(f('STRENGTH\n\nStrict press\n\n4x 6 @70-75% du 5RM'), ['Strict press', 4, 'Strict press', 6, 70]);
eq(f('STRENGTH\n\nEMOM 6\'\n\n4 bench press\n\n@65/70% - 4010'), ['Bench press', 6, 'Bench press', 4, 65]);
eq(f('Deadlift 2/4\n\nEvery 2\'30 x 4\n\n4 Deadlift @80-82%'), ['Deadlift', 4, 'Deadlift', 4, 80]);
eq(f('Bench press\nEvery 2\' x 6\n8 Reps @60%'), ['Bench press', 6, 'Bench press', 8, 60]);
const t = L.lireForce('Test\n\n1RM Power clean'); eq([t.test, t.lignes.find(o => o.rm).mv], [true, 'Power clean']);
eq(L.lireForce('/'), null);
console.log('LECTURE OK');

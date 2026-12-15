"use strict";
const assert = require("assert");

// mock localStorage pour Node
const mem = {};
globalThis.__tttMockStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
};

globalThis.TTT = {};
require("../static/js/scoring.js");
const store = require("../static/js/store.js");

let state = store.defaultState();
assert.deepStrictEqual(state.players, []);
assert.deepStrictEqual(state.scoring.rankPoints, [10, 8, 7, 6, 5, 4], "nouveau défaut : rang aplati");
assert.strictEqual(state.scoring.softWeight, true, "nouveau défaut : poids adouci");
// fige l'ancienne formule pour les assertions chiffrées ci-dessous
state.scoring.perfMode = "percentile";
state.scoring.rankPoints = [10, 7, 5, 3, 2, 1];
state.scoring.softWeight = false;
store.save(state);

const p1 = store.addPlayer(state, "Alice");
const p2 = store.addPlayer(state, "Bob");
const p3 = store.addPlayer(state, "Chloe");
assert.strictEqual(state.players.length, 3);
assert.ok(p1.id && p1.color);

const g = store.addGame(state, { name: "Catan", bggId: "13", complexity: 2.3, year: 1995, minPlayers: 3, maxPlayers: 4 });
assert.strictEqual(g.complexity, 2.3);

const m = store.addMatch(state, {
  gameId: g.id,
  date: "2025-03-01",
  entries: [
    { playerId: p1.id, score: 10 },
    { playerId: p2.id, score: 8 },
    { playerId: p3.id, score: 6 },
  ],
});
assert.strictEqual(m.entries.length, 3);
assert.strictEqual(m.entries[0].rank, 1);
assert.strictEqual(m.entries[0].points, 23, "10 * 2.3 = 23");
assert.strictEqual(m.entries[1].points, 16.1, "7 * 2.3 = 16.1");

// persistance : recharger depuis le "stockage"
const reloaded = store.load();
assert.strictEqual(reloaded.matches.length, 1);
assert.strictEqual(reloaded.players.length, 3);

// addMatch refuse < 2 joueurs
assert.throws(() => store.addMatch(reloaded, { gameId: g.id, entries: [{ playerId: p1.id, score: 1 }] }), /au moins 2 joueurs/);

// suppression joueur utilisé -> interdit
assert.throws(() => store.deletePlayer(reloaded, p1.id), /suppression impossible/);
store.deleteMatch(reloaded, m.id);
store.deletePlayer(reloaded, p1.id);
assert.strictEqual(store.load().players.length, 2);

// recalcul après changement de config
const s = store.load();
s.scoring.rankPoints = [20, 10, 5];
const m2 = store.addMatch(s, { gameId: g.id, date: "2025-03-02", entries: [{ playerId: p2.id, score: 9 }, { playerId: p3.id, score: 4 }] });
assert.strictEqual(m2.entries[0].points, 46, "20 * 2.3 = 46");
s.scoring.rankPoints = [10, 7, 5, 3, 2, 1];
store.recalculateAll(s);
const after = store.load();
assert.strictEqual(after.matches[0].entries[0].points, 23, "recalcul restaure 10 * 2.3");

// export / import
const json = store.exportJSON(after);
const imported = store.importJSON(json);
assert.strictEqual(imported.matches.length, after.matches.length);
assert.throws(() => store.importJSON('{"foo": 1}'), /invalide/);

const csv = store.exportCSV(after);
assert.ok(csv.startsWith("date;jeu;joueur;score;rang;points"));
assert.ok(csv.includes("Catan;Bob;9;1;23;non"), "csv: " + csv);

// --- migration v1 -> v2 : perfMode "match-z" par défaut + recalcul RÉTROACTIF des anciennes parties ---
mem["ttt:v1"] = JSON.stringify({
  version: 1,
  players: [{ id: "x", name: "X", color: "#111111" }, { id: "y", name: "Y", color: "#222222" }],
  games: [{ id: "g", name: "Catan", complexity: 2.3 }],
  matches: [{
    id: "m1", gameId: "g", date: "2025-01-01", createdAt: "t1", notes: "", coopResult: null, teamScore: null,
    entries: [
      { playerId: "x", score: 10, rank: 1, rankPoints: 10, perf: 0, points: 23, isRecord: false },
      { playerId: "y", score: 8, rank: 2, rankPoints: 7, perf: 0, points: 16.1, isRecord: false },
    ],
  }],
  tournaments: [],
  seeded: true,
  scoring: { rankPoints: [10, 7, 5, 3, 2, 1], complexityMultiplier: true, perfMode: "percentile", perfCoef: 10 },
});
const migrated = store.load();
assert.strictEqual(migrated.version, 3, "version migrée (v1 -> v3 en chaîne)");
assert.strictEqual(migrated.scoring.perfMode, "match-z", "nouvelle formule de perf appliquée");
assert.strictEqual(migrated.scoring.matchZDiv, 6, "diviseur par défaut renseigné");
assert.deepStrictEqual(migrated.scoring.rankPoints, [10, 8, 7, 6, 5, 4], "option D : rang aplati appliqué");
assert.strictEqual(migrated.scoring.softWeight, true, "option D : poids adouci activé");
// recalcul rétroactif : scores [10, 8] -> z gagnant = 1 -> perf = 10/6 = 1.7 ; poids adouci 2.3 -> 1.65
// points = (10 + 1.667) x 1.65 = 19.25 -> 19.2 (arrondi flottant)
const mm = migrated.matches[0];
assert.strictEqual(mm.entries[0].perf, 1.7, "perf recalculée en match-z sur l'ancienne partie");
assert.strictEqual(mm.entries[0].points, 19.2, "points recalculés rétroactivement (poids adouci)");
assert.strictEqual(mm.entries[1].perf, 0, "perdant sous la moyenne -> 0");
// la migration ne s'applique qu'une fois
assert.strictEqual(store.load().version, 3);
assert.strictEqual(store.load().scoring.perfMode, "match-z");

// --- migration v2 -> v3 : rang personnalisé conservé, poids adouci activé ---
mem["ttt:v1"] = JSON.stringify({
  version: 2,
  players: [{ id: "x", name: "X", color: "#111111" }, { id: "y", name: "Y", color: "#222222" }],
  games: [{ id: "g", name: "Catan", complexity: 2.3 }],
  matches: [{ id: "m1", gameId: "g", date: "2025-01-01", createdAt: "t1", notes: "", coopResult: null, teamScore: null,
    entries: [
      { playerId: "x", score: 10, rank: 1, rankPoints: 20, perf: 0, points: 46, isRecord: false },
      { playerId: "y", score: 8, rank: 2, rankPoints: 10, perf: 0, points: 23, isRecord: false }] }],
  tournaments: [], seeded: true,
  scoring: { rankPoints: [20, 10, 5], complexityMultiplier: true, perfMode: "match-z", perfCoef: 10, matchZDiv: 6 },
});
const m3b = store.load();
assert.strictEqual(m3b.version, 3);
assert.deepStrictEqual(m3b.scoring.rankPoints, [20, 10, 5], "points de rang personnalisés conservés (non écrasés)");
assert.strictEqual(m3b.scoring.softWeight, true, "poids adouci activé par défaut");
assert.strictEqual(m3b.matches[0].entries[0].rankPoints, 20, "recalcul avec le rang perso : 20 x 1.65 + perf");
assert.strictEqual(m3b.matches[0].entries[0].points, 35.8, "(20 + 1.667) x 1.65 = 35.75 -> 35.8 (recalcul avec rang perso + poids adouci)");

console.log("store.test.js : OK (tous les tests passent)");

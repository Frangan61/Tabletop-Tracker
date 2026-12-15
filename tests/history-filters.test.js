"use strict";
// Filtres d'historique : calendrier par date (page joueur) + filtre multi-joueurs (page jeu)
const assert = require("assert");
global.window = globalThis;
require("../static/js/scoring.js");
require("../static/js/stats.js");
const { matchesOf, filterHistoryByDate, daysWithMatches, matchesWithAll, monthGrid } = TTT.stats;

const S = {
  players: [{ id: "p1", name: "Paul" }, { id: "p2", name: "Arthur" }, { id: "p3", name: "Léa" }],
  games: [{ id: "g1", name: "Catan", coop: false, duel: false }],
  matches: [
    { id: "m1", gameId: "g1", date: "2025-01-10", createdAt: "2025-01-10T10:00:00Z", entries: [{ playerId: "p1", score: 10, rank: 1 }, { playerId: "p2", score: 8, rank: 2 }] },
    { id: "m2", gameId: "g1", date: "2025-01-12", createdAt: "2025-01-12T10:00:00Z", entries: [{ playerId: "p1", score: 5, rank: 2 }, { playerId: "p2", score: 9, rank: 1 }, { playerId: "p3", score: 3, rank: 3 }] },
    { id: "m3", gameId: "g1", date: "2025-01-12", createdAt: "2025-01-12T11:00:00Z", entries: [{ playerId: "p1", score: 7, rank: 1 }, { playerId: "p3", score: 4, rank: 2 }] },
    { id: "m4", gameId: "g1", date: "2025-02-01", createdAt: "2025-02-01T10:00:00Z", entries: [{ playerId: "p2", score: 6, rank: 1 }] },
  ],
};

// --- matchesWithAll : parties communes à TOUS les sélectionnés (autres joueurs OK) ---
assert.deepStrictEqual(matchesWithAll(S, "g1", []).map((m) => m.id), ["m4", "m2", "m3", "m1"], "sans sélection = tout, tri date desc");
assert.deepStrictEqual(matchesWithAll(S, "g1", ["p1"]).map((m) => m.id), ["m2", "m3", "m1"], "tri date desc (égalité = ordre d'insertion)");
assert.deepStrictEqual(matchesWithAll(S, "g1", ["p1", "p2"]).map((m) => m.id), ["m2", "m1"], "Paul+Arthur : m2 (avec Léa aussi) incluse, m3 exclue (pas Arthur)");
assert.deepStrictEqual(matchesWithAll(S, "g1", ["p1", "p2", "p3"]).map((m) => m.id), ["m2"], "les trois ensemble : seule m2");
assert.deepStrictEqual(matchesWithAll(S, "g1", ["p2"]).map((m) => m.id), ["m4", "m2", "m1"]);
assert.deepStrictEqual(matchesWithAll(S, "autre-jeu", ["p1"]), [], "jeu sans parties");

// --- daysWithMatches (marquage du calendrier) ---
assert.deepStrictEqual([...daysWithMatches(S, "p1")].sort(), ["2025-01-10", "2025-01-12"], "Paul : m1, m2, m3 (pas m4)");
assert.deepStrictEqual([...daysWithMatches(S, "p2")].sort(), ["2025-01-10", "2025-01-12", "2025-02-01"], "Arthur : m1, m2, m4");
assert.deepStrictEqual([...daysWithMatches(S, "p3")].sort(), ["2025-01-12"]);
assert.deepStrictEqual([...daysWithMatches(S, "inconnu")], []);

// --- filterHistoryByDate sur l'historique joueur ---
const histP1 = matchesOf(S, "p1");
assert.strictEqual(histP1.length, 3);
assert.deepStrictEqual(filterHistoryByDate(histP1, null).length, 3, "null = tout");
assert.deepStrictEqual(filterHistoryByDate(histP1, "2025-01-12").map((r) => r.match.id).sort(), ["m2", "m3"], "2 parties le 12/01");
assert.deepStrictEqual(filterHistoryByDate(histP1, "2030-01-01"), [], "date sans partie");

// --- monthGrid : semaines lundi→dimanche, cases null en padding ---
const jan25 = monthGrid(2025, 0); // 1er jan 2025 = mercredi -> lead 2
assert.strictEqual(jan25[0].length, 7);
assert.deepStrictEqual(jan25[0].slice(0, 3), [null, null, 1], "janv 2025 commence un mercredi");
assert.strictEqual(jan25.flat().filter((d) => d !== null).length, 31);
assert.ok(jan25.every((w) => w.length === 7), "toutes les semaines ont 7 cases");
const feb26 = monthGrid(2026, 1); // 1er fév 2026 = dimanche -> lead 6, 28 jours
assert.deepStrictEqual(feb26[0].slice(0, 7), [null, null, null, null, null, null, 1]);
assert.strictEqual(feb26.flat().filter((d) => d !== null).length, 28);
assert.strictEqual(feb26.length, 5);

// --- onglet Historique : matchesFiltered / daysMatching (filtres joueurs ET jeux) ---
const S2 = {
  players: [{ id: "p1", name: "Paul" }, { id: "p2", name: "Arthur" }],
  games: [{ id: "g1", name: "Catan" }, { id: "g2", name: "Dixit" }],
  matches: [
    { id: "m1", gameId: "g1", date: "2025-01-10", createdAt: "t1", entries: [{ playerId: "p1" }, { playerId: "p2" }] },
    { id: "m2", gameId: "g2", date: "2025-01-12", createdAt: "t2", entries: [{ playerId: "p1" }] },
    { id: "m3", gameId: "g1", date: "2025-03-05", createdAt: "t3", entries: [{ playerId: "p1" }] },
  ],
};
const { matchesFiltered, daysMatching } = TTT.stats;
assert.deepStrictEqual(matchesFiltered(S2, {}).map((m) => m.id), ["m3", "m2", "m1"], "sans filtre = tout");
assert.deepStrictEqual(matchesFiltered(S2, { playerIds: ["p1", "p2"] }).map((m) => m.id), ["m1"], "Paul+Arthur ensemble");
assert.deepStrictEqual(matchesFiltered(S2, { gameIds: ["g2"] }).map((m) => m.id), ["m2"], "jeu = Dixit");
assert.deepStrictEqual(matchesFiltered(S2, { playerIds: ["p1"], gameIds: ["g1"] }).map((m) => m.id), ["m3", "m1"], "Paul + Catan");
assert.deepStrictEqual([...daysMatching(S2, { playerIds: ["p1", "p2"] })], ["2025-01-10"], "jours allumés : filtres joueurs");
assert.deepStrictEqual([...daysMatching(S2, { gameIds: ["g1"] })].sort(), ["2025-01-10", "2025-03-05"], "jours allumés : filtre jeu");
assert.deepStrictEqual([...daysMatching(S2, {})].sort(), ["2025-01-10", "2025-01-12", "2025-03-05"], "jours allumés : sans filtre = tout");

// --- sortFavoritesFirst (page Jeux : favoris d'abord, puis alphabétique, sans mutation) ---
const { sortFavoritesFirst } = TTT.stats;
const gl = [{ name: "Zelda", favorite: false }, { name: "Catan", favorite: true }, { name: "Avalon", favorite: true }, { name: "7W", favorite: false }];
const sorted = sortFavoritesFirst(gl);
assert.deepStrictEqual(sorted.map((g) => g.name), ["Avalon", "Catan", "7W", "Zelda"], "favoris d'abord puis alpha");
assert.strictEqual(gl[0].name, "Zelda", "tableau d'origine non muté");

console.log("history-filters.test.js : OK (matchesWithAll, daysWithMatches, filterHistoryByDate, monthGrid, matchesFiltered, daysMatching, sortFavoritesFirst)");

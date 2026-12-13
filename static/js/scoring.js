(function (root) {
  "use strict";

  const DEFAULT_SCORING = {
    rankPoints: [10, 8, 7, 6, 5, 4], // aplati (resserre les écarts entre joueurs)
    complexityMultiplier: true,
    softWeight: true, // poids adouci : 1 + (complexité-1)/2 -> plage 1..3 au lieu de 1..5
    perfMode: "match-z", // "match-z" (défaut) | "percentile" | "zscore"
    perfCoef: 10, // points de perf max (percentile=1 ou z clampe a 3 selon le mode)
    matchZDiv: 6, // mode match-z : perf = coef * clamp(z,0,3) / matchZDiv -> bonus max = coef/2 (petit bonus)
  };

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  // invert=true : le PLUS PETIT score gagne (jeux type golf)
  function computeRanks(scores, invert) {
    return scores.map((s) => 1 + scores.filter((x) => (invert ? x < s : x > s)).length);
  }

  function rankPointsFor(rank, config) {
    const rp = config.rankPoints && config.rankPoints.length ? config.rankPoints : DEFAULT_SCORING.rankPoints;
    const idx = Math.min(Math.max(rank - 1, 0), rp.length - 1);
    return rp[idx];
  }

  function weightFor(game, config) {
    if (!config.complexityMultiplier) return 1;
    const w = game && typeof game.complexity === "number" && game.complexity > 0 ? game.complexity : 1;
    if (config.softWeight === false) return w; // poids brut 1..5 (option désactivée)
    return 1 + (w - 1) / 2; // poids adouci 1..3 par défaut (option D : resserre les écarts)
  }

  // Tous les scores bruts des parties PRECEDENTES de ce jeu (tous joueurs confondus)
  function historyScores(state, gameId, beforeDate) {
    const out = [];
    for (const m of state.matches) {
      if (m.gameId !== gameId) continue;
      if (beforeDate && m.date >= beforeDate) continue;
      for (const e of m.entries) out.push(e.score);
    }
    return out;
  }

  // Bonus dynamique : position du score dans l'historique du jeu.
  // invert=true (plus petit score gagne) : battre l'historique = score PLUS PETIT.
  function perfPoints(history, score, config, invert) {
    if (!history.length) return 0;
    const mode = config.perfMode === "zscore" ? "zscore" : "percentile";
    const coef = typeof config.perfCoef === "number" && config.perfCoef >= 0 ? config.perfCoef : DEFAULT_SCORING.perfCoef;
    if (mode === "zscore") {
      const mu = history.reduce((a, b) => a + b, 0) / history.length;
      const sigma = Math.sqrt(history.reduce((a, b) => a + (b - mu) * (b - mu), 0) / history.length);
      if (sigma < 1e-9) return invert ? (score < mu ? coef : 0) : (score > mu ? coef : 0);
      const z = (score - mu) / sigma;
      return coef * Math.min(Math.max(invert ? -z : z, 0), 3) / 3;
    }
    const beaten = history.filter((s) => (invert ? s > score : s < score)).length;
    return coef * (beaten / history.length);
  }

  // perf "match-z" : z-score du score DANS la partie courante (moyenne/écart-type des scores du match),
  // PAS l'historique -> fonctionne dès la 1re partie et est insensible à l'échelle absolue du jeu
  // (jeux « course à N points »). Divisé par matchZDiv (défaut 6) pour rester un PETIT bonus.
  // invert=true : le plus petit score est le meilleur. Ex-aequo général (sigma=0) -> 0 pour tous.
  function matchZPerf(matchScores, score, config, invert) {
    const coef = typeof config.perfCoef === "number" && config.perfCoef >= 0 ? config.perfCoef : DEFAULT_SCORING.perfCoef;
    const div = typeof config.matchZDiv === "number" && config.matchZDiv > 0 ? config.matchZDiv : DEFAULT_SCORING.matchZDiv;
    const n = matchScores.length;
    if (n < 2) return 0;
    const mu = matchScores.reduce((a, b) => a + b, 0) / n;
    const sigma = Math.sqrt(matchScores.reduce((a, b) => a + (b - mu) * (b - mu), 0) / n);
    if (sigma < 1e-9) return 0;
    const z = (score - mu) / sigma;
    return coef * Math.min(Math.max(invert ? -z : z, 0), 3) / div;
  }

  function computeMatchResults(state, input) {
    const config = state.scoring || DEFAULT_SCORING;
    const game = state.games.find((g) => g.id === input.gameId) || { complexity: 1 };
    const weight = weightFor(game, config);
    const scores = input.entries.map((e) => e.score);
    const invert = !!game.lowestScoreWins;
    // Jeu coopératif : victoire -> rang 1 pour tous ; défaite -> dernier rang ex-aequo pour tous
    const ranks = game.coop && input.coopResult === "loss" ? scores.map(() => scores.length) : computeRanks(scores, invert);
    const history = historyScores(state, input.gameId, input.date);
    const maxHist = history.length ? Math.max.apply(null, history) : null;
    const minHist = history.length ? Math.min.apply(null, history) : null;
    const perfMode = config.perfMode === "match-z" ? "match-z" : config.perfMode === "zscore" ? "zscore" : "percentile";
    return input.entries.map((e, i) => {
      const base = rankPointsFor(ranks[i], config);
      // Jeu coopératif : pas de score individuel -> pas de perf dynamique.
      // match-z : perf relative à la partie en cours (pas besoin d'historique) ; sinon vs l'historique.
      const perf = game.coop ? 0 : perfMode === "match-z" ? matchZPerf(scores, e.score, config, invert) : perfPoints(history, e.score, config, invert);
      const isRecord = history.length ? (invert ? e.score < minHist : e.score > maxHist) : false;
      return {
        playerId: e.playerId,
        score: e.score,
        rank: ranks[i],
        rankPoints: base,
        perf: round1(perf),
        points: round1((base + perf) * weight),
        isRecord,
      };
    });
  }

  function playerTotalPoints(state, playerId, filter) {
    let total = 0;
    for (const m of state.matches) {
      if (filter && !filter(m)) continue;
      for (const e of m.entries) {
        if (e.playerId === playerId) total += e.points || 0;
      }
    }
    return round1(total);
  }

  // Points d'une entrée selon le mode d'affichage :
  // "full" = points stockés (rang + perf) × poids ; "podium" = rang seul × poids (sans bonus de score)
  // "rank" = points de rang seuls (ni poids BGG, ni perf)
  function entryPoints(state, match, entry, config, mode) {
    const game = state.games.find((g) => g.id === match.gameId) || { complexity: 1 };
    const weight = weightFor(game, config);
    const base = typeof entry.rankPoints === "number" ? entry.rankPoints : rankPointsFor(entry.rank, config);
    if (mode === "rank") return round1(base);
    if (mode === "podium") return round1(base * weight);
    return entry.points || 0;
  }

  // Catégorie d'un jeu : "versus" (compétitif multi), "duel" (1v1, strictement 2 joueurs),
  // "coop" (coopératif), "duo" (coopératif à 2). Les flags coop/duel sont stockés sur le jeu.
  function catOf(game) {
    if (!game) return "versus";
    if (game.coop && game.duel) return "duo";
    if (game.coop) return "coop";
    if (game.duel) return "duel";
    return "versus";
  }

  // Filtre de catégorie sur les matchs : "all", une catégorie, ou un TABLEAU de catégories
  function categoryFilter(state, category) {
    if (!category || category === "all") return null;
    const cats = Array.isArray(category) ? category : [category];
    if (!cats.length || cats.includes("all")) return null;
    return (m) => {
      const g = state.games.find((x) => x.id === m.gameId);
      return cats.includes(catOf(g));
    };
  }

  function leaderboard(state, filter, mode, category) {
    mode = mode || "full";
    category = category || "all";
    const config = state.scoring || DEFAULT_SCORING;
    const cf = categoryFilter(state, category);
    const f = (m) => (!filter || filter(m)) && (!cf || cf(m));
    const rows = state.players.map((p) => {
      let points = 0;
      let matches = 0;
      let wins = 0;
      let podiums = 0;
      for (const m of state.matches) {
        if (!f(m)) continue;
        for (const e of m.entries) {
          if (e.playerId === p.id) {
            points += entryPoints(state, m, e, config, mode);
            matches += 1;
            if (e.rank === 1) wins += 1;
            if (e.rank <= 3) podiums += 1;
          }
        }
      }
      return {
        playerId: p.id,
        name: p.name,
        color: p.color,
        points: round1(points),
        matches,
        wins,
        podiums,
        winRate: matches ? wins / matches : 0,
      };
    });
    rows.sort((a, b) => b.points - a.points || b.wins - a.wins || String(a.name).localeCompare(String(b.name)));
    rows.forEach((r, i) => {
      r.rank = 1 + rows.slice(0, i).filter((x) => x.points > r.points).length;
    });
    return rows;
  }

  const api = {
    DEFAULT_SCORING,
    round1,
    computeRanks,
    rankPointsFor,
    weightFor,
    historyScores,
    perfPoints,
    matchZPerf,
    entryPoints,
    catOf,
    categoryFilter,
    computeMatchResults,
    playerTotalPoints,
    leaderboard,
  };

  root.TTT = root.TTT || {};
  root.TTT.scoring = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

/* TableTop Tracker v1.1.0 - Synchronisation de groupe (optionnelle, Firebase Firestore).

   Principe : les donnees d'un groupe vivent dans Firestore sous groups/{gkey}/...
   ou gkey = SHA-256 du code de groupe. Sans le code, l'emplacement est introuvable
   (les regles de securite interdisent toute enumeration au niveau racine).
   Mode direct : chaque appareil fusionne ce qu'il recoit (joueurs par nom, jeux par
   nom/BGG, parties par id puis par signature jeu+date+joueurs+scores), retire les
   parties supprimees par les autres, puis pousse ce qui manque.
   Tant que js/firebase-config.js n'est pas rempli, tout ceci reste inactif.
   Guide d'installation une seule fois : FIREBASE_SETUP.md a la racine. */
(function (root) {
  "use strict";
  var LS_KEY = "TTT:group:v1";
  var LS_MULTI = "TTT:groups:v1";
  // v1.3.1 : nouvelles parties recues non encore consultees, par groupe.
  // Ecrit a chaque synchro (gratuit : les compteurs viennent de la synchro elle-meme,
  // aucune lecture Firestore en plus), efface quand tu ouvres la page Classement.
  var LS_NEW = "TTT:new:v1";
  function loadNew() {
    try { var o = JSON.parse(storage().getItem(LS_NEW)); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function saveNew(o) { try { storage().setItem(LS_NEW, JSON.stringify(o)); } catch (e) {} }
  function markNewMatches(gkey, n) {
    if (!n || n <= 0) return;
    var o = loadNew();
    var cur = o[gkey] || { count: 0 };
    o[gkey] = { count: (cur.count || 0) + n, at: Date.now() };
    saveNew(o);
  }
  function newMatchesCount() {
    var g = getGroup();
    if (!g) return 0;
    var o = loadNew();
    return (o[g.gkey] && o[g.gkey].count) || 0;
  }
  function clearNewMatches() {
    var g = getGroup();
    if (!g) return;
    var o = loadNew();
    delete o[g.gkey];
    saveNew(o);
  }
  var ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function conf() {
    var c = root.TTT_FIREBASE;
    if (!c || !c.projectId || !c.apiKey) return null;
    return { base: "https://firestore.googleapis.com/v1/projects/" + c.projectId + "/databases/(default)/documents", projectId: c.projectId, apiKey: c.apiKey };
  }
  function configured() { return !!conf(); }
  function requireConfig() { if (!conf()) throw new Error("Service de synchronisation non configuré (voir FIREBASE_SETUP.md)."); }
  function storage() {
    if (typeof localStorage !== "undefined") return localStorage;
    if (root.__tttMockStorage) return root.__tttMockStorage;
    throw new Error("localStorage indisponible");
  }
  // --- Registre multi-groupes (v1.2.0) ---
  // LS_MULTI contient { active: <gkey|null>, groups: [{code,gkey,name,joinedAt,lastSync,known[]}] }.
  // L'ancien LS_KEY (un seul groupe) est migre automatiquement a la premiere lecture.
  function regDefault() { return { active: null, groups: [] }; }
  function loadReg() {
    try {
      var raw = storage().getItem(LS_MULTI);
      if (raw) { var r = JSON.parse(raw); if (r && Array.isArray(r.groups)) return r; }
    } catch (e) {}
    var reg = regDefault();
    try {
      var old = storage().getItem(LS_KEY);
      if (old) { var g = JSON.parse(old); if (g && g.gkey) { reg.groups.push(g); reg.active = g.gkey; } }
    } catch (e) {}
    return reg;
  }
  function saveReg(reg) { try { storage().setItem(LS_MULTI, JSON.stringify(reg)); } catch (e) {} }
  function listGroups() { return loadReg().groups.slice(); }
  function getGroup() {
    var reg = loadReg();
    if (!reg.active) return null;
    for (var i = 0; i < reg.groups.length; i++) if (reg.groups[i].gkey === reg.active) return reg.groups[i];
    return null;
  }
  function setActive(gkey) {
    var reg = loadReg();
    var found = null;
    for (var i = 0; i < reg.groups.length; i++) if (reg.groups[i].gkey === gkey) found = reg.groups[i];
    reg.active = found ? gkey : null;
    saveReg(reg);
    return found ? found.name : null;
  }
  function removeGroup(gkey) {
    var reg = loadReg();
    reg.groups = reg.groups.filter(function (x) { return x.gkey !== gkey; });
    if (reg.active === gkey) reg.active = reg.groups.length ? reg.groups[0].gkey : null;
    saveReg(reg);
    return reg.active;
  }
  function leaveGroup() { var g = getGroup(); if (g) removeGroup(g.gkey); }
  // Upsert : le groupe enregistre devient le groupe ACTIF (intuitif a la creation/rejoignement).
  // Les mises a jour internes (lastSync, known) concernent toujours le groupe actif, donc sans effet de bord.
  function upsertGroup(g) {
    var reg = loadReg();
    var idx = -1;
    for (var i = 0; i < reg.groups.length; i++) if (reg.groups[i].gkey === g.gkey) idx = i;
    if (idx >= 0) reg.groups[idx] = g; else reg.groups.push(g);
    reg.active = g.gkey;
    saveReg(reg);
  }
  function saveGroup(g) { upsertGroup(g); }
  function storeKeySuffix() { var g = getGroup(); return g ? g.gkey : ""; }
  // Adoption : le PREMIER groupe jamais rejoint recupere une copie des donnees
  // locales existantes (ttt:v1 -> ttt:v1:g:<gkey>). L'original est conserve.
  function adoptLocal(g) {
    try {
      var st = storage();
      var dsKey = "ttt:v1:g:" + g.gkey;
      if (st.getItem(dsKey)) return;
      if (loadReg().groups.length > 0) return;
      var raw = st.getItem("ttt:v1");
      if (!raw) return;
      st.setItem(dsKey, raw);
    } catch (e) {}
  }
  function knownAdd(g, id) {
    if (!g || !id) return;
    if (!Array.isArray(g.known)) g.known = [];
    if (g.known.indexOf(id) < 0) { g.known.push(id); saveGroup(g); }
  }
  function utf8Bytes(str) {
    str = String(str); var out = [];
    for (var i = 0; i < str.length; i++) {
      var cp = str.codePointAt(i);
      if (cp > 0xffff) i++;
      if (cp < 0x80) out.push(cp);
      else if (cp < 0x800) { out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63)); }
      else if (cp < 0x10000) { out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)); }
      else { out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63)); }
    }
    return out;
  }
  function sha256hex(str) {
    var bytes = utf8Bytes(str);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (var j = 7; j >= 0; j--) bytes.push(Math.floor(bitLen / Math.pow(2, 8 * j)) & 255);
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    function rrot(v, n) { return (v >>> n) | (v << (32 - n)); }
    var w = new Array(64);
    for (var c0 = 0; c0 < bytes.length; c0 += 64) {
      var t;
      for (t = 0; t < 16; t++) { var o = c0 + t * 4; w[t] = (bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]; }
      for (t = 16; t < 64; t++) {
        var s0 = rrot(w[t - 15], 7) ^ rrot(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rrot(w[t - 2], 17) ^ rrot(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c2 = H[2], d = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
        var S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        var maj = (a & b) ^ (a & c2) ^ (b & c2);
        var t2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c2; c2 = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c2) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + hh) | 0;
    }
    var out = "";
    for (var q = 0; q < 8; q++) out += (H[q] >>> 0).toString(16).padStart(8, "0");
    return out;
  }
  function normalizeCode(s) {
    s = String(s || "").toUpperCase();
    var out = "";
    for (var i = 0; i < s.length; i++) { var ch = s.charAt(i); if ((ch >= "A" && ch <= "Z") || (ch >= "0" && ch <= "9")) out += ch; }
    return out;
  }
  function formatCode(code) { code = normalizeCode(code); return code.length === 8 ? code.slice(0, 4) + "-" + code.slice(4) : code; }
  function gkeyOf(code) { return sha256hex("TableTopTracker-group-v1:" + normalizeCode(code)).slice(0, 40); }
  function genCode() {
    var s = "";
    for (var i = 0; i < 8; i++) s += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
    return s;
  }
  function toFS(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === "string") return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toFS) } };
    var fields = {};
    for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) fields[k] = toFS(v[k]);
    return { mapValue: { fields: fields } };
  }
  function fsFields(o) {
    var fl = {};
    for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) fl[k] = toFS(o[k]);
    return fl;
  }
  function fromFS(v) {
    if (!v) return null;
    if ("nullValue" in v) return null;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return parseFloat(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromFS);
    if ("mapValue" in v) { var o = {}; var fl = v.mapValue.fields || {}; for (var k in fl) o[k] = fromFS(fl[k]); return o; }
    return null;
  }
  async function apiFetch(url, opts) {
    var r = await fetch(url, opts || { method: "GET" });
    var body = null;
    try { body = await r.json(); } catch (e) {}
    if (!r.ok) {
      var msg = (body && body.error && body.error.message) || ("erreur HTTP " + r.status);
      if (r.status === 403) msg = "accès refusé par la base en ligne (règles Firebase ou clé API à vérifier)";
      var err = new Error(msg);
      err.status = r.status;
      throw err;
    }
    return body;
  }
  function docPath(c, gkey, coll, id) { return "projects/" + c.projectId + "/databases/(default)/documents/groups/" + gkey + "/" + coll + "/" + id; }
  async function commit(c, writes) {
    for (var i = 0; i < writes.length; i += 400) {
      var chunk = writes.slice(i, i + 400);
      await apiFetch(c.base + ":commit" + "?key=" + encodeURIComponent(c.apiKey), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes: chunk })
      });
    }
  }
  async function pullCollection(c, gkey, coll) {
    var out = {};
    var data = await apiFetch(c.base + "/groups/" + gkey + "/" + coll + "?key=" + encodeURIComponent(c.apiKey), null);
    (data.documents || []).forEach(function (d) {
      var id = d.name.split("/").pop();
      var o = {}; var fl = d.fields || {};
      for (var k in fl) o[k] = fromFS(fl[k]);
      out[id] = o;
    });
    return out;
  }
  function gameDoc(g) {
    return { name: g.name, bggId: g.bggId || null, complexity: g.complexity || 1, year: g.year || null,
      minPlayers: g.minPlayers || null, maxPlayers: g.maxPlayers || null, duration: g.duration || null,
      coop: !!g.coop, duel: !!g.duel, bestPlayers: g.bestPlayers || null, favorite: !!g.favorite,
      tags: g.tags || [], image: g.image || null, createdAt: g.createdAt || null };
  }
  function matchDoc(state, m) {
    var g = state.games.find(function (x) { return x.id === m.gameId; }) || {};
    return {
      gameId: m.gameId, gameName: g.name || null, bggId: g.bggId || null,
      date: m.date, notes: m.notes || "", coopResult: m.coopResult || null,
      teamScore: m.teamScore == null ? null : m.teamScore, createdAt: m.createdAt || null,
      entries: (m.entries || []).map(function (en) {
        var p = state.players.find(function (x) { return x.id === en.playerId; }) || {};
        return { playerId: en.playerId, player: p.name || null, score: en.score, rank: en.rank,
                 points: en.points, perf: en.perf || 0, isRecord: !!en.isRecord };
      })
    };
  }
  var merging = false;
  function mergeRemote(state, remote) {
    merging = true;
    var store = root.TTT.store;
    var res = { addedMatches: 0, addedPlayers: 0, addedGames: 0 };
    try {
      var pmap = {};
      Object.keys(remote.players).forEach(function (rid) {
        var rp = remote.players[rid];
        if (!rp || !rp.name) return;
        var lp = state.players.find(function (x) { return x.name.toLowerCase() === String(rp.name).toLowerCase(); });
        if (!lp) { lp = store.addPlayer(state, rp.name); res.addedPlayers++; }
        pmap[rid] = lp.id;
      });
      var gmap = {};
      Object.keys(remote.games).forEach(function (rid) {
        var rg = remote.games[rid];
        if (!rg || !rg.name) return;
        var lg = null;
        if (rg.bggId) lg = state.games.find(function (x) { return x.bggId === rg.bggId; });
        if (!lg) lg = state.games.find(function (x) { return x.name.toLowerCase() === String(rg.name).toLowerCase(); });
        if (!lg && root.TTT.share && root.TTT.share.namesSimilar) {
          lg = state.games.find(function (x) { return root.TTT.share.namesSimilar(x.name, rg.name); });
        }
        if (!lg) { lg = store.addGame(state, rg); res.addedGames++; }
        gmap[rid] = lg.id;
      });
      Object.keys(remote.matches).forEach(function (mid) {
        var rm = remote.matches[mid];
        if (!rm || !rm.date) return;
        if (state.matches.some(function (m) { return m.id === mid; })) return;
        var entries = [];
        var ok = true;
        (rm.entries || []).forEach(function (en) {
          if (en == null) return;
          var pid = pmap[en.playerId] || null;
          if (!pid && en.player) {
            var lp = state.players.find(function (x) { return x.name.toLowerCase() === String(en.player).toLowerCase(); });
            if (lp) pid = lp.id;
          }
          if (!pid) { ok = false; return; }
          var sc = typeof en.score === "number" ? en.score : parseFloat(en.score);
          if (isNaN(sc)) { ok = false; return; }
          entries.push({ playerId: pid, score: sc });
        });
        if (!ok || entries.length < 2) return;
        var gid = gmap[rm.gameId] || null;
        if (!gid && rm.gameName) {
          var gg = state.games.find(function (x) { return x.name.toLowerCase() === String(rm.gameName).toLowerCase(); });
          if (gg) gid = gg.id;
        }
        if (!gid) return;
        var dup = state.matches.some(function (m) {
          return m.gameId === gid && m.date === rm.date && m.entries.length === entries.length &&
            m.entries.every(function (e1) { return entries.some(function (x) { return x.playerId === e1.playerId && x.score === e1.score; }); });
        });
        if (dup) return;
        var added = store.addMatch(state, { gameId: gid, date: rm.date, notes: rm.notes || "",
          entries: entries, coopResult: rm.coopResult || null, teamScore: typeof rm.teamScore === "number" ? rm.teamScore : null });
        added.id = mid;
        store.save(state);
        res.addedMatches++;
      });
    } finally { merging = false; }
    return res;
  }
  async function pushMissing(state, g, pulled) {
    var c = conf();
    var writes = [];
    state.players.forEach(function (p) {
      if (pulled.players[p.id]) return;
      writes.push({ update: { name: docPath(c, g.gkey, "players", p.id),
        fields: fsFields({ name: p.name, color: p.color || null, createdAt: p.createdAt || null }) } });
    });
    state.games.forEach(function (ga) {
      if (pulled.games[ga.id]) return;
      writes.push({ update: { name: docPath(c, g.gkey, "games", ga.id), fields: fsFields(gameDoc(ga)) } });
    });
    state.matches.forEach(function (m) {
      if (pulled.matches[m.id]) return;
      writes.push({ update: { name: docPath(c, g.gkey, "matches", m.id), fields: fsFields(matchDoc(state, m)) } });
    });
    var n = 0;
    for (var i = 0; i < writes.length; i += 400) {
      var chunk = writes.slice(i, i + 400);
      await commit(c, chunk);
      n += chunk.length;
    }
    return n;
  }
  var inflight = false;
  async function syncNow(state) {
    var c = conf();
    var g = getGroup();
    if (!c) return { ok: false, reason: "Synchronisation non configurée (voir FIREBASE_SETUP.md)." };
    if (!g) return { ok: false, reason: "Aucun groupe rejoint." };
    if (inflight) return { ok: true, addedMatches: 0, addedPlayers: 0, addedGames: 0, pushed: 0, removedMatches: 0 };
    inflight = true;
    g.lastSync = Date.now();
    saveGroup(g);
    try {
      var pulled = {
        players: await pullCollection(c, g.gkey, "players"),
        games: await pullCollection(c, g.gkey, "games"),
        matches: await pullCollection(c, g.gkey, "matches")
      };
      var merged = mergeRemote(state, pulled);
      var store = root.TTT.store;
      var removed = 0;
      var remoteIds = {};
      Object.keys(pulled.matches).forEach(function (mid) { remoteIds[mid] = true; });
      var prevKnown = Array.isArray(g.known) ? g.known.slice() : [];
      merging = true;
      try {
        prevKnown.forEach(function (mid) {
          if (!remoteIds[mid] && state.matches.some(function (m) { return m.id === mid; })) {
            store.deleteMatch(state, mid);
            removed++;
          }
        });
      } finally { merging = false; }
      var pushed = await pushMissing(state, g, pulled);
      g.known = prevKnown.slice();
      Object.keys(remoteIds).forEach(function (mid) { if (g.known.indexOf(mid) < 0) g.known.push(mid); });
      state.matches.forEach(function (m) { if (g.known.indexOf(m.id) < 0) g.known.push(m.id); });
      saveGroup(g);
      if (merged.addedMatches > 0) markNewMatches(g.gkey, merged.addedMatches);
      return { ok: true, addedMatches: merged.addedMatches, addedPlayers: merged.addedPlayers,
        addedGames: merged.addedGames, pushed: pushed, removedMatches: removed };
    } finally { inflight = false; }
  }
  function afterMatchAdded(state, m) {
    try {
      var c = conf();
      var g = getGroup();
      if (!c || !g || merging) return;
      knownAdd(g, m.id);
      var writes = [{ update: { name: docPath(c, g.gkey, "matches", m.id), fields: fsFields(matchDoc(state, m)) } }];
      (m.entries || []).forEach(function (en) {
        var p = state.players.find(function (x) { return x.id === en.playerId; });
        if (p) writes.push({ update: { name: docPath(c, g.gkey, "players", p.id),
          fields: fsFields({ name: p.name, color: p.color || null, createdAt: p.createdAt || null }) } });
      });
      var ga = state.games.find(function (x) { return x.id === m.gameId; });
      if (ga) writes.push({ update: { name: docPath(c, g.gkey, "games", ga.id), fields: fsFields(gameDoc(ga)) } });
      commit(c, writes).catch(function (e) { try { console.warn("Sync push:", e); } catch (e2) {} });
    } catch (e) { try { console.warn("Sync:", e); } catch (e2) {} }
  }
  function afterMatchDeleted(id) {
    try {
      var c = conf();
      var g = getGroup();
      if (!c || !g || merging) return;
      commit(c, [{ delete: docPath(c, g.gkey, "matches", id) }])
        .catch(function (e) { try { console.warn("Sync delete:", e); } catch (e2) {} });
    } catch (e) { try { console.warn("Sync:", e); } catch (e2) {} }
  }
  async function createGroup(name) {
    requireConfig();
    var c = conf();
    var code = genCode();
    var g = { code: code, gkey: gkeyOf(code), name: String(name || "Mon groupe").trim().slice(0, 60) || "Mon groupe",
      joinedAt: new Date().toISOString(), lastSync: 0, known: [] };
    await commit(c, [{ update: { name: "projects/" + c.projectId + "/databases/(default)/documents/groups/" + g.gkey + "/meta/info",
      fields: fsFields({ name: g.name, createdAt: g.joinedAt, app: "TableTopTracker" }) } }]);
    adoptLocal(g);
    saveGroup(g);
    return formatCode(code);
  }
  async function joinGroup(input) {
    requireConfig();
    var c = conf();
    var code = normalizeCode(input);
    if (code.length !== 8) throw new Error("code invalide : il doit contenir 8 caractères (lettres et chiffres), ex. AB12-CD34");
    var gkey = gkeyOf(code);
    var meta;
    try {
      meta = await apiFetch(c.base + "/groups/" + gkey + "/meta/info" + "?key=" + encodeURIComponent(c.apiKey), null);
    } catch (e) {
      if (e.status === 404) throw new Error("aucun groupe ne correspond à ce code");
      throw e;
    }
    var o = {}; var fl = meta.fields || {};
    for (var k in fl) o[k] = fromFS(fl[k]);
    adoptLocal({ gkey: gkey });
    saveGroup({ code: code, gkey: gkey, name: o.name || "Groupe", joinedAt: new Date().toISOString(), lastSync: 0, known: [] });
    return o.name || "Groupe";
  }
  // v1.2.1 : la synchro automatique est desactivee (economie de lectures Firestore).
  // La reception des parties se fait uniquement via le bouton « Synchroniser maintenant ».
  function autoSync(page) { return; }

  var api = {
    configured: configured, getGroup: getGroup, createGroup: createGroup, joinGroup: joinGroup,
    leaveGroup: leaveGroup, listGroups: listGroups, setActive: setActive,
    removeGroup: removeGroup, storeKeySuffix: storeKeySuffix, syncNow: syncNow, autoSync: autoSync,
    newMatchesCount: newMatchesCount, clearNewMatches: clearNewMatches,
    normalizeCode: normalizeCode, formatCode: formatCode, gkeyOf: gkeyOf, genCode: genCode,
    sha256hex: sha256hex, toFS: toFS, fromFS: fromFS, matchDoc: matchDoc, gameDoc: gameDoc,
    mergeRemote: mergeRemote, pullCollection: pullCollection, docPath: docPath
  };
  root.TTT = root.TTT || {};
  root.TTT.sync = api;
  (function wrapStore() {
    var store = root.TTT && root.TTT.store;
    if (!store || store.__syncWrapped) return;
    store.__syncWrapped = true;
    var origAdd = store.addMatch;
    store.addMatch = function (state) {
      var m = origAdd.apply(store, arguments);
      try { afterMatchAdded(state, m); } catch (e) {}
      return m;
    };
    var origDel = store.deleteMatch;
    store.deleteMatch = function (state, id) {
      var r = origDel.apply(store, arguments);
      try { afterMatchDeleted(id); } catch (e) {}
      return r;
    };
  })();
})(typeof window !== "undefined" ? window : globalThis);
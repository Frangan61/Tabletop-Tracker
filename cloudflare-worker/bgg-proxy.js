// Relais BGG pour TableTop Tracker — a coller dans un Cloudflare Worker (voir WORKER_SETUP.md).
// Garde ton token BGG secret (variable BGG_TOKEN, type "Secret") et autorise les
// appels depuis le navigateur (CORS). Planns gratuit : 100 000 requetes/jour.
export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "*",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
    if (path !== "search" && path !== "thing") return new Response("Not found", { status: 404, headers: cors });
    const token = String(env.BGG_TOKEN || "").trim();
    if (!token) return new Response("BGG_TOKEN manquant (voir WORKER_SETUP.md)", { status: 500, headers: cors });
    const target = "https://boardgamegeek.com/xmlapi2/" + path + "?" + url.searchParams.toString();
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await fetch(target, {
        headers: {
          "User-Agent": "TableTopTracker/1.0 (https://github.com/Frangan61/Tabletop-Tracker)",
          "Authorization": "Bearer " + token,
          "Accept": "application/xml",
        },
      });
      if (r.status === 202) { await new Promise((res) => setTimeout(res, 2500)); continue; }
      const body = await r.text();
      return new Response(body, {
        status: r.status,
        headers: Object.assign({}, cors, { "Content-Type": "application/xml; charset=utf-8" }),
      });
    }
    return new Response("BGG sature (file d'attente)", { status: 503, headers: cors });
  },
};

/**
 * VK Photo Saver — Cloudflare Worker backend
 * Deploy as a Worker and set ALLOWED_ORIGIN to:
 * https://vitalya2078-cloud.github.io
 *
 * POST /api JSON: { method, params, access_token }
 * Allowed VK methods are intentionally restricted.
 */
const VK_API = "https://api.vk.ru/method/";
const VK_VERSION = "5.199";
const ALLOWED_METHODS = new Set([
  "users.get",
  "photos.getAlbums",
  "photos.get",
  "photos.copy",
  "wall.get",
  "wall.getById"
]);

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://vitalya2078-cloud.github.io";
    const origin = request.headers.get("Origin") || "";
    if (origin !== allowedOrigin) {
      return new Response("Origin not allowed", { status: 403 });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "600",
          "vary": "Origin"
        }
      });
    }
    if (request.method !== "POST") return json({ error: "POST required" }, 405, allowedOrigin);

    const url = new URL(request.url);
    if (url.pathname !== "/api") return json({ error: "Not found" }, 404, allowedOrigin);

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 20000) return json({ error: "Request too large" }, 413, allowedOrigin);
      body = JSON.parse(raw);
    } catch (_) {
      return json({ error: "Invalid JSON" }, 400, allowedOrigin);
    }

    const method = String(body.method || "");
    const token = String(body.access_token || "").trim();
    if (!ALLOWED_METHODS.has(method)) return json({ error: "VK method is not allowed" }, 400, allowedOrigin);
    if (!token || token.length > 4096) return json({ error: "Access token is missing or invalid" }, 400, allowedOrigin);

    const params = body.params && typeof body.params === "object" ? body.params : {};
    const form = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") form.set(key, String(value));
    }
    form.set("access_token", token);
    form.set("v", VK_VERSION);

    try {
      const upstream = await fetch(VK_API + encodeURIComponent(method), {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: form.toString()
      });
      const data = await upstream.json();
      // Never forward VK request_params; they may contain sensitive request details.
      if (data && data.error) {
        return json({
          error: {
            error_code: data.error.error_code,
            error_msg: data.error.error_msg || "VK API error"
          }
        }, 200, allowedOrigin);
      }
      return json(data, 200, allowedOrigin);
    } catch (_) {
      return json({ error: { error_msg: "Backend could not receive a valid response from VK API" } }, 502, allowedOrigin);
    }
  }
};

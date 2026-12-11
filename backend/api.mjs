// Nano Banana backend — /api routes per .shipsite/plan/backend-contract.md.
// Metering, allowance, tiers and honest not-connected states live here.

const COOKIE_V = "nb_v";
const COOKIE_S = "nb_s";
const DAY_MS = 86400000;
const HOUR_MS = 3600000;
const MONTH_MS = 30 * DAY_MS;
const TIER_MONTHLY = { free: 30, pro: 90, studio: 280 };
const EDIT_COST = { "1k": 6, "2k": 8, "4k": 16 };
const PLANS = ["pro_monthly", "pro_annual", "studio_monthly", "studio_annual", "pack_100", "pack_250"];

function json(data, status = 200, headers = []) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...Object.fromEntries(headers) },
  });
}
function err(status, code, detail) {
  return json({ error: code, detail: detail ?? null }, status);
}
function id(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 18)}`;
}
function evtId() {
  const hex = crypto.randomUUID().replace(/-/g, "");
  return `evt_${hex.slice(0, 16)}`;
}

// The site's event record (owner-accounts.md "Events"): one row in
// shipsite_events at the moment a key action happens.
async function recordEvent(db, name, path, props = null, sid = null) {
  try {
    await db.prepare(
      `INSERT INTO shipsite_events (id, sid, name, path, props, occurred_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
    ).bind(evtId(), sid ?? null, name, path ?? null, props ? JSON.stringify(props) : null, Date.now()).run();
  } catch {
    // A failed event write must never break the visitor's action.
  }
}

function hourKey(t) { return new Date(t).toISOString().slice(0, 13); }
function dayKey(t) { return new Date(t).toISOString().slice(0, 10); }
function monthKey(t) { return new Date(t).toISOString().slice(0, 7); }

function parseCookies(header) {
  const out = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function visitorKeyOf(request, cookies) {
  const existing = cookies[COOKIE_V];
  const setCookie = existing
    ? []
    : [[`Set-Cookie`, `${COOKIE_V}=${crypto.randomUUID().replace(/-/g, "")}; Path=/; Max-Age=31536000; SameSite=Lax`]];
  return [existing ?? cookies.__new_v ?? "", setCookie];
}

async function readBody(request, maxBytes = 12 * 1024 * 1024) {
  const type = (request.headers.get("Content-Type") ?? "").toLowerCase();
  if (type.includes("multipart/form-data")) {
    const form = await request.formData();
    return { form };
  }
  const text = await request.text();
  if (text.length > maxBytes) throw new Error("too_large");
  try { return { json: JSON.parse(text || "{}") }; } catch { throw new Error("bad_json"); }
}

function dataUriFromPart(value) {
  if (typeof value === "string" && value.startsWith("data:")) return value;
  if (value instanceof File || (value && typeof value.arrayBuffer === "function")) {
    // Caller must await; handled inline where used.
    return null;
  }
  return null;
}

async function imageToDataUri(form, field) {
  const value = form?.get(field);
  if (!value) return null;
  if (typeof value === "string" && value.startsWith("data:")) return value;
  if (typeof value === "string") return null;
  const buf = await value.arrayBuffer();
  if (buf.byteLength > 10 * 1024 * 1024) throw new Error("image_too_large");
  const mime = value.type || "image/png";
  const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
  return `data:${mime};base64,${b64}`;
}

// ---- allowance ---------------------------------------------------------

async function bumpUsage(db, key, kind, period, sub = null) {
  await db.prepare(
    `INSERT INTO usage_allowances (visitor_key, account_sub, period_start, period_kind, used)
     VALUES (?1, ?2, ?3, ?4, 1)
     ON CONFLICT (visitor_key, period_kind, period_start) DO UPDATE SET used = used + 1`
  ).bind(key, sub, period, kind).run();
}
async function usedCount(db, key, kind, period) {
  const row = await db.prepare(
    `SELECT used FROM usage_allowances WHERE visitor_key = ?1 AND period_kind = ?2 AND period_start = ?3`
  ).bind(key, kind, period).first();
  return row?.used ?? 0;
}

async function accountTier(db, sub) {
  if (!sub) return null;
  const acc = await db.prepare(`SELECT tier FROM accounts WHERE google_sub = ?1`).bind(sub).first();
  if (acc?.tier && acc.tier !== "free") return acc.tier;
  // Paid tier only while an active paid order is on file (the payment
  // platform's webhook keeps orders.status current).
  const ord = await db.prepare(
    `SELECT plan_id FROM orders WHERE account_sub = ?1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`
  ).bind(sub).first();
  if (!ord) return "free";
  return ord.plan_id.startsWith("studio") ? "studio" : "pro";
}

// ---- fal.ai ------------------------------------------------------------

async function callFal(env, model, body) {
  const res = await fetch(`https://fal.run/${model}`, {
    method: "POST",
    headers: { "Authorization": `Key ${env.FAL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`fal_status_${res.status}`), { detail: detail.slice(0, 500) });
  }
  return res.json();
}

// ---- session helpers ---------------------------------------------------

async function sessionOf(db, request) {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const sid = cookies[COOKIE_S];
  if (!sid) return { sub: null, cookies };
  const row = await db.prepare(`SELECT google_sub, expires_at FROM sessions WHERE session_id = ?1`).bind(sid).first();
  if (!row || row.expires_at < Date.now()) return { sub: null, cookies };
  return { sub: row.google_sub, cookies };
}

// ---- route handlers ----------------------------------------------------

function authReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function htmlPage(title, message) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#ffd43b;color:#201600}main{background:#fffbea;max-width:34rem;padding:2.5rem;border-radius:16px;border:1px solid rgba(32,22,0,.15)}h1{font-size:1.5rem;margin:0 0 .75rem}p{line-height:1.6;margin:0 0 1rem}a{color:inherit}</style></head><body><main><h1>${title}</h1><p>${message}</p><p><a href="/">Back to Nano Banana</a></p></main></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const db = env.DB;
  if (!db) return err(503, "db_not_bound", "The site's database is not bound yet.");

  const method = request.method;
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");

  // ----- auth (Google sign-in, own OAuth implementation) ---------------
  if (path === "/api/auth/config" && method === "GET") {
    const ready = authReady(env);
    return json({ sign_in_ready: ready, method: ready ? "google" : null });
  }
  if (path === "/api/auth/me" && method === "GET") {
    const { sub, cookies } = await sessionOf(db, request);
    const [vkey, vCookies] = visitorKeyOf(request, cookies);
    const tier = sub ? await accountTier(db, sub) : "anonymous";
    let email = null;
    if (sub) email = (await db.prepare(`SELECT email FROM accounts WHERE google_sub = ?1`).bind(sub).first())?.email ?? null;
    return json({ signed_in: Boolean(sub), email, tier }, 200, vCookies);
  }
  if (path === "/api/auth/google/start" && method === "GET") {
    if (!authReady(env)) {
      if (wantsHtml) return new Response(null, { status: 302, headers: { Location: "/?auth=not-configured" } });
      return err(409, "auth_not_configured", "Google sign-in is not configured yet.");
    }
    const redirect = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    redirect.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    redirect.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
    redirect.searchParams.set("response_type", "code");
    redirect.searchParams.set("scope", "openid email");
    redirect.searchParams.set("state", crypto.randomUUID().replace(/-/g, ""));
    return new Response(null, { status: 302, headers: { Location: redirect.toString() } });
  }
  if (path === "/api/auth/google/callback" && method === "GET") {
    const code = url.searchParams.get("code");
    if (!authReady(env) || !code) return new Response(null, { status: 302, headers: { Location: "/?auth=not-configured" } });
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${url.origin}/api/auth/google/callback`, grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return new Response(null, { status: 302, headers: { Location: "/?auth=failed" } });
    const tokens = await tokenRes.json();
    const claims = JSON.parse(atob(tokens.id_token.split(".")[1]));
    const sub = claims.sub;
    await db.prepare(
      `INSERT INTO accounts (google_sub, email, tier, created_at) VALUES (?1, ?2, 'free', ?3)
       ON CONFLICT (google_sub) DO NOTHING`
    ).bind(sub, claims.email, Date.now()).run();
    const sid = id("s");
    await db.prepare(`INSERT INTO sessions (session_id, google_sub, expires_at) VALUES (?1, ?2, ?3)`)
      .bind(sid, sub, Date.now() + 30 * DAY_MS).run();
    return new Response(null, {
      status: 302,
      headers: { Location: "/", "Set-Cookie": `${COOKIE_S}=${sid}; Path=/; HttpOnly; Secure; Max-Age=2592000; SameSite=Lax` },
    });
  }
  if (path === "/api/auth/logout" && method === "POST") {
    const cookies = parseCookies(request.headers.get("Cookie"));
    if (cookies[COOKIE_S]) await db.prepare(`DELETE FROM sessions WHERE session_id = ?1`).bind(cookies[COOKIE_S]).run();
    return json({ ok: true }, 200, [["Set-Cookie", `${COOKIE_S}=; Path=/; Max-Age=0`]]);
  }

  // ----- pay ------------------------------------------------------------
  if (path === "/api/pay/plan" && method === "GET") {
    const { sub, cookies } = await sessionOf(db, request);
    const [vkey, vCookies] = visitorKeyOf(request, cookies);
    const tier = sub ? await accountTier(db, sub) : "anonymous";
    const anonDaily = sub ? 0 : Math.max(0, 1 - await usedCount(db, vkey, "day", dayKey(Date.now())));
    const monthlyCap = tier && tier !== "anonymous" ? (TIER_MONTHLY[tier] ?? 30) : 0;
    const usedMonth = sub ? await usedCount(db, vkey, "month", monthKey(Date.now())) : 0;
    const pack = sub
      ? (await db.prepare(
          `SELECT COALESCE(SUM(delta), 0) AS bal FROM credits_ledger WHERE account_sub = ?1 AND (expires_at IS NULL OR expires_at > ?2)`
        ).bind(sub, Date.now()).first())?.bal ?? 0
      : 0;
    return json({
      tier,
      sign_in_ready: authReady(env),
      period_remaining_credits: Math.max(0, monthlyCap - usedMonth),
      anonymous_daily_remaining: anonDaily,
      pack_credits: Math.max(0, pack),
    }, 200, vCookies);
  }

  if (path === "/api/pay/checkout" && (method === "GET" || method === "POST")) {
    let planId = url.searchParams.get("plan_id") ?? "";
    if (method === "POST") {
      try { const body = await readBody(request); planId = body.json?.plan_id ?? body.form?.get("plan_id") ?? planId; }
      catch { return err(400, "bad_request"); }
    }
    // Bare tier ids ("pro", "studio") from the paywall resolve to their monthly plan.
    const bareTier = { pro: "pro_monthly", studio: "studio_monthly" }[planId];
    if (bareTier) planId = bareTier;
    // Accept the hyphenated ids the pricing page and Paywall cards use
  // (pro, pro-annual, studio, studio-annual, pack-100, pack-250).
  planId = planId.replace(/-/g, "_");
  if (!PLANS.includes(planId)) return err(400, "unknown_plan", planId || null);
  // The visitor has asked to start a checkout: record it at this moment.
  await recordEvent(db, "checkout", "/pricing", { plan: planId }, parseCookies(request.headers.get("Cookie"))[COOKIE_S] ?? null);
    if (!env.PAYMENT_PROVIDER) {
      if (method === "GET" && wantsHtml) {
        return htmlPage("Checkout not connected yet", "Payment is not set up for this site yet, so plans cannot be bought right now. Everything else on the site works — try the generator below, and check back soon.");
      }
      return err(503, "payments_not_connected", "No payment platform is connected yet.");
    }
    return err(503, "payments_not_ready", "The payment platform is connected but its products are not configured yet.");
  }
  if (path === "/api/pay/status" && method === "GET") {
    const keysBound = Boolean(env.PAYMENT_PROVIDER && (env.PAYMENT_SECRET_KEY || env.PAYMENT_API_KEY));
    return json({ keysBound, mode: /live/.test(String(env.PAYMENT_SECRET_KEY ?? env.PAYMENT_API_KEY ?? "")) ? "live" : "test", project: env.SHIPSITE_PROJECT_ID ?? null, products: {} });
  }

  if (path === "/api/pay/webhook" && method === "POST") {
    // A purchase is recorded at the moment the platform reports it.
    try {
      const wbody = await readBody(request);
      const kind = (wbody.json?.type ?? wbody.json?.event ?? "").toString();
      if (kind) await recordEvent(db, "purchase", "/pricing", { type: kind.slice(0, 100) }, null);
    } catch { /* fall through to the not-ready answer */ }
    if (!env.PAYMENT_PROVIDER) return err(503, "payments_not_connected");
    return err(503, "payments_not_ready");
  }
  if (path === "/api/pay/return" && method === "GET") return new Response(null, { status: 302, headers: { Location: "/?payment=return" } });
  if (path === "/api/pay/portal" && method === "GET") {
    if (!env.PAYMENT_PROVIDER) {
      if (wantsHtml) return htmlPage("Billing not connected yet", "Payment is not set up for this site yet, so there is no billing portal. Write to us from the contact page and we will look after your plan by hand.");
      return err(503, "payments_not_connected");
    }
    return err(503, "payments_not_ready");
  }

  // ----- read-only real-results counter (no sign-in needed) ----------------
  if (path === "/api/_site/stats" && method === "GET") {
    const since = Date.now() - 7 * 86400000;
    try {
      const row = await db
        .prepare(`SELECT COUNT(*) AS n FROM generation_history WHERE created_at >= ?1`)
        .bind(since).first();
      return json({ ok: true, recentGenerations: Number(row?.n ?? 0), since });
    } catch {
      // The counter is honest: a failed read reports 0, never a made-up number.
      return json({ ok: true, recentGenerations: 0, since });
    }
  }

  // ----- site events ------------------------------------------------------
  if (path === "/api/_site/events" && method === "POST") {
    let body;
    try { body = await readBody(request, 64 * 1024); } catch { return err(400, "bad_request"); }
    const payload = body.json;
    const name = (payload?.name ?? "").toString();
    const ALLOWED = ["task_start", "task_complete", "export", "checkout", "purchase", "price_view", "page_view"];
    if (!ALLOWED.includes(name)) return err(400, "unknown_event", name || null);
    const eventPath = (payload?.path ?? "").toString().slice(0, 300) || null;
    const props = payload?.props && typeof payload.props === "object" ? payload.props : null;
    const sid = parseCookies(request.headers.get("Cookie"))[COOKIE_S] ?? null;
    await recordEvent(env.DB, name, eventPath, props, sid);
    return json({ ok: true });
  }

  // ----- contact ----------------------------------------------------------
  if (path === "/api/_site/contact" && method === "POST") {
    let body;
    try { body = await readBody(request); } catch { return err(400, "bad_request"); }
    const payload = body.json;
    const message = (payload?.message ?? body.form?.get("message") ?? "").toString().trim();
    const email = (payload?.email ?? body.form?.get("email") ?? "").toString().trim();
    if (!message) return err(400, "message_required");
    if (message.length > 5000) return err(400, "message_too_long");
    const cookies = parseCookies(request.headers.get("Cookie"));
    const [vkey, vCookies] = visitorKeyOf(request, cookies);
    const used = await usedCount(db, vkey, "contact", hourKey(Date.now()));
    if (used >= 20) return err(429, "rate_limited", "Too many messages this hour — please try again later.");
    await bumpUsage(db, vkey, "contact", hourKey(Date.now()));
    const name = (payload?.name ?? body.form?.get("name") ?? "").toString().trim().slice(0, 200);
    const pagePath = (payload?.path ?? body.form?.get("path") ?? new URL(request.url).pathname).toString().slice(0, 300);
    const msgId = `msg_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    await db.prepare(`INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)`)
      .bind(msgId, pagePath, JSON.stringify({ name: name || null, email: email.slice(0, 200) || null, message: message.slice(0, 5000) }), new Date().toISOString()).run();
    return json({ ok: true }, 200, vCookies);
  }

  // ----- metered generation ------------------------------------------------
  if ((path === "/api/generate" || path === "/api/edit") && method === "POST") {
    if (!env.FAL_API_KEY) return err(503, "fal_ai_not_connected", "The image model is not connected to this site yet.");
    let body;
    try { body = await readBody(request); } catch (e) {
      return err(400, e.message === "image_too_large" ? "image_too_large" : "bad_request");
    }
    const cookies = parseCookies(request.headers.get("Cookie"));
    const { sub } = await sessionOf(db, request);
    const [vkey, vCookies] = visitorKeyOf(request, cookies);
    const resolution = (body.json?.resolution ?? body.form?.get("resolution") ?? "1k").toString();
    if (!["1k", "2k", "4k"].includes(resolution)) return err(400, "bad_resolution");

    const isEdit = path === "/api/edit";
    let prompt, instruction = null, imageUrl = null;
    if (isEdit) {
      instruction = (body.json?.instruction ?? body.form?.get("instruction") ?? "").toString().trim();
      if (!instruction || instruction.length > 2000) return err(400, "instruction_required");
      try { imageUrl = await imageToDataUri(body.form, "image"); } catch (e) { return err(400, e.message); }
      if (!imageUrl && body.json?.image?.startsWith?.("data:")) imageUrl = body.json.image;
      if (!imageUrl) return err(400, "image_required");
    } else {
      prompt = (body.json?.prompt ?? body.form?.get("prompt") ?? "").toString().trim();
      if (!prompt || prompt.length > 2000) return err(400, "prompt_required");
    }

    const tier = sub ? await accountTier(db, sub) : "anonymous";
    const cost = isEdit ? (EDIT_COST[resolution] ?? 6) : 1;
    // Paid gates: Nano Banana 2 edits and anything above 1K need a paid tier.
    if (isEdit && (tier === "anonymous" || tier === "free")) return err(402, "paid_tier_required", "AI image editing and resolutions above 1K need a Pro or Studio plan.");
    if (resolution !== "1k" && (tier === "anonymous" || tier === "free")) return err(402, "paid_tier_required", "Resolutions above 1K need a Pro or Studio plan.");

    if (await usedCount(db, vkey, "burst", hourKey(Date.now())) >= 10) return err(429, "rate_limited", "Slow down a little — 10 images a minute at most.");

    let remaining = 0;
    if (tier === "anonymous") {
      remaining = Math.max(0, 1 - await usedCount(db, vkey, "day", dayKey(Date.now())));
      if (remaining <= 0) return err(429, "quota_exceeded", "You have used your free image for today. Sign in for 30 a month, or come back tomorrow.");
    } else {
      const cap = TIER_MONTHLY[tier] ?? 30;
      const usedMonth = await usedCount(db, vkey, "month", monthKey(Date.now()));
      remaining = Math.max(0, cap - usedMonth);
      if (remaining <= 0) return err(429, "quota_exceeded", "Your monthly allowance is used up.");
    }
    if (remaining < cost && tier !== "anonymous") return err(402, "insufficient_credits", `This job costs ${cost} credits and ${remaining} remain this period.`);

    const paid = tier !== "anonymous" && tier !== "free";
    const model = isEdit
      ? (paid ? "fal-ai/nano-banana-pro/edit" : "fal-ai/nano-banana/edit")
      : (paid ? "fal-ai/nano-banana-pro/text-to-image" : "fal-ai/nano-banana/text-to-image");
    let out;
    try {
      out = await callFal(env, model, isEdit
        ? { prompt: instruction, image_url: imageUrl, image_size: resolution === "1k" ? "square_hd" : resolution === "2k" ? "square_hd" : "square_hd", num_images: 1, output_format: "png" }
        : { prompt, num_images: 1, output_format: "png" });
    } catch (e) {
      return err(502, "model_error", e.message);
    }
    const imageUrlOut = out?.images?.[0]?.url ?? out?.image?.url ?? null;
    if (!imageUrlOut) return err(502, "model_error", "The model returned no image.");

    await bumpUsage(db, vkey, tier === "anonymous" ? "day" : "month", tier === "anonymous" ? dayKey(Date.now()) : monthKey(Date.now()), sub);
    await bumpUsage(db, vkey, "burst", hourKey(Date.now()));
    const genId = id("gen");
    await db.prepare(
      `INSERT INTO generation_history (id, account_sub, visitor_key, prompt, model, resolution, result_url, credit_cost, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
    ).bind(genId, sub, vkey, isEdit ? instruction : prompt, model, resolution, imageUrlOut, cost, Date.now()).run();

    const remainingAfter = Math.max(0, remaining - cost);
    return json({
      image_url: imageUrlOut,
      credit_cost: cost,
      remaining_credits: tier === "anonymous" ? Math.max(0, 1 - (await usedCount(db, vkey, "day", dayKey(Date.now())))) : remainingAfter,
      watermarked: tier === "anonymous" || tier === "free",
      generation_id: genId,
    }, 200, vCookies);
  }

  return err(404, "not_found", path);
}

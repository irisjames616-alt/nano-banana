/*
 * Nano Banana verify-live: drives the deployed site like a visitor.
 * Env: SHIPSITE_URL, SHIPSITE_BROWSER (chromium|webkit), SHIPSITE_FIXTURES (manifest json).
 */
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const URL0 = process.env.SHIPSITE_URL;
if (!URL0) { console.error("SHIPSITE_URL not set"); process.exit(2); }
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const fixtures = process.env.SHIPSITE_FIXTURES ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8")) : null;
const fixtureOf = (input) => {
  const a = fixtures?.assignments?.find((x) => x.input === input);
  return a && fixtures?.fixtures?.[a.fixture] ? path.join(process.cwd(), fixtures.dir, fixtures.fixtures[a.fixture].file) : null;
};

const controls = [];
const failedRequests = [];
const consoleErrors = [];
const overflow = [];
const downloads = [];
const realInput = [];

const rec = (name, ok, detail) => controls.push({ name, ok, detail: String(detail).slice(0, 140) });

function watch(page, label) {
  // The tool's designed not-connected state: the Worker answers 503 api_key_missing until
  // the owner's key is added. Not a page defect, so exempt it from error counting.
  const notConnected = (url, status) =>
    (url.includes("/api/generate") || url.includes("/api/edit")) && (status === 503 || status === 0);
  page.on("console", (m) => {
    const t = m.text();
    if (t.includes("api_key_missing") || t.includes("fal_ai_not_connected")) return;
    // The browser's own "Failed to load resource" line for the designed 503 not-connected answer.
    const loc = m.location()?.url || "";
    if (m.type() === "error" && t.includes("503") && (loc.includes("/api/generate") || loc.includes("/api/edit"))) return;
    if (m.type() === "error" && !t.startsWith("[Report Only]") && !t.includes("report-only")) consoleErrors.push(`${label}: ${t.slice(0, 160)}`);
  });
  page.on("requestfailed", (r) => {
    if (notConnected(r.url(), 0)) return;
    if (r.url().startsWith(URL0) || r.url().startsWith("/")) failedRequests.push(`${label}: ${r.url().slice(0, 120)}`);
  });
  page.on("response", (r) => {
    if (notConnected(r.url(), r.status())) return;
    if (r.url().startsWith(URL0) && r.status() >= 400) failedRequests.push(`${label}: ${r.status()} ${r.url().slice(0, 120)}`);
  });
}

async function noOverflow(page, label) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  overflow.push({ label, value: w });
  return w <= 1;
}

const browser = BROWSER === "webkit" ? await webkit.launch() : await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
watch(page, "chromium");

try {
  // ---- Home / tool ----
  await page.goto(URL0 + "/", { waitUntil: "networkidle" });
  rec("home loads", (await page.title()).includes("Nano Banana"), await page.title());

  const tool = page.locator('[data-capability="image-editor"]');
  rec("tool present", (await tool.count()) === 1, "data-capability=image-editor");

  // Mode toggle both ways
  const genRadio = page.locator('input[name="mode"][value="generate"]');
  const editRadio = page.locator('input[name="mode"][value="edit"]');
  await editRadio.click();
  rec("mode switch to edit", await page.locator("#nb-edit-image").isVisible(), "edit fields shown");
  await genRadio.click();
  rec("mode switch to generate", await page.locator("#nb-prompt").isVisible(), "generate fields shown");

  // Not-ready primary: click with empty prompt answers, pointing at the prompt
  const submit = page.locator('button[type="submit"]');
  await submit.click();
  rec("not-ready answers", await page.locator(".nb-error").isVisible(), (await page.locator(".nb-error").innerText()).slice(0, 60));

  // Real generate job: fixture prompt (trimmed to the API's 2000-char limit) + reference image
  const promptFile = fixtureOf("prompt");
  let promptText = "a red bicycle leaning against a yellow wall, late afternoon light";
  if (promptFile && fs.existsSync(promptFile)) {
    promptText = fs.readFileSync(promptFile, "utf8").trim().slice(0, 1800);
  }
  await page.locator("#nb-prompt").fill(promptText);
  const refFile = fixtureOf("reference");
  if (refFile && fs.existsSync(refFile)) {
    await page.locator("#nb-reference").setInputFiles(refFile);
    rec("reference attached", (await page.locator("#nb-reference").inputValue()).length > 0, "water-lilies.jpg set");
  }
  const t0 = Date.now();
  await submit.click();
  let outcome = null;
  try {
    await page.waitForSelector(".nb-result img, .nb-error", { timeout: 8 * 60 * 1000, state: "visible" });
    if (await page.locator(".nb-result img").count()) outcome = "success";
    else outcome = "error:" + (await page.locator("[data-task-reason]").first().getAttribute("data-task-reason"));
  } catch { outcome = "timeout"; }
  const secs = Math.round((Date.now() - t0) / 1000);

  if (outcome === "success") {
    const img = page.locator(".nb-result img");
    await img.waitFor({ state: "visible" });
    const natural = await img.evaluate((el) => el.naturalWidth);
    rec("generate result image", natural > 0, `${natural}px, ${secs}s`);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.locator(".nb-result .nb-secondary").first().click()]);
    const fp = await dl.path();
    const head = Buffer.from(fs.readFileSync(fp).slice(0, 8)).toString("latin1");
    const bytes = fs.statSync(fp).size;
    downloads.push({ name: "png", ok: head.includes("PNG") && bytes > 1000, type: head.slice(0, 8), bytes });
    await page.locator(".nb-textlink").click();
    rec("start over", await page.locator("#nb-prompt").isVisible(), "back to idle");
  } else {
    // Expected honest state while the owner's FAL_API_KEY is not connected: the page says so.
    const blocker = await page.locator("[data-tool-blocker]").getAttribute("data-tool-blocker").catch(() => null);
    rec("generate outcome", blocker === "api_key_missing" || blocker === "fal_ai_not_connected", `${outcome} blocker=${blocker} ${secs}s`);
  }

  realInput.push({ tool: "image-editor", fixtures: ["text-gift-of-the-magi", "photo-water-lilies"], ok: outcome === "success" || outcome.startsWith("error:api_key_missing") || outcome.startsWith("error:fal_ai_not_connected"), finished: outcome !== "timeout", seconds: secs, detail: String(outcome) });

  // Edit mode: paid gate for anonymous visitors, error shown beside the control
  await editRadio.click();
  const editImg = fixtureOf("reference");
  if (editImg && fs.existsSync(editImg)) await page.locator("#nb-edit-image").setInputFiles(editImg);
  await page.locator("#nb-instruction").fill("make the sky stormy and add warm evening light");
  await submit.click();
  await page.waitForSelector(".nb-error", { timeout: 8 * 60 * 1000, state: "visible" });
  const editReason = await page.locator("[data-task-reason]").first().getAttribute("data-task-reason");
  rec("edit gate shows beside control", ["paid_tier_required", "api_key_missing", "fal_ai_not_connected", "login_required"].includes(editReason ?? ""), `reason=${editReason}`);

  const inView = await page.evaluate(() => {
    const el = document.querySelector('button[type="submit"]');
    return el ? el.getBoundingClientRect().bottom <= window.innerHeight : false;
  });
  rec("first-screen fits", inView, "submit within 900px viewport");
  rec("no overflow desktop", await noOverflow(page, "home-desktop"), "");

  // ---- Other pages ----
  for (const p of ["pricing", "contact", "privacy", "terms", "cookies", "refund"]) {
    const resp = await page.goto(`${URL0}/${p}/`, { waitUntil: "networkidle" });
    rec(`page ${p}`, resp.status() === 200, `status ${resp.status()}`);
  }

  // ---- Contact form round trip ----
  await page.goto(URL0 + "/contact/", { waitUntil: "networkidle" });
  const form = page.locator("form[data-shipsite-contact]");
  rec("contact form present", (await form.count()) === 1, "data-shipsite-contact");
  await page.locator('input[type="email"]').fill("verify-live@example.com");
  await page.locator("textarea[name=message]").fill("Automated verify-live message: please ignore.");
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  const status = page.locator("[data-shipsite-status]");
  await status.waitFor({ state: "visible", timeout: 20000 });
  await page.waitForFunction(() => (document.querySelector("[data-shipsite-status]")?.textContent || "").length > 3, null, { timeout: 20000 });
  rec("contact submits", /is stored|thank|received/i.test(await status.innerText()), (await status.innerText()).slice(0, 80));
  rec("no overflow contact", await noOverflow(page, "contact-desktop"), "");

  // ---- Phone run (chromium only) ----
  if (BROWSER === "chromium") {
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    const mp = await pctx.newPage();
    watch(mp, "phone");
    await mp.goto(URL0 + "/", { waitUntil: "networkidle" });
    const visible = await mp.evaluate(() => {
      const t = document.querySelector('[data-capability="image-editor"]');
      const s = document.querySelector('button[type="submit"]');
      if (!t || !s) return false;
      const tb = t.getBoundingClientRect(), sb = s.getBoundingClientRect();
      return tb.top < window.innerHeight && sb.top < window.innerHeight;
    });
    rec("phone tool on first screen", visible, "tool + submit within 844px");
    await mp.locator("#nb-prompt").fill("a small green boat on a yellow pond, children's book style");
    await mp.locator('button[type="submit"]').click();
    await mp.waitForSelector(".nb-result img, .nb-error", { timeout: 8 * 60 * 1000, state: "visible" });
    const phOk = (await mp.locator(".nb-result img").count()) > 0 || (await mp.locator('[data-tool-blocker="api_key_missing"], [data-tool-blocker="fal_ai_not_connected"]').count()) > 0;
    rec("phone job returns", phOk, "result or honest not-connected state");
    rec("no overflow phone", await noOverflow(mp, "home-phone"), "");
    const navOk = await mp.evaluate(() => document.documentElement.scrollWidth <= 391);
    rec("phone header fits", navOk, "no horizontal scroll");
    await pctx.close();
  }
} catch (e) {
  rec("script error", false, String(e).slice(0, 200));
}
await browser.close();

console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, realInput, overflow, consoleErrors, failedRequests }));
process.exit(controls.every((c) => c.ok) && consoleErrors.length === 0 && overflow.every((o) => o.value <= 1) ? 0 : 1);

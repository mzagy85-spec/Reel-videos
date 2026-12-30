#!/usr/bin/env node
// Records the picture of the narrated pitch video: the real book (Arabic) in a tablet frame, a pointer that
// uses it step by step, a panel that names each step, captions, and full-screen boards for the pitch itself.
//
//   node e2e/explainer/record.mjs <work_dir>             real-time take  -> <work_dir>/take.mp4 + run.json
//   node e2e/explainer/record.mjs <work_dir> --rehearse  fast pass, no video -> <work_dir>/stills/*.png
//
// The book must be served first (npm run build && npx vite preview). Timing comes from timings.json:
// each scene starts its captions when its audio would start, and every cue is tied to a phrase.
// assemble.py then lays the voice over the take at the scene times logged in run.json.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const WORK = path.resolve(process.argv[2] ?? 'explainer-work');
const REHEARSE = process.argv.includes('--rehearse');
const ORIGIN = process.env.BOOK_ORIGIN ?? 'http://localhost:4173';
const FPS = 30;
const S = 1.5; // the stage is drawn at 150%
fs.mkdirSync(path.join(WORK, 'stills'), { recursive: true });

const T = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(HERE, 'timings.json'), 'utf8')).scenes.map((s) => [s.id, s]));
const assets = fs.readdirSync(path.join(ROOT, 'dist/assets'));
const asset = (re) => { const f = assets.find((x) => re.test(x)); if (!f) throw new Error(`dist asset not found: ${re}`); return '/assets/' + f; };
const stageHtml = fs.readFileSync(path.join(HERE, 'stage.html'), 'utf8')
  .replace('__FONT_REGULAR__', asset(/^cairo-Regular.*woff2$/)).replace('__FONT_SEMIBOLD__', asset(/^cairo-SemiBold.*woff2$/)).replace('__FONT_BOLD__', asset(/^cairo-Bold.*woff2$/))
  .replace('__LOGO_WHITE__', asset(/^gb-logo-white.*svg$/)).replace('__BOOK_URL__', '/?lang=ar#/page/1');

// ---- clock ---------------------------------------------------------------------------------------
const SPEED = REHEARSE ? 0.12 : 1;
const real = () => Date.now() / 1000;
let t0 = real();
const vt = () => (real() - t0) / SPEED; // seconds on the video timeline
const sleep = (s) => new Promise((r) => setTimeout(r, Math.max(0, s) * 1000 * SPEED));
const until = (t) => sleep(t - vt());
const problems = [];
const run = { fps: FPS, scenes: [], clicks: [], whooshes: [] };

// ---- browser -------------------------------------------------------------------------------------
const browser = await chromium.launch();
const shots = {};
{ // Screenshots of the book for the device mock-ups on the "where families find it" board.
  const grab = async (name, w, h, hash, sel) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const p = await c.newPage(); await p.goto(`${ORIGIN}/?lang=ar#/page/${hash}`); await p.waitForSelector('#page-heading, .cover-art'); await p.waitForTimeout(500);
    if (sel) { await p.locator(sel).first().evaluate((el) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 76); }); await p.waitForTimeout(300); }
    shots[name] = await p.screenshot({ type: 'png' }); await c.close();
  };
  await grab('web', 1180, 700, 1); await grab('phone', 390, 790, 1); await grab('phone-game', 390, 790, 7, '.shop-activity');
}
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
const page = await ctx.newPage();
page.on('pageerror', (e) => problems.push(`PAGEERROR ${e.message}`));
await page.route('**/__stage.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: stageHtml }));
await page.route('**/__shot/*.png', (r) => r.fulfill({ contentType: 'image/png', body: shots[path.basename(new URL(r.request().url()).pathname, '.png')] }));
await page.goto(`${ORIGIN}/__stage.html`);
const frame = page.frame({ name: 'book' });
await frame.waitForSelector('.cover-art');
await page.evaluate(() => document.fonts.ready);
await frame.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; return document.fonts.ready; });
const IB = await page.locator('#book').boundingBox(); // the iframe on the 1920 x 1080 page
const K = IB.width / 720;                             // iframe px -> page px
const st = (fn, arg) => page.evaluate(fn, arg);

// ---- helpers: find, scroll, point, tap, drag -----------------------------------------------------
const loc = (target) => (typeof target === 'string' ? frame.locator(target).first() : target);
const label = (target) => (typeof target === 'string' ? target : String(target));
// Pages load their activity lazily, so wait a moment for a target before calling it missing.
async function found(target) {
  const l = loc(target);
  await l.waitFor({ state: 'attached', timeout: 4000 }).catch(() => {});
  if (await l.count()) return l;
  problems.push(`MISSING ${label(target)}`); return null;
}
async function rect(target) {
  const l = await found(target); if (!l) return null;
  // `chrome` marks the book's own top bar and pager, which never scroll.
  const r = await l.evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, chrome: !!el.closest('.topbar, .pager') }; });
  return { fy: r.y, fh: r.h, chrome: r.chrome, x: IB.x + r.x * K, y: IB.y + r.y * K, w: r.w * K, h: r.h * K };
}
const SAFE_TOP = 70, SAFE_BOTTOM = 786; // inside the iframe: below the top bar, above the pager
// Scroll the book so the element's top sits `top` px below the iframe's top edge. Eased, about 900 px/s.
async function reveal(target, top = 84, instant = false) {
  const l = await found(target); if (!l) return;
  await st(() => stage.ring(null));
  await l.evaluate((el, { top, instant }) => new Promise((res) => {
    const se = document.scrollingElement; const from = se.scrollTop;
    const to = Math.max(0, Math.min(se.scrollHeight - se.clientHeight, from + el.getBoundingClientRect().top - top));
    const dist = Math.abs(to - from);
    if (instant || dist < 3) { se.scrollTop = to; return res(); }
    const dur = Math.min(1300, Math.max(420, (dist / 900) * 1000)); const start = performance.now();
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const step = (now) => { const p = Math.min(1, (now - start) / dur); se.scrollTop = from + (to - from) * ease(p); if (p < 1) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  }), { top, instant: instant || REHEARSE });
}
async function visible(target) {
  let r = await rect(target); if (!r) return null;
  if (!r.chrome && (r.fy < SAFE_TOP || r.fy + r.fh > SAFE_BOTTOM)) {
    await reveal(target, Math.max(SAFE_TOP + 14, Math.min(300, (SAFE_BOTTOM + SAFE_TOP - r.fh) / 2)));
    r = await rect(target);
    if (r.fy < SAFE_TOP - 2 || r.fy + Math.min(r.fh, 60) > SAFE_BOTTOM + 2) problems.push(`OFFSCREEN ${label(target)}`);
  }
  return r;
}
async function glide(x, y, mode) { const d = await st(([x, y, m]) => stage.move(x, y, m), [x / S, y / S, mode]); await sleep(d); }
// Move to the control, dwell, press. `fast` is for a run of taps on neighbours.
async function tap(target, { fast = false, rapid = false, dx = 0.5, dy = 0.5 } = {}) {
  const r = await visible(target); if (!r) return;
  const x = r.x + r.w * dx, y = r.y + r.h * dy;
  await glide(x, y, rapid ? 'rapid' : fast ? 'fast' : undefined);
  await sleep(rapid ? 0.04 : fast ? 0.1 : 0.3);
  await st(([x, y]) => { stage.press(true); stage.pulse(x, y); }, [x / S, y / S]);
  await page.mouse.click(x, y);
  run.clicks.push(+vt().toFixed(3));
  await sleep(0.11); await st(() => stage.press(false));
  await sleep(rapid ? 0.05 : fast ? 0.06 : 0.22);
}
// Rest the pointer beside something without pressing it.
async function point(target, { dx = 0.5, dy = 0.5 } = {}) { const r = await visible(target); if (!r) return; await glide(r.x + r.w * dx, r.y + r.h * dy); }
async function ring(target, pad = 0) {
  const r = await visible(target); if (!r) return;
  await st((q) => stage.ring(q), { x: r.x / S - pad, y: r.y / S - pad, w: r.w / S + 2 * pad, h: r.h / S + 2 * pad });
}
// One outline around two elements, for "these two are on the list".
async function ring2(a, b, pad = 0) {
  const p = await visible(a), q = await rect(b); if (!p || !q) return;
  const x = Math.min(p.x, q.x), y = Math.min(p.y, q.y), w = Math.max(p.x + p.w, q.x + q.w) - x, h = Math.max(p.y + p.h, q.y + q.h) - y;
  await st((r) => stage.ring(r), { x: x / S - pad, y: y / S - pad, w: w / S + 2 * pad, h: h / S + 2 * pad });
}
const unring = () => st(() => stage.ring(null));
async function drag(from, to) {
  const a = await visible(from), b = await rect(to); if (!a || !b) return;
  const ax = a.x + a.w / 2, ay = a.y + a.h * 0.4, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  await glide(ax, ay); await sleep(0.3);
  await st(() => stage.press(true)); await page.mouse.move(ax, ay); await page.mouse.down(); run.clicks.push(+vt().toFixed(3));
  const N = 22; const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  for (let i = 1; i <= N; i++) {
    const e = ease(i / N), x = ax + (bx - ax) * e, y = ay + (by - ay) * e;
    await page.mouse.move(x, y); await st(([x, y]) => stage.move(x, y, 'instant'), [x / S, y / S]); await sleep(0.02);
  }
  await sleep(0.15); await page.mouse.up(); await st(() => stage.press(false)); await sleep(0.2);
}
async function go(n) {
  await frame.evaluate((x) => { location.hash = `#/page/${x}`; }, n);
  await frame.waitForSelector(`.book[data-page="${n}"]`);
  await frame.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await page.waitForTimeout(120);
}
// Skip to another page behind a short title veil, so the jump is announced instead of looking like a cut.
async function jump(n, ar, en, target, top = 84) {
  await unring(); await st(() => stage.hideCursor());
  await st((v) => stage.veil(v), { pg: `Page ${n} of 15`, ar, en }); run.whooshes.push(+vt().toFixed(3));
  await sleep(0.3); await go(n);
  // The cover replays its opening animation when it is reopened; use the book's own "skip animation" control.
  if (n === 1) await frame.locator('.skip-reveal').click({ timeout: 1500 }).catch(() => {});
  if (target) await reveal(target, top, true);
  await sleep(0.5); await st(() => stage.veil(null)); await sleep(0.25);
}
async function card(c) { await unring(); await st(() => stage.hideCursor()); await st((x) => stage.card(x), c); run.whooshes.push(+vt().toFixed(3)); }
const uncard = () => st(() => stage.uncard());
const part = (p) => st((x) => { stage.part(x); stage.step(0); }, p);
const step = (i) => st((x) => stage.step(x), i);
async function still(name) { if (REHEARSE) await page.screenshot({ path: path.join(WORK, 'stills', `${name}.png`) }); }

// One scene of the script. `build` returns [[seconds from the scene's audio start, async action], ...].
async function scene(id, { pre = 0.45, post = 0.55, setup } = {}, build = () => []) {
  const sc = T[id]; if (!sc) throw new Error(`no timings for ${id}`);
  if (setup) await setup();
  // The voice starts `pre` seconds from now. A cue with a negative time starts before the voice,
  // so a tap can land on the word that describes it.
  const start = vt() + pre; run.scenes.push({ id, t: +start.toFixed(3), dur: sc.dur });
  if (REHEARSE) await st((p) => stage.caption(p.ar, p.en), sc.phrases.at(-1)); else await st(([p, lead]) => stage.captions(p, lead), [sc.phrases, pre]);
  const P = (i, off = 0) => sc.phrases[i].t + off;
  for (const [at, fn] of build(P).sort((a, b) => a[0] - b[0])) {
    const late = vt() - start - at;
    if (!REHEARSE && late > 0.3) problems.push(`LATE ${id} cue at ${at.toFixed(2)}s started ${late.toFixed(2)}s late`);
    await until(start + at); await fn();
  }
  const over = vt() - start - sc.dur;
  if (!REHEARSE && over > 0.25) problems.push(`OVERRUN ${id}: actions ran ${over.toFixed(2)}s past the voice`);
  await still(id);
  await until(start + sc.dur + post);
  await st(() => stage.caption(null));
}

// ---- capture: one frame every 1/30 s into ffmpeg, so video time equals wall-clock time ------------
let stopCapture = async () => {};
async function startCapture() {
  const ff = spawn('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    // JPEG frames are full-range BT.601; convert properly so the brand red does not drift.
    '-vf', 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '10', '-r', String(FPS), path.join(WORK, 'take.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const cdp = await ctx.newCDPSession(page);
  let latest = null, written = 0, seen = 0;
  cdp.on('Page.screencastFrame', (f) => { latest = Buffer.from(f.data, 'base64'); seen++; cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  while (!latest) await new Promise((r) => setTimeout(r, 20));
  t0 = real();
  const tick = setInterval(() => { const due = Math.floor((real() - t0) * FPS) + 1; while (written < due) { ff.stdin.write(latest); written++; } }, 1000 / FPS / 2);
  stopCapture = async () => {
    clearInterval(tick); await cdp.send('Page.stopScreencast').catch(() => {});
    await new Promise((res) => { ff.on('close', res); ff.stdin.end(); });
    run.frames = written; run.framesSeen = seen; run.duration = +(written / FPS).toFixed(3);
  };
}

// ================================== the video ======================================================
const PART_IDEA = { kicker: 'The idea', title: 'A book that teaches children about money', ar: 'رحلة الدينار الصغير', items: [
  { h: 'An interactive book from Gulf Bank', s: 'It teaches children how to handle money' },
  { h: 'Children meet money early', s: 'Eid money, pocket money, buying on a phone' },
  { h: 'Learning by doing', s: 'A story, games and hands-on practice' },
  { h: 'Ages 7 to 11', s: 'A first read takes about 20 minutes' }] };
const PART_INSIDE = { kicker: 'Inside the book', title: 'What a child opens', ar: 'شنو داخل الكتاب؟', items: [
  { h: '15 pages, Arabic and English', s: 'One page, one idea, one activity' },
  { h: 'Hessa and Hamad lead the story', s: 'Two Kuwaiti children the reader follows' },
  { h: 'neo, the Gulf Bank character, helps', s: 'He explains and gives hints' },
  { h: 'The neo account, on the first page', s: 'A savings account for children, opened by a parent' },
  { h: 'One tap switches language', s: 'Everything the child did is kept' }] };
const PART_NEEDS = { kicker: 'Feature 1 · Page 4, step by step', title: 'Need it or want it?', ar: 'أحتاجه أم أرغب فيه؟', items: [
  { h: 'Four things, each with a situation', s: 'A pencil, a glittery pencil, a water bottle, a toy car' },
  { h: 'Read the situation, then choose', s: 'No pencil and school starts tomorrow: a need' },
  { h: 'A wrong pick gets a second look', s: 'Two pencils already, so the glittery one is a want' },
  { h: 'Then the last two', s: 'Water on a hot day: a need. A toy car: a want' },
  { h: 'Wanting is fine', s: 'Needs come first. Save for the rest' }] };
const PART_SHOP = { kicker: 'Feature 2 · Page 7, step by step', title: 'Shopping within a budget', ar: 'أتسوّق ضمن ميزانيتي', items: [
  { h: 'One dinar in the wallet', s: 'The list says: a notebook and a pencil' },
  { h: 'Tap to put items in the basket', s: 'Notebook 350 + pencil 250 = 600 fils' },
  { h: 'Add stickers: over budget', s: '100 fils too much, so Pay locks' },
  { h: 'A calm hint, never "wrong"', s: 'Put the stickers back, or leave them for later' },
  { h: 'Put back, then pay', s: '400 fils are left' }] };
const PART_MAP = { kicker: 'Feature 3 · Page 9, step by step', title: 'The Money Journey Map', ar: 'خريطة رحلة المال', items: [
  { h: 'A neighbourhood in six pieces', s: 'Kuwait Towers, the co-op, the bank, home and more' },
  { h: 'Tap a piece, tap its place', s: 'A wrong place sends it back. Nothing is lost' },
  { h: 'Or drag the piece', s: 'Tap, drag and keyboard all work' },
  { h: 'Stuck? Ask for help', s: 'The book places one piece for the child' },
  { h: 'Then three missions', s: 'Plan at home, compare at the co-op, deposit at the bank' }] };
const PART_REST = { kicker: 'The other pages', title: 'Every page has something to do', ar: 'باقي صفحات الكتاب', compact: true, items: [
  { n: 'Page 3', h: 'Count tokens: 10 × 100 fils = 1 dinar' },
  { n: 'Page 5', h: 'Three jars: spend, save, help' },
  { n: 'Page 6', h: 'Save every week towards a goal' },
  { n: 'Page 10', h: 'Deposits and withdrawals move the balance' },
  { n: 'Page 11', h: 'neo and the debit card' },
  { n: 'Page 12', h: 'A message asks for a code: stop, tell a parent' },
  { n: 'Page 14', h: 'A crossword of money words' },
  { n: 'Page 15', h: 'Pick one habit, get a Money Explorer card' }] };
const PART_SAFE = { kicker: 'Safe by design', title: 'Nothing to sign up for', ar: 'آمن حق اليهال', items: [
  { h: 'No personal information', s: 'It never asks for a name, photo, age, email, phone or account number' },
  { h: 'No real account', s: 'No login, no banking systems, no real money' },
  { h: 'Supports Diraya', s: 'Written for the «لنكن على دراية» awareness campaign' }] };
const shelf = (i) => `.shelf-item:nth-child(${i}) button`;
const piece = (name) => frame.locator('.tray-piece', { hasText: name }).first();
const mission = (m, b) => `.mission:nth-child(${m}) .mission-places button:nth-child(${b})`;

await st((c) => stage.card(c), { logo: true, k: 'Idea pitch', a: 'رحلة الدينار الصغير', t: 'The Little Dinar Journey', s: "An interactive children's book about money, for ages 7 to 11", f: 'INTERNAL DRAFT FOR APPROVAL' });
await part(PART_IDEA);
await page.waitForTimeout(600);
if (!REHEARSE) await startCapture(); else t0 = real();

// 1. Welcome, and what this is.
await scene('i01', { pre: 1.3, post: 0.7 }, (P) => [
  [P(2, -0.6), uncard],
  [P(4, 0.1), () => step(1)],
]);
await scene('n01', { post: 0.8 }, (P) => [
  [P(1), () => step(2)],
  [P(3), () => step(3)],
  [P(3, 1.6), () => reveal('.cover-art', 150)],
  [P(4), () => step(4)],
]);

// 2. Inside the book: cover, characters, the neo account, language.
await scene('s02', { setup: async () => { await part(PART_INSIDE); await reveal('.cover', 76); } }, (P) => [
  [P(0), async () => { await step(1); await ring('.pager-count', 6); }],
  [P(1), async () => { await step(2); await unring(); await reveal('.cover-art', 150); await ring('.cover-art'); }],
  [P(2, -0.5), async () => { await reveal('.cover-panel', 90); await step(3); await ring('.cover-panel .neo-guide', 4); }],
]);
await scene('s03', {}, (P) => [
  [0, async () => { await step(4); await reveal('.neo-intro', 96); await ring('.neo-intro', 4); }],
]);
await scene('s04', { setup: async () => { await unring(); await reveal('.cover', 76); await step(5); } }, (P) => [
  [P(0, 0.2), () => tap('.topbar .lang-btn')],
  [P(1, -0.7), () => tap('.topbar .lang-btn')],
]);

// 3. Feature 1: needs and wants, step by step.
const sortBtn = (kind) => `.needs .item-card.is-active .btn-sort.${kind}`;
const situation = (n) => `.needs .item-card:nth-child(${n}) .item-select`;
await scene('w01', { pre: 0.7, setup: async () => {
  await card({ k: 'Feature 1 of 3 · step by step', a: 'أحتاجه أم أرغب فيه؟', t: 'Need it or want it?', s: 'Page 4 of 15' });
  await sleep(0.45); await part(PART_NEEDS); await go(4); await reveal('.needs', 250, true);
} }, (P) => [
  [P(1, -1.5), uncard],
  [P(1, -0.1), async () => { await step(1); await ring('.needs .item-cards', 4); }],
]);
await scene('w02', { pre: 0.9 }, (P) => [
  [-0.3, async () => { await step(2); await ring(situation(1), 2); }],
  [P(1, -0.55), async () => { await unring(); await tap(sortBtn('need')); }],
  [P(2, -0.1), () => ring('.needs .feedback', 4)],
]);
await scene('w03', { pre: 0.9 }, (P) => [
  [-0.3, async () => { await step(3); await ring(situation(2), 2); }],
  // A wrong pick first: the book answers with the situation again, and nothing is marked wrong.
  [P(1, -0.75), async () => { await unring(); await tap(sortBtn('need')); }],
  [P(1, 1.5), () => ring('.needs .feedback', 4)],
  [P(2, -0.7), async () => { await unring(); await tap(sortBtn('want')); }],
  [P(2, 0.9), () => ring('.needs .feedback', 4)],
]);
await scene('w04', { pre: 0.9, post: 0.9 }, (P) => [
  [-0.3, async () => { await unring(); await step(4); }],
  [P(0, 0.75), () => tap(sortBtn('need'))],
  [P(1, 0.35), () => tap(sortBtn('want'))],
  [P(2, -0.35), async () => { await step(5); await tap('.explain summary'); await ring('.explain', 4); }],
  [P(2, 3.2), async () => { await st(() => { stage.step(99); stage.hideCursor(); }); }],
]);

// 4. Feature 2: the shopping page, step by step.
await scene('s05', { pre: 0.7, setup: async () => {
  await card({ k: 'Feature 2 of 3 · step by step', a: 'أتسوّق ضمن ميزانيتي', t: 'Shopping within a budget', s: 'Page 7 of 15' });
  await sleep(0.45); await part(PART_SHOP); await go(7);
} }, (P) => [
  [P(1, -1.25), uncard],
  [P(1, -0.8), () => reveal('.shop-activity', 80)],
  [P(1), async () => { await step(1); await ring('.wallet-card', 4); }],
  [P(2), () => ring2('.shelf-item:nth-child(1)', '.shelf-item:nth-child(2)', 3)],
]);
await scene('s06', {}, (P) => [
  [0, async () => { await unring(); await step(2); await tap(shelf(1)); await tap(shelf(2)); }],
  [P(1, -0.1), () => ring('.basket', 4)],
]);
await scene('s07', {}, (P) => [
  [0, async () => { await unring(); await step(3); await tap(shelf(3)); }],
  [P(1), () => ring('.basket', 4)],
  [P(1, 1.9), async () => { await ring('.shop-activity .btn-row .btn-primary', 5); await point('.shop-activity .btn-row .btn-primary', { dx: 0.2, dy: 0.7 }); }],
]);
await scene('s08', {}, (P) => [
  [0, () => step(4)],
  [P(1, -0.2), () => ring('.shop-activity .feedback', 4)],
]);
await scene('s09', { pre: 0.9, post: 0.9 }, (P) => [
  [-0.45, async () => { await unring(); await step(5); await tap(shelf(3)); }],
  [P(0, 0.85), () => tap('.shop-activity .btn-row .btn-primary')],
  [P(1, 0.15), () => ring('.shop-activity .feedback', 4)],
  [P(2), () => st(() => { stage.step(99); stage.hideCursor(); })],
]);

// 5. Feature 3: the map game, step by step.
await scene('s10', { pre: 0.7, setup: async () => {
  await card({ k: 'Feature 3 of 3 · step by step', a: 'خريطة رحلة المال', t: 'The Money Journey Map', s: 'Page 9 of 15' });
  await sleep(0.45); await part(PART_MAP); await go(9); await reveal('.map-stage', 78, true);
} }, (P) => [
  [P(1, -0.7), uncard],
  [P(1), async () => { await step(1); await ring('.map-tray', 4); }],
]);
await scene('s11', { pre: 0.9 }, (P) => [
  [-0.5, async () => { await unring(); await step(2); await tap(piece('البنك')); }],
  [P(1, -0.5), () => tap('[data-slot="bank"]')],
  // A wrong place: the piece stays in the tray, so that is what gets outlined.
  [P(2, -0.75), async () => { await tap(piece('البيت'), { fast: true }); await tap('[data-slot="park"]'); await ring(piece('البيت'), 3); }],
  [P(2, 1.75), async () => { await unring(); await tap('[data-slot="home"]'); }],
]);
const helpBtn = frame.getByRole('button', { name: 'ضع قطعة عني' });
await scene('s12', { pre: 0.9 }, (P) => [
  [-0.5, async () => { await step(3); await drag(piece('أبراج الكويت'), '[data-slot="towers"]'); }],
  [P(1), async () => { await step(4); await point(helpBtn, { dx: 0.3, dy: 0.7 }); }],
  [P(2, -0.9), () => tap(helpBtn)],
]);
await scene('s13', { post: 0.9 }, (P) => [
  [0, async () => {
    await tap(helpBtn, { rapid: true }); await sleep(0.25); await tap(helpBtn, { rapid: true });
    await sleep(0.8); await step(5); await st(() => stage.hideCursor()); await reveal('.missions', 80);
  }],
  [P(1), () => ring('.mission:nth-child(1) .mission-name', 4)],
  [P(2, -0.95), () => tap(mission(1, 1))],
  [P(3), () => ring('.mission:nth-child(2) .mission-name', 4)],
  [P(4, -0.95), () => tap(mission(2, 2))],
  [P(5), () => ring('.mission:nth-child(3) .mission-name', 4)],
  [P(6, -0.95), () => tap(mission(3, 3))],
  [P(6, 1.2), async () => { await unring(); await st(() => { stage.step(99); stage.hideCursor(); }); }],
]);

// 5. The other pages, quickly.
await scene('s14', { pre: 0.7, setup: async () => {
  await card({ k: 'The rest of the book', a: 'وباقي الصفحات', t: 'Every page has something to do', s: 'Eight more activities in under a minute' });
  await sleep(0.45); await part(PART_REST); await go(3); await reveal('.tokens-activity', 78, true);
} }, (P) => [
  [P(1, -0.7), uncard],
  [P(1, -0.5), async () => { await step(1); for (let i = 0; i < 10; i++) await tap(frame.locator('.token-pool .token-btn:not([disabled])').first(), { rapid: i > 0, fast: true }); }],
  [P(2, 0.1), () => ring('.counter', 4)],
]);
await scene('s15', { pre: 0.9, setup: () => jump(5, 'لكل مبلغ خطة', 'Give money a plan', '.jars-activity', 78) }, (P) => [
  [-0.4, async () => { await step(2); for (const i of [0, 1, 2]) await tap(frame.locator('.jar').nth(i).locator('.btn-step.btn-primary'), { fast: true }); }],
  [P(1, -1.95), async () => { await jump(6, 'هدفي يستحق الانتظار', 'A goal worth saving for', '.goal-activity', 78); await step(3); await tap('.goal-card', { fast: true }); }],
  [P(1, 0.15), async () => { for (let i = 0; i < 5; i++) await tap('.goal-activity .btn-row .btn-primary', { rapid: i > 0, fast: true }); }],
]);
await scene('s16', { setup: () => jump(10, 'كيف يتغيّر الرصيد؟', 'How balance changes', '.ledger-activity', 78) }, (P) => [
  [0, async () => { await step(4); await tap(frame.locator('.ledger-activity .btn-row .btn-primary').nth(0), { fast: true }); await sleep(0.35); await tap(frame.locator('.ledger-activity .btn-row .btn-primary').nth(1), { fast: true }); }],
  [P(1, -1.5), () => jump(11, 'البطاقة تستخدم مالًا حقيقيًا', 'A card uses real money', '.neo-guide-card', 78)],
  [P(1), async () => { await step(5); await ring('.neo-guide-card', 4); }],
  [P(2, -0.6), async () => { await unring(); await tap('.card-activity section.example-box .btn-primary'); }],
]);
await scene('s17', { setup: () => jump(12, 'أتوقّف وأطلب المساعدة', 'Stop and ask for help', '.safety-activity', 78) }, (P) => [
  [0, () => step(6)],
  [P(1), () => ring('.practice-message', 4)],
  [P(2, -0.8), async () => { await unring(); await tap(frame.getByRole('button', { name: /^أتوقّف/ })); }],
]);
await scene('s18', { setup: () => jump(14, 'كلمات المال المتقاطعة', 'Money Words Crossword', '.xw-board-wrap', 78) }, (P) => [
  [0, async () => {
    await step(7);
    await tap(frame.locator('.clue', { hasText: 'ألف منه يساوي' })); await tap(frame.locator('.word-chip', { hasText: /^فلس$/ }), { fast: true });
    await tap(frame.locator('.clue', { hasText: 'عملة الكويت' }), { fast: true }); await tap(frame.locator('.word-chip', { hasText: /^دينار$/ }), { fast: true });
  }],
]);
await scene('s19', { post: 0.9, setup: () => jump(15, 'خطوتي الصغيرة تبدأ اليوم', 'My small step starts today', '.habit', 110) }, (P) => [
  [0.1, async () => { await step(8); await tap(frame.locator('.habit').nth(1)); }],
  [P(1, -0.5), async () => { await st(() => stage.hideCursor()); await reveal('.completion-card', 110); await ring('.completion-card', 4); }],
]);

// 6. Safe by design.
await scene('s20', { post: 0.9, setup: async () => { await unring(); await part(PART_SAFE); await jump(1, 'رحلة الدينار الصغير', 'The Little Dinar Journey', '.cover', 76); } }, (P) => [
  [0, () => step(1)],
  [P(0, 2.2), () => step(2)],
  [P(1), async () => { await step(3); await ring('.cover-kicker', 5); }],
]);

// 7. The pitch: where families find it, how we promote it, what we need.
const tile = (i) => st((x) => stage.tile(x), i);
const board = async (b) => { await unring(); await st(() => stage.hideCursor()); await st((x) => stage.board(x), b);
  await st((icons) => document.querySelector('#tiles').classList.toggle('icons', icons), b.tiles.every((x) => x.art.type === 'icon')); run.whooshes.push(+vt().toFixed(3)); await sleep(0.5); };
await scene('n02', { pre: 0.6, post: 1.0, setup: () => board({ kicker: 'Where families find it', tag: 'PROPOSAL', title: 'Three ways in, and no login', ar: 'وين يلقونه الأهل واليهال؟', tiles: [
  { art: { type: 'browser', img: '/__shot/web.png', label: 'Gulf Bank website · proposed page' }, h: 'A page on the Gulf Bank website', s: 'Linked from the neo account page' },
  { art: { type: 'phone', img: '/__shot/phone-game.png' }, h: 'Inside the Gulf Bank app', s: 'A parent opens it and hands the phone to their child' },
  { art: { type: 'qr', img: '/__shot/phone.png' }, h: 'A QR code in the branches', s: 'Scan it and the book opens straight away' }] }) }, (P) => [
  [P(2), () => tile(1)],
  [P(3), () => tile(2)],
  [P(5), () => tile(3)],
  [P(7), async () => { await tile(99); await st(() => stage.foot('<b>Already built for this:</b> a static web build that sits in a web page or an app screen. No sign-in, no account link.')); }],
]);
await scene('n03', { pre: 0.6, post: 1.0, setup: () => board({ kicker: 'How we promote it', tag: 'PROPOSAL', title: 'Launch it inside the Diraya campaign', ar: 'شلون نوصّله حق الناس؟', tiles: [
  { art: { type: 'icon', name: 'megaphone' }, h: 'Diraya campaign', s: "Launch it as part of the bank's awareness campaign" },
  { art: { type: 'icon', name: 'share' }, h: 'Social accounts', s: "Short clips of the book's games on Gulf Bank's accounts" },
  { art: { type: 'icon', name: 'mail' }, h: 'neo parents', s: 'A message to parents who hold a neo account' },
  { art: { type: 'icon', name: 'school' }, h: 'Schools, events, branches', s: 'School visits, events and branch screens' },
  { art: { type: 'icon', name: 'printer' }, h: 'Print edition', s: 'A printed copy to hand to children' }] }) }, (P) => [
  [P(1), () => tile(1)],
  [P(2), () => tile(2)],
  [P(3), () => tile(3)],
  [P(4), () => tile(4)],
  [P(5), () => tile(5)],
  [P(5, 2.2), async () => { await tile(99); await st(() => stage.foot('These channels are a proposal for discussion. Nothing here is booked or approved yet.')); }],
]);
await scene('n04', { pre: 0.6, post: 1.0, setup: () => board({ kicker: 'Next steps', tag: 'WHAT WE NEED', title: 'Four steps to launch', ar: 'شنو نحتاج عشان نطلقه؟', tiles: [
  { art: { type: 'icon', name: 'check' }, h: 'Your approval', s: 'A go-ahead on the idea' },
  { art: { type: 'icon', name: 'review' }, h: 'Copy review', s: 'Marketing and compliance review the text' },
  { art: { type: 'icon', name: 'card' }, h: 'neo account details', s: 'Confirm what the book says about the account' },
  { art: { type: 'icon', name: 'devices' }, h: 'Testing and narration', s: 'Test in the app and on the website, record page narration' }] }) }, (P) => [
  [P(1), () => tile(1)],
  [P(2), () => tile(2)],
  [P(3), () => tile(3)],
  [P(4), () => tile(4)],
  [P(4, 3.0), async () => { await tile(99); await st(() => stage.foot('<b>Ready today:</b> a working draft of all 15 pages, in Arabic and English.')); }],
]);

// 8. Close.
await scene('o01', { pre: 0.9, post: 2.6, setup: () => card({ logo: true, k: 'Draft for approval', a: 'شكرًا لكم', t: 'Thank you', s: 'رحلة الدينار الصغير · The Little Dinar Journey', f: "VOICE-OVER: AI CLONE OF THE PRESENTER'S VOICE · CHANNELS AND STEPS SHOWN ARE PROPOSALS" }) });

await stopCapture();
await browser.close();
fs.writeFileSync(path.join(WORK, 'run.json'), JSON.stringify(run, null, 1));
console.log(REHEARSE ? 'rehearsal done' : `take: ${run.duration}s, ${run.frames} frames written, ${run.framesSeen} captured`);
console.log(problems.length ? problems.join('\n') : 'no problems');

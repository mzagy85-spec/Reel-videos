// Builds the pitch deck as an editable PowerPoint file with the narrated pitch video embedded.
//
//   NODE_PATH=<folder with pptxgenjs 3.12.0>/node_modules \
//   APPLY_THEME=<pptx skill>/scripts/apply_theme.js \
//   node build-pitch-deck.cjs <pitch-video.mp4> <run.json from the recorder> <out.pptx>
//
// Screens come from ./pitch (frames of the Arabic book taken from the recorded take, plus logos and icons).
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { applyTheme } = require(process.env.APPLY_THEME);

const [VIDEO, RUN, OUT] = process.argv.slice(2);
const P = path.join(__dirname, 'pitch');
const img = (f) => path.join(P, f);
const run = JSON.parse(fs.readFileSync(RUN, 'utf8'));
const at = Object.fromEntries(run.scenes.map((s) => [s.id, s.t]));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const THEME = {
  name: 'Gulf Bank Little Dinar',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '3F4244', lt1: 'FFFFFF', dk2: '00248F', lt2: 'F3F3F3',
    accent1: 'CE0000', accent2: 'EF2B2D', accent3: '00248F', accent4: '40C1AC', accent5: 'FFCA36', accent6: '5F6264',
    hlink: '00248F', folHlink: '5F6264',
  },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.title = 'The Little Dinar Journey: idea pitch';
pres.author = 'Prepared for Gulf Bank';
pres.subject = 'Interactive children\u2019s money book: the idea, how a child uses it, where families find it, how we promote it';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const NAVY = '00248F';

// ---------- Layouts ----------
const FOOT = 'The Little Dinar Journey \u00B7 Idea pitch \u00B7 Internal draft for approval';
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: C.background1 },
  objects: [
    { text: { text: FOOT, options: { x: 0.6, y: 7.02, w: 8, h: 0.3, fontSize: 10, color: C.accent6, margin: 0 } } },
    { image: { path: img('gb-logo-colour.png'), x: 11.35, y: 0.36, w: 1.42, h: 0.256 } },
    { placeholder: { options: { name: 'kicker', type: 'body', x: 0.6, y: 0.32, w: 9.5, h: 0.32, fontSize: 12, bold: true, color: C.accent1, margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.66, w: 12.1, h: 0.75, fontSize: 30, bold: true, color: C.text2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, bold: true, align: 'right' },
});
pres.defineSlideMaster({ title: 'COVER', background: { color: C.accent2 }, objects: [] });
pres.defineSlideMaster({
  title: 'DIVIDER',
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: 'kicker', type: 'body', x: 0.8, y: 2.2, w: 11, h: 0.4, fontSize: 16, bold: true, color: C.accent5, margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.65, w: 11.5, h: 1.2, fontSize: 44, bold: true, color: C.background1, margin: 0, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.0, w: 9.5, h: 1.6, fontSize: 18, color: C.background1, margin: 0, valign: 'top' }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.background1, align: 'right' },
});

// ---------- Helpers ----------
function content(section, kicker, title) {
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: section });
  s.addText(kicker, { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  return s;
}
function divider(section, kicker, title, body) {
  const s = pres.addSlide({ masterName: 'DIVIDER', sectionTitle: section });
  s.addText(kicker, { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  s.addText(body, { placeholder: 'body' });
  return s;
}
const bullets = (items, space = 6) => items.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < items.length - 1, paraSpaceAfter: space } }));
function card(s, x, y, w, h, name, fill = C.background2, line) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: line || { color: fill }, objectName: name });
}
function text(s, t, o) { s.addText(t, { margin: 0, valign: 'top', isTextBox: true, color: C.text1, ...o }); }
function badge(s, n, x, y, name, fill = C.accent1, d = 0.42) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: fill }, objectName: `${name} badge` });
  s.addText(String(n), { x, y, w: d, h: d, fontSize: d > 0.4 ? 15 : 12, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: `${name} number` });
}
function screen(s, file, x, y, w, h, name, alt) {
  s.addImage({ path: img(file), x, y, w, h, objectName: name, altText: alt, shadow: { type: 'outer', color: NAVY, opacity: 0.18, blur: 8, offset: 3, angle: 90 } });
}
// One numbered step: a screen of the Arabic book above, the step in English below.
const SHOT = 864 / 1032;
function step(s, col, n, file, head, body, alt) {
  const w = 3.85, x = 0.6 + col * (w + 0.29), y = 1.5, h = 5.35;
  card(s, x, y, w, h, `Step ${n} card`);
  const ih = 3.72, iw = ih * SHOT;
  screen(s, file, x + (w - iw) / 2, y + 0.18, iw, ih, `Step ${n} screen`, alt);
  badge(s, n, x + 0.22, y + 4.08, `Step ${n}`);
  text(s, head, { x: x + 0.76, y: y + 4.08, w: w - 0.95, h: 0.42, fontSize: 16, bold: true, color: C.text2, valign: 'middle', objectName: `Step ${n} heading` });
  text(s, body, { x: x + 0.22, y: y + 4.58, w: w - 0.44, h: 0.72, fontSize: 12.5, objectName: `Step ${n} text` });
}
function takeaway(s, col, head, lines, n) {
  const w = 3.85, x = 0.6 + col * (w + 0.29), y = 1.5, h = 5.35;
  card(s, x, y, w, h, 'Takeaway card', C.text2);
  text(s, 'WHAT THE CHILD TAKES AWAY', { x: x + 0.3, y: y + 0.32, w: w - 0.6, h: 0.3, fontSize: 11, bold: true, color: C.accent5, objectName: 'Takeaway kicker' });
  text(s, head, { x: x + 0.3, y: y + 0.72, w: w - 0.6, h: 1.25, fontSize: 24, bold: true, color: C.background1, objectName: 'Takeaway heading' });
  text(s, bullets(lines, 10), { x: x + 0.3, y: y + 2.1, w: w - 0.6, h: 2.5, fontSize: 14, color: C.background1, objectName: 'Takeaway list' });
  text(s, n, { x: x + 0.3, y: y + 4.6, w: w - 0.6, h: 0.55, fontSize: 11.5, color: C.background1, valign: 'bottom', objectName: 'Takeaway note' });
}
function proposal(s) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.55, y: 0.3, w: 1.45, h: 0.36, rectRadius: 0.18, fill: { color: C.background1 }, line: { color: C.text2, width: 1.25 }, objectName: 'Proposal tag' });
  text(s, 'PROPOSAL', { x: 9.55, y: 0.3, w: 1.45, h: 0.36, fontSize: 11, bold: true, color: C.text2, align: 'center', valign: 'middle', objectName: 'Proposal tag text' });
}

// ---------- 1. Cover ----------
pres.addSection({ title: 'The idea' });
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'The idea' });
  s.addImage({ path: img('gb-logo-white.png'), x: 0.7, y: 0.6, w: 2.5, h: 0.45, objectName: 'Gulf Bank logo', altText: 'Gulf Bank' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 1.55, w: 1.55, h: 0.42, rectRadius: 0.2, fill: { color: C.background1 }, line: { color: C.background1 }, objectName: 'Pill' });
  text(s, 'Idea pitch', { x: 0.7, y: 1.55, w: 1.55, h: 0.42, fontSize: 14, bold: true, color: C.accent1, align: 'center', valign: 'middle', objectName: 'Pill text' });
  text(s, '\u0631\u062D\u0644\u0629 \u0627\u0644\u062F\u064A\u0646\u0627\u0631 \u0627\u0644\u0635\u063A\u064A\u0631', { x: 0.7, y: 2.2, w: 6.4, h: 1.0, fontSize: 46, bold: true, color: C.background1, rtlMode: true, align: 'left', objectName: 'Arabic title' });
  text(s, 'The Little Dinar Journey', { x: 0.7, y: 3.25, w: 6.4, h: 0.75, fontSize: 36, bold: true, color: C.background1, objectName: 'Title' });
  text(s, 'An interactive book that teaches children in Kuwait how to handle money. Ages 7 to 11, Arabic first, with neo.', { x: 0.7, y: 4.15, w: 5.9, h: 1.0, fontSize: 18, color: C.background1, objectName: 'Subtitle' });
  text(s, 'Internal draft for approval \u00B7 December 2026', { x: 0.7, y: 6.3, w: 6.2, h: 0.35, fontSize: 13, color: C.background1, objectName: 'Status and date' });
  const h = 5.9;
  s.addImage({ path: img('cover.jpg'), x: 7.55, y: 0.8, w: h * SHOT, h, objectName: 'Book cover', altText: 'The Arabic cover of the book: Hessa and Hamad on the Kuwait waterfront', shadow: { type: 'outer', color: '000000', opacity: 0.3, blur: 12, offset: 4, angle: 90 } });
  s.addImage({ path: img('neo-character.png'), x: 11.75, y: 4.75, w: 1.4, h: 1.8, objectName: 'neo character', altText: 'neo, the Gulf Bank character' });
  s.addNotes('Welcome everyone, and thank you for the time. This is an idea I would like your view on: an interactive money book for children, from Gulf Bank. The book in these slides is a working draft, shown in Arabic.');
}

// ---------- 2. The idea ----------
{
  const s = content('The idea', 'THE IDEA', 'A money book that children play their way through');
  const rows = [
    ['megaphone', 'What it is', 'An interactive book in Arabic and English. It has 15 pages, and each one pairs a short story with one thing to do: count fils, plan a budget, save for a goal, build a map of the neighbourhood.'],
    ['mail', 'Why children need it', 'They meet money early: Eid money, pocket money, buying things on a phone. The book is written to support the \u00AB\u0644\u0646\u0643\u0646 \u0639\u0644\u0649 \u062F\u0631\u0627\u064A\u0629\u00BB (Diraya) awareness campaign.'],
    ['school', 'Who it is for', 'Children aged 7 to 11, alone or with a parent. A first read takes 15 to 25 minutes. Hessa and Hamad lead the story and neo gives the hints.'],
  ];
  rows.forEach(([ico, h, t], i) => {
    const y = 1.6 + i * 1.3;
    s.addImage({ path: img(`ico-${ico}-teal.png`), x: 0.6, y, w: 0.9, h: 0.9, objectName: `Point ${i + 1} icon`, altText: '' });
    text(s, h, { x: 1.75, y: y - 0.02, w: 5.9, h: 0.36, fontSize: 18, bold: true, color: C.text2, objectName: `Point ${i + 1} heading` });
    text(s, t, { x: 1.75, y: y + 0.36, w: 5.95, h: 0.86, fontSize: 13.5, objectName: `Point ${i + 1} text` });
  });
  const stats = [['15', 'pages'], ['2', 'languages'], ['7\u201311', 'reader age'], ['0', 'personal data asked for']];
  stats.forEach(([n, l], i) => {
    const x = 0.6 + i * 1.8;
    card(s, x, 5.55, 1.65, 1.2, `Stat ${i + 1}`);
    text(s, n, { x: x + 0.15, y: 5.62, w: 1.4, h: 0.6, fontSize: 30, bold: true, color: C.text2, objectName: `Stat ${i + 1} value` });
    text(s, l, { x: x + 0.15, y: 6.22, w: 1.4, h: 0.45, fontSize: 11.5, color: C.accent6, objectName: `Stat ${i + 1} label` });
  });
  const h = 5.15;
  screen(s, 'guide.jpg', 8.25, 1.6, h * SHOT, h, 'First page screen', 'The first page of the Arabic book: neo greets the reader, and a panel introduces the neo account');
  text(s, 'The first page, in Arabic. neo greets the reader and a short panel introduces the neo account.', { x: 8.25, y: 6.82, w: 4.5, h: 0.2, fontSize: 10, color: C.accent6, objectName: 'Screen caption' });
  s.addNotes('The idea is simple. Children deal with money from an early age, so we teach them through a story, games and hands-on practice. It suits ages 7 to 11 and a first read takes around twenty minutes.');
}

// ---------- 3. The video ----------
{
  const s = content('The idea', `THE PITCH ON VIDEO \u00B7 ${mmss(run.duration)}`, 'Watch the whole pitch, narrated in Kuwaiti Arabic');
  const poster = path.join(os.tmpdir(), `pitch-poster-${process.pid}.png`);
  execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-ss', '0.8', '-i', VIDEO, '-frames:v', '1', '-vf', 'scale=1280:-2', poster]);
  s.addMedia({ type: 'video', path: VIDEO, x: 0.6, y: 1.6, w: 8.0, h: 4.5, cover: 'image/png;base64,' + fs.readFileSync(poster).toString('base64'), objectName: 'Pitch video' });
  fs.unlinkSync(poster);
  text(s, 'Click the picture to play. Arabic narration with English captions. The voice is an AI clone of the presenter\u2019s voice.', { x: 0.6, y: 6.25, w: 8.0, h: 0.5, fontSize: 12, color: C.accent6, objectName: 'Video note' });
  card(s, 8.9, 1.6, 3.85, 4.5, 'Chapters card');
  text(s, 'In the video', { x: 9.15, y: 1.75, w: 3.4, h: 0.36, fontSize: 16, bold: true, color: C.text2, objectName: 'Chapters heading' });
  const ch = [['i01', 'Welcome and the idea'], ['s02', 'What a child opens'], ['w01', 'Needs and wants, step by step'], ['s05', 'Shopping budget, step by step'], ['s10', 'Money Journey Map, step by step'], ['s14', 'The other pages'], ['s20', 'Safe by design'], ['n02', 'Where families find it'], ['n03', 'How we promote it'], ['n04', 'Next steps']];
  ch.forEach(([id, label], i) => {
    const y = 2.2 + i * 0.38;
    text(s, mmss(Math.max(0, at[id] - 1)), { x: 9.15, y, w: 0.62, h: 0.34, fontSize: 12.5, bold: true, color: C.accent1, objectName: `Chapter ${i + 1} time` });
    text(s, label, { x: 9.8, y, w: 2.85, h: 0.38, fontSize: 12.5, objectName: `Chapter ${i + 1}` });
  });
  s.addNotes('The video covers the full pitch on its own, so it can stand in for these slides. The slides that follow go through the same points one by one.');
}

// ---------- How a child uses it ----------
pres.addSection({ title: 'How a child uses it' });
divider('How a child uses it', 'HOW A CHILD USES IT', 'Three pages, step by step', 'What the child sees, what they tap, and what the book says back. Screens are from the Arabic book.');
{
  const s = content('How a child uses it', 'INSIDE THE BOOK', 'What a child opens');
  const h = 5.15;
  screen(s, 'cover.jpg', 0.6, 1.6, h * SHOT, h, 'Cover screen', 'The Arabic cover');
  screen(s, 'neo.jpg', 0.6 + h * SHOT + 0.3, 1.6, h * SHOT, h, 'First page screen', 'neo greets the reader and introduces the neo account');
  const items = [['15 pages, one idea each', 'One page, one short story, one activity. A bar at the bottom shows the page number.'], ['Hessa and Hamad lead the story', 'Two Kuwaiti children the reader follows from page to page.'], ['neo helps', 'The Gulf Bank character explains and gives hints.'], ['The neo account, on the first page', 'A short panel: a savings account for children, opened by a parent.'], ['One tap switches language', 'Arabic is the default. Switching to English keeps the page and everything the child did.']];
  items.forEach(([hd, t], i) => {
    const y = 1.6 + i * 1.04;
    badge(s, i + 1, 9.55, y, `Item ${i + 1}`, C.accent4);
    text(s, hd, { x: 10.12, y: y - 0.02, w: 2.65, h: 0.3, fontSize: 13.5, bold: true, color: C.text2, objectName: `Item ${i + 1} heading` });
    text(s, t, { x: 10.12, y: y + 0.3, w: 2.65, h: 0.7, fontSize: 11, objectName: `Item ${i + 1} text` });
  });
  s.addNotes('The book has fifteen pages in Arabic and English. Hessa and Hamad lead the story, and neo is with them. On the first page the child meets the neo account. One tap changes the language and nothing is lost.');
}
{
  const s = content('How a child uses it', 'FEATURE 1 OF 3 \u00B7 PAGE 4 \u00B7 STEPS 1 TO 3', 'Need it or want it?');
  step(s, 0, 1, 'needs1.jpg', 'Four things, four situations', 'A pencil, a glittery pencil, a water bottle and a toy car. Each card says what is going on.', 'Page 4: four item cards, each with a short situation; the pencil card is open with two buttons');
  step(s, 1, 2, 'needs2.jpg', 'Read, then choose', 'No pencil, and school starts tomorrow. The child taps \u201CNeed\u201D and the book explains why.', 'Page 4: the pencil is marked as a need and a line below explains why');
  step(s, 2, 3, 'needs3.jpg', 'A wrong pick? Look again', 'The glittery pencil is not a need: the child already has two. The book repeats the situation and asks them to think again.', 'Page 4: a hint repeats the situation for the glittery pencil');
  s.addNotes('Before the shopping page, one page teaches the difference between a need and a want. There are four things and each comes with a situation. A pencil, when the child has none and school is tomorrow: they choose need, and the book explains why. A glittery pencil when they already have two: if they pick wrong, the book calmly says let us think again.');
}
{
  const s = content('How a child uses it', 'FEATURE 1 OF 3 \u00B7 PAGE 4 \u00B7 STEPS 4 AND 5', 'Wanting is fine, needs come first');
  step(s, 0, 4, 'needs4.jpg', 'Then the last two', 'A water bottle on a hot school day is a need. A toy car for break time is a want.', 'Page 4: all four items are sorted, two needs and two wants');
  step(s, 1, 5, 'needs5.jpg', 'Why it matters', 'Wanting something is not wrong. When money is limited, we start with what we need.', 'Page 4: the Tell me more panel is open and explains that wanting is not wrong');
  takeaway(s, 2, 'Needs first, wants can wait', ['The situation decides: the same pencil can be a need or a want.', 'A wrong pick gets a hint, and the child tries again.', 'A want is something to save for.'], 'The shopping page builds on this: list items go in first, extras later.');
  s.addNotes('A water bottle on a hot day is a need. A toy car is a want. And wanting is not wrong. We start with what we need and save for the rest.');
}
{
  const s = content('How a child uses it', 'FEATURE 2 OF 3 \u00B7 PAGE 7 \u00B7 STEPS 1 TO 3', 'Shopping within a budget');
  step(s, 0, 1, 'shop1.jpg', 'One dinar in the wallet', 'The child has 1.000 KD and a shopping list: a notebook and a pencil.', 'Page 7: the wallet shows one dinar; the two list items are outlined');
  step(s, 1, 2, 'shop2.jpg', 'Tap to fill the basket', 'Notebook 350 fils, pencil 250 fils. The basket bar shows a total of 600 fils.', 'Page 7: two items added, the basket total is 600 fils');
  step(s, 2, 3, 'shop3.jpg', 'Add stickers and go over', 'Stickers cost 500 fils. The total is 100 fils over, so the Pay button locks.', 'Page 7: the total is 1.100 KD and the Pay button is locked');
  s.addNotes('On this page the child has one dinar and a list with a notebook and a pencil. They tap to put items in the basket and the total is 600 fils. Then they add stickers. Now the total is 100 fils over budget and the Pay button locks.');
}
{
  const s = content('How a child uses it', 'FEATURE 2 OF 3 \u00B7 PAGE 7 \u00B7 STEPS 4 AND 5', 'The book explains, the child fixes it');
  step(s, 0, 4, 'shop4.jpg', 'A calm hint, never \u201Cwrong\u201D', 'The book names the gap and offers a way out: put the stickers back, or leave them for later.', 'Page 7: a hint explains that the total is 100 fils more than the wallet');
  step(s, 1, 5, 'shop5.jpg', 'Put back, then pay', 'The child removes the stickers and pays. 400 fils stay in the wallet.', 'Page 7: paid 600 fils, 400 fils left');
  takeaway(s, 2, 'A budget is a limit you can see', ['What is on the list goes in first. Extras wait.', 'Going over can be fixed, and nobody is told off.', 'Money left over shows up in the wallet.'], 'No timer and no score. Every child reaches the end of the page.');
  s.addNotes('There is no "wrong" here. The book explains calmly: put the stickers back or leave them for another time. The child puts them back and pays, and 400 fils are left. That is how a child learns what a budget means.');
}
{
  const s = content('How a child uses it', 'FEATURE 3 OF 3 \u00B7 PAGE 9 \u00B7 STEPS 1 TO 3', 'The Money Journey Map');
  step(s, 0, 1, 'map1.jpg', 'A neighbourhood in six pieces', 'Kuwait Towers, the waterfront, the co-op, the park, home and the bank wait in a tray.', 'Page 9: an empty map with six pieces in a tray below it');
  step(s, 1, 2, 'map2.jpg', 'Tap a piece, then its place', 'A wrong place sends the piece back to the tray. Nothing is lost.', 'Page 9: the bank is placed; the home piece went back to the tray');
  step(s, 2, 3, 'map3b.jpg', 'Or drag it', 'Tap, drag and keyboard all work, so the game suits phones, tablets and laptops.', 'Page 9: the Kuwait Towers piece is picked up for dragging');
  s.addNotes('The third feature is a map game. A Kuwaiti neighbourhood is cut into six pieces. The child taps a piece and then taps its place. A wrong place just sends the piece back. Pieces can be dragged too.');
}
{
  const s = content('How a child uses it', 'FEATURE 3 OF 3 \u00B7 PAGE 9 \u00B7 STEPS 4 AND 5', 'Help when stuck, then three missions');
  step(s, 0, 4, 'map4.jpg', 'Stuck? Ask for help', 'One button, and the book places a piece for the child.', 'Page 9: the help button was used and two more pieces are in place');
  step(s, 1, 5, 'map5.jpg', 'Three money missions', 'Plan a savings goal at home. Compare prices at the co-op. Deposit at the bank, with a parent.', 'Page 9: three missions, each answered with a place on the map');
  takeaway(s, 2, 'Every money task has a place', ['Planning starts at home.', 'Prices get compared at the co-op.', 'The bank is where money is kept safe, with a parent.'], 'The bank shows up as one stop among places the child already knows.');
  s.addNotes('If the child is stuck they ask for help and the book places a piece for them. When the map is done, three missions follow: where do we plan a savings goal, where do we compare prices, where do we deposit money. At home, at the co-op, at the bank with a parent.');
}
{
  const s = content('How a child uses it', 'THE REST OF THE BOOK', 'Every other page has something to do');
  const pages = [['p03', 3, 'Meet the Kuwaiti dinar', 'Count ten 100-fils tokens to make one dinar.'], ['p05', 5, 'Give money a plan', 'Share ten tokens between spend, save and help jars.'], ['p06', 6, 'A goal worth saving for', 'Pick a goal, save each week, count the weeks.'], ['p10', 10, 'How balance changes', 'Deposit and withdraw. Wallet and account both move.'],
    ['p11', 11, 'A card uses real money', 'neo shows the debit card. Paying lowers the balance.'], ['p12', 12, 'Stop and ask for help', 'A practice message asks for a code. Stop, tell a parent.'], ['p14', 14, 'Money words crossword', 'A crossword reviews the words from the whole book.'], ['p15', 15, 'My small step starts today', 'Choose one habit, get a Money Explorer card to keep.']];
  pages.forEach(([f, n, h, t], i) => {
    const col = i % 4, row = Math.floor(i / 4), w = 2.88, x = 0.6 + col * (w + 0.203), y = 1.5 + row * 2.62;
    card(s, x, y, w, 2.5, `Page ${n} card`);
    const iw = w - 0.3, ih = iw * 620 / 864;
    s.addImage({ path: img(`${f}-wide.jpg`), x: x + 0.15, y: y + 0.13, w: iw, h: Math.min(ih, 1.45), sizing: { type: 'cover', w: iw, h: Math.min(ih, 1.45) }, objectName: `Page ${n} screen`, altText: `Page ${n} of the Arabic book: ${h}` });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.15, y: y + 1.68, w: 0.72, h: 0.26, rectRadius: 0.13, fill: { color: C.accent4 }, line: { color: C.accent4 }, objectName: `Page ${n} chip` });
    text(s, `Page ${n}`, { x: x + 0.15, y: y + 1.68, w: 0.72, h: 0.26, fontSize: 10, bold: true, color: C.background1, align: 'center', valign: 'middle', objectName: `Page ${n} chip text` });
    text(s, h, { x: x + 0.95, y: y + 1.66, w: w - 1.05, h: 0.3, fontSize: 12, bold: true, color: C.text2, valign: 'middle', objectName: `Page ${n} heading` });
    text(s, t, { x: x + 0.15, y: y + 2.0, w: w - 0.3, h: 0.44, fontSize: 10.5, objectName: `Page ${n} text` });
  });
  text(s, 'Pages 2, 8 and 13 follow the same pattern: a short story, one activity, and feedback that explains why.', { x: 0.6, y: 6.72, w: 11.5, h: 0.26, fontSize: 11, color: C.accent6, objectName: 'Footnote' });
  s.addNotes('The rest of the pages each have an activity too. Counting tokens into one dinar, sharing money between spending, saving and helping, saving each week toward a goal, deposits and withdrawals, the neo debit card, a practice message that asks for a code, a crossword, and at the end a habit and a Money Explorer card.');
}

// ---------- Getting it to families ----------
pres.addSection({ title: 'Getting it to families' });
divider('Getting it to families', 'GETTING IT TO FAMILIES', 'Where they find it, how we tell them', 'Everything in this section is a proposal for discussion. Nothing is booked, hosted or approved yet.');
{
  const s = content('Getting it to families', 'WHERE FAMILIES FIND IT', 'Three ways in, and no login');
  proposal(s);
  const ways = [['where-web.png', 520 / 368, 'A page on the Gulf Bank website', 'Its own page, linked from the neo account page. The book sits inside the page, so there is nothing to install.'], ['where-app.png', 216 / 398, 'Inside the Gulf Bank app', 'A parent opens it from the app and hands the phone to their child. It runs in an in-app web view.'], ['where-qr.png', 428 / 320, 'A QR code in the branches', 'On a stand or a screen. Scan it and the book opens in the phone\u2019s browser. The code shown is a sample.']];
  ways.forEach(([f, ar, h, t], i) => {
    const w = 3.85, x = 0.6 + i * (w + 0.29), y = 1.5, ch = 4.55;
    card(s, x, y, w, ch, `Way ${i + 1} card`, C.background1, { color: C.accent4, width: 1.5 });
    const bh = 2.6, bw = w - 0.4; let iw = bw, ih = iw / ar; if (ih > bh) { ih = bh; iw = ih * ar; }
    s.addImage({ path: img(f), x: x + (w - iw) / 2, y: y + 0.2 + (bh - ih) / 2, w: iw, h: ih, objectName: `Way ${i + 1} mock-up`, altText: `Mock-up: ${h}` });
    badge(s, i + 1, x + 0.22, y + 3.0, `Way ${i + 1}`, C.accent4);
    text(s, h, { x: x + 0.76, y: y + 3.0, w: w - 0.95, h: 0.42, fontSize: 15, bold: true, color: C.text2, valign: 'middle', objectName: `Way ${i + 1} heading` });
    text(s, t, { x: x + 0.22, y: y + 3.52, w: w - 0.44, h: 0.95, fontSize: 12, objectName: `Way ${i + 1} text` });
  });
  card(s, 0.6, 6.2, 12.13, 0.68, 'Built-for-this strip');
  text(s, [{ text: 'Already built for this: ', options: { bold: true, color: C.text2 } }, { text: 'a static web build of 660 KB that sits in a web page or an app screen, with no sign-in and no link to banking systems. ' }, { text: 'Not done yet: ', options: { bold: true, color: C.accent1 } }, { text: 'nothing is hosted, and it has not been tested inside the app.' }], { x: 0.8, y: 6.2, w: 11.75, h: 0.68, fontSize: 12, valign: 'middle', objectName: 'Built-for-this text' });
  s.addNotes('Where do parents and children find it? I propose three places. First, its own page on the Gulf Bank website, next to the neo account page. Second, inside the Gulf Bank app, where a parent opens it and hands the phone to their child. Third, a QR code in the branches. The book is built to sit in the website and the app and it needs no login.');
}
{
  const s = content('Getting it to families', 'HOW WE PROMOTE IT', 'Launch it inside the Diraya campaign');
  proposal(s);
  const chans = [['megaphone', 'Diraya campaign', 'Launch the book as part of the bank\u2019s financial awareness work.', 'The cover and the closing card already carry the campaign line.'], ['share', 'Social accounts', 'Short clips of the book\u2019s games on Gulf Bank\u2019s accounts.', '15 short walkthrough clips are already recorded.'], ['mail', 'neo parents', 'A message to parents who hold a neo account.', 'The book introduces the neo account on its first page.'], ['school', 'Schools, events, branches', 'School visits, family events and branch screens.', 'It opens from a link or a QR code. Nothing to install.'], ['printer', 'Print edition', 'A printed copy to hand to children.', 'The print layout is built into the book.']];
  chans.forEach(([ico, h, t, have], i) => {
    const w = 2.27, x = 0.6 + i * (w + 0.195), y = 1.5, ch = 4.55;
    card(s, x, y, w, ch, `Channel ${i + 1} card`, C.background1, { color: C.accent4, width: 1.5 });
    s.addImage({ path: img(`ico-${ico}-teal.png`), x: x + (w - 1.05) / 2, y: y + 0.28, w: 1.05, h: 1.05, objectName: `Channel ${i + 1} icon`, altText: '' });
    badge(s, i + 1, x + 0.18, y + 1.6, `Channel ${i + 1}`, C.accent4, 0.34);
    text(s, h, { x: x + 0.6, y: y + 1.56, w: w - 0.72, h: 0.5, fontSize: 13.5, bold: true, color: C.text2, valign: 'middle', objectName: `Channel ${i + 1} heading` });
    text(s, t, { x: x + 0.18, y: y + 2.15, w: w - 0.36, h: 0.95, fontSize: 12.5, objectName: `Channel ${i + 1} text` });
    text(s, 'WE ALREADY HAVE', { x: x + 0.18, y: y + 3.2, w: w - 0.36, h: 0.22, fontSize: 9.5, bold: true, color: C.accent1, objectName: `Channel ${i + 1} have label` });
    text(s, have, { x: x + 0.18, y: y + 3.46, w: w - 0.36, h: 1.0, fontSize: 12, color: C.accent6, objectName: `Channel ${i + 1} have` });
  });
  card(s, 0.6, 6.2, 12.13, 0.68, 'Proposal strip');
  text(s, 'These channels are a proposal for discussion. Nothing here is booked or approved yet, and each one needs its owner in Marketing to say yes.', { x: 0.8, y: 6.2, w: 11.75, h: 0.68, fontSize: 12, valign: 'middle', objectName: 'Proposal strip text' });
  s.addNotes('How do we get it to people? We launch it as part of the Diraya campaign. On Gulf Bank social accounts, with short clips of the games. With a message to parents who have a neo account. Through school visits, events and branch screens. And there is a print edition to hand out to children.');
}

// ---------- Decision ----------
pres.addSection({ title: 'Decision' });
{
  const s = content('Decision', 'SAFE BY DESIGN', 'Nothing to sign up for');
  const cards = [['No personal information', 'It never asks for a name, a photo, an age, an email, a phone number or an account number.'], ['No login and no real account', 'It does not connect to banking systems. The money in the games is practice money.'], ['Nothing loads from outside', 'No trackers and no ads. The fonts and pictures ship inside the book.'], ['Careful about Diraya', 'It carries the campaign line. It claims no approval from the Central Bank of Kuwait or the Kuwait Banking Association, and uses no campaign logos.']];
  cards.forEach(([h, t], i) => {
    const w = 5.92, x = 0.6 + (i % 2) * (w + 0.29), y = 1.6 + Math.floor(i / 2) * 2.45;
    card(s, x, y, w, 2.2, `Safety ${i + 1} card`);
    badge(s, i + 1, x + 0.3, y + 0.32, `Safety ${i + 1}`, C.accent4);
    text(s, h, { x: x + 0.9, y: y + 0.3, w: w - 1.15, h: 0.46, fontSize: 18, bold: true, color: C.text2, valign: 'middle', objectName: `Safety ${i + 1} heading` });
    text(s, t, { x: x + 0.9, y: y + 0.88, w: w - 1.2, h: 1.2, fontSize: 15.5, objectName: `Safety ${i + 1} text` });
  });
  s.addNotes('Most important, the book is safe for children. It asks for no personal information, it does not connect to any real account, and it supports the Diraya campaign.');
}
{
  const s = content('Decision', 'WHERE THE DRAFT STANDS', 'What is ready, and what is not');
  card(s, 0.6, 1.6, 5.92, 5.1, 'Ready card');
  text(s, 'Ready today', { x: 0.9, y: 1.8, w: 5.3, h: 0.42, fontSize: 20, bold: true, color: C.text2, objectName: 'Ready heading' });
  text(s, bullets(['All 15 pages work in Arabic and English, at phone, tablet and desktop widths.', 'A print edition, and a Money Explorer card the child can save or print.', 'Automated checks pass: 82 unit tests, 89 browser checks, and 0 accessibility rule violations across both languages.', 'Light to host. The whole build is 660 KB.'], 14), { x: 0.9, y: 2.4, w: 5.35, h: 4.1, fontSize: 16, objectName: 'Ready list' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.81, y: 1.6, w: 5.92, h: 5.1, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: C.accent1, width: 2.5 }, objectName: 'Not done card' });
  text(s, 'Not done yet', { x: 7.11, y: 1.8, w: 5.3, h: 0.42, fontSize: 20, bold: true, color: C.accent1, objectName: 'Not done heading' });
  text(s, bullets(['Not tested inside the Gulf Bank apps, in Safari, or with a screen reader.', 'Not tried with children yet.', 'The neo account details come from a 2023 presentation and need confirming.', 'Marketing and Compliance have not reviewed the text.', 'Page narration is not recorded, and nothing is published.'], 14), { x: 7.11, y: 2.4, w: 5.35, h: 4.1, fontSize: 16, objectName: 'Not done list' });
  s.addNotes('This is a working draft and I want to be straight about its state. The left side is checked. The right side is the work that comes after approval.');
}
{
  const s = content('Decision', 'NEXT STEPS', 'What I need to launch it');
  const steps = [['check', 'Your approval', 'A go-ahead on the idea and the direction.'], ['review', 'Copy review', 'Marketing and Compliance review the Arabic and English text.'], ['card', 'neo account details', 'Confirm what the book says about the account and the card.'], ['devices', 'Testing and narration', 'Test in the app and on the website, then record the page narration.']];
  steps.forEach(([ico, h, t], i) => {
    const w = 2.86, x = 0.6 + i * (w + 0.23), y = 1.6;
    card(s, x, y, w, 3.3, `Step ${i + 1} card`, C.background1, { color: C.accent4, width: 1.5 });
    s.addImage({ path: img(`ico-${ico}-teal.png`), x: x + (w - 1.1) / 2, y: y + 0.3, w: 1.1, h: 1.1, objectName: `Step ${i + 1} icon`, altText: '' });
    badge(s, i + 1, x + 0.22, y + 1.72, `Step ${i + 1}`, C.accent4, 0.36);
    text(s, h, { x: x + 0.68, y: y + 1.7, w: w - 0.85, h: 0.4, fontSize: 15, bold: true, color: C.text2, valign: 'middle', objectName: `Step ${i + 1} heading` });
    text(s, t, { x: x + 0.22, y: y + 2.25, w: w - 0.44, h: 0.95, fontSize: 12.5, objectName: `Step ${i + 1} text` });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.2, w: 9.0, h: 1.5, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: C.accent1, width: 2.5 }, objectName: 'Ask box' });
  text(s, 'The ask today', { x: 0.9, y: 5.35, w: 8.4, h: 0.4, fontSize: 18, bold: true, color: C.accent1, objectName: 'Ask heading' });
  text(s, 'Approve the idea, so I can start the reviews and bring back a version that is ready to publish.', { x: 0.9, y: 5.8, w: 8.4, h: 0.8, fontSize: 16, objectName: 'Ask text' });
  s.addImage({ path: img('neo-character.png'), x: 10.6, y: 4.95, w: 1.5, h: 1.93, objectName: 'neo character', altText: 'neo' });
  s.addNotes('What do we need to launch it? First, your approval. Then a review of the text by Marketing and Compliance. Confirmation of the neo account details. And last, testing in the app and on the website, and recording the page narration.');
}
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Decision' });
  s.addImage({ path: img('gb-logo-white.png'), x: 5.42, y: 1.3, w: 2.5, h: 0.45, objectName: 'Gulf Bank logo', altText: 'Gulf Bank' });
  text(s, '\u0634\u0643\u0631\u064B\u0627 \u0644\u0643\u0645', { x: 1.67, y: 2.3, w: 10, h: 1.3, fontSize: 66, bold: true, color: C.background1, rtlMode: true, align: 'center', valign: 'middle', objectName: 'Arabic thanks' });
  text(s, 'Thank you', { x: 1.67, y: 3.65, w: 10, h: 0.75, fontSize: 34, bold: true, color: C.background1, align: 'center', objectName: 'Thanks' });
  text(s, 'I would like to hear what you think, and what you would change.', { x: 1.67, y: 4.55, w: 10, h: 0.5, fontSize: 18, color: C.background1, align: 'center', objectName: 'Feedback line' });
  text(s, '\u0631\u062D\u0644\u0629 \u0627\u0644\u062F\u064A\u0646\u0627\u0631 \u0627\u0644\u0635\u063A\u064A\u0631 \u00B7 The Little Dinar Journey \u00B7 Internal draft for approval', { x: 1.67, y: 6.3, w: 10, h: 0.35, fontSize: 13, color: C.background1, align: 'center', objectName: 'Footer line' });
  s.addNotes('That was The Little Dinar Journey. Thank you for your time. I would be glad to hear your views and comments.');
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})();

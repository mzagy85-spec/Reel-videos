// Builds the approval deck as an editable PowerPoint file with the walkthrough videos embedded.
// node build-deck.js <out.pptx>
const pptxgen = require('pptxgenjs');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { applyTheme } = require('/root/.claude/skills/synced/af0da6a6-7882-47b5-9824-281421c756cf_e072ec22-acfb-400e-93e8-97969025c92a/pptx/scripts/apply_theme.js');

const SCR = '/tmp/claude-0/-home-user-Reel-videos/bf3a4ff0-454a-5cbe-9d4c-eef01f98c3e6/scratchpad';
const A = path.join(SCR, 'pptx/assets');
const SHOTS = path.join(SCR, 'deck/img');
const VIDS = path.join(SCR, 'videos/mp4');
const OUT = process.argv[2] || path.join(SCR, 'pptx/deck.pptx');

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
pres.title = 'The Little Dinar Journey: draft for approval';
pres.author = 'Prepared for Gulf Bank';
pres.subject = 'Interactive children’s financial-literacy e-book with neo';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

const img = (p) => path.join(A, p);
const shot = (p) => path.join(SHOTS, p);
const b64 = (p) => 'image/png;base64,' + fs.readFileSync(p).toString('base64');
const dur = (id) => {
  const s = parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${path.join(VIDS, id + '.mp4')}"`).toString());
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
};

// ---------- Layouts ----------
const FOOT = 'The Little Dinar Journey · Draft for approval';
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: C.background1 },
  objects: [
    { text: { text: FOOT, options: { x: 0.6, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: C.accent6, margin: 0 } } },
    { image: { path: img('gb-logo-colour.png'), x: 11.35, y: 0.36, w: 1.42, h: 0.25 } },
    { placeholder: { options: { name: 'kicker', type: 'body', x: 0.6, y: 0.32, w: 9.5, h: 0.32, fontSize: 12, bold: true, color: C.accent1, margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.66, w: 12.1, h: 0.75, fontSize: 30, bold: true, color: C.text2, margin: 0, valign: 'top', align: 'left' }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, bold: true, align: 'right' },
});
pres.defineSlideMaster({
  title: 'COVER',
  background: { color: C.accent2 },
  objects: [],
});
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

function content(section, kicker, title) {
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: section });
  s.addText(kicker, { placeholder: 'kicker' });
  s.addText(title, { placeholder: 'title' });
  return s;
}
function bullets(items, opts = {}) {
  return items.map((t, i) => ({ text: t, options: { bullet: opts.numbered ? { type: 'number' } : true, breakLine: i < items.length - 1, paraSpaceAfter: opts.space ?? 6 } }));
}
function card(s, x, y, w, h, name, fill = C.background2) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: name });
}
function picture(s, p, x, y, w, h, name, extra = {}) {
  s.addImage({ path: p, x, y, w, h, objectName: name, altText: extra.alt || '', sizing: extra.sizing, hyperlink: extra.hyperlink, shadow: extra.shadow === false ? undefined : { type: 'outer', color: '00248F', opacity: 0.18, blur: 8, offset: 3, angle: 90 } });
}

// ---------- 1. Cover ----------
pres.addSection({ title: 'Overview' });
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Overview' });
  s.addImage({ path: img('gb-logo-white.png'), x: 0.7, y: 0.6, w: 2.5, h: 0.44, objectName: 'Gulf Bank logo', altText: 'Gulf Bank' });
  s.addText('The Little Dinar Journey', { x: 0.7, y: 1.75, w: 6.2, h: 1.6, fontSize: 46, bold: true, color: C.background1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Title' });
  s.addText('رحلة الدينار الصغير', { x: 0.7, y: 3.35, w: 6.2, h: 0.75, fontSize: 32, bold: true, color: C.background1, margin: 0, rtlMode: true, align: 'left', isTextBox: true, objectName: 'Arabic title' });
  s.addText('An interactive money book for children in Kuwait, in Arabic and English, with neo. Now with a walkthrough video for every interactive page.', { x: 0.7, y: 4.2, w: 5.9, h: 1.1, fontSize: 18, color: C.background1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Subtitle' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.7, y: 5.65, w: 2.1, h: 0.42, rectRadius: 0.2, fill: { color: C.background1 }, line: { color: C.background1 }, objectName: 'Status pill' });
  s.addText('Draft for approval', { x: 0.7, y: 5.65, w: 2.1, h: 0.42, fontSize: 14, bold: true, color: C.accent1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: 'Status' });
  s.addText('Supporting the Diraya financial awareness campaign · November 2026', { x: 0.7, y: 6.25, w: 6.2, h: 0.4, fontSize: 13, color: C.background1, margin: 0, isTextBox: true, objectName: 'Campaign and date' });
  s.addImage({ path: shot('cover-en.jpg'), x: 7.1, y: 1.2, w: 5.75, h: 3.86, objectName: 'Cover screenshot', altText: 'The book cover in English', shadow: { type: 'outer', color: '000000', opacity: 0.3, blur: 12, offset: 4, angle: 90 } });
  s.addImage({ path: img('neo-character.png'), x: 11.2, y: 4.6, w: 1.6, h: 2.06, objectName: 'neo character', altText: 'neo' });
  s.addNotes('The Little Dinar Journey is a working draft of an interactive, bilingual money book for children, presented by Gulf Bank in support of the Diraya campaign. This version adds a walkthrough video for every interactive page, so you can see exactly what a child does.');
}

// ---------- 2. Summary ----------
{
  const s = content('Overview', 'SUMMARY', 'A working draft is ready for your review');
  s.addText('Children read a short illustrated story about Hessa and Hamad, and on every page they try the idea themselves: counting fils, planning a budget, saving for a goal and using a bank account safely. neo, Gulf Bank’s children’s savings account, appears as a friendly guide.', { x: 0.6, y: 1.5, w: 12.1, h: 0.95, fontSize: 16, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Summary' });
  const stats = [['15', 'numbered pages, cover to finish'], ['2', 'languages, Arabic first, switch any time'], ['7–11', 'suggested reader age'], ['15', 'walkthrough videos, about 8 minutes'], ['0', 'personal data collected']];
  stats.forEach(([n, l], i) => {
    const x = 0.6 + i * 2.48;
    card(s, x, 2.65, 2.28, 1.45, `Stat ${i + 1}`);
    s.addText(n, { x: x + 0.2, y: 2.78, w: 1.9, h: 0.62, fontSize: 34, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: `Stat ${i + 1} value` });
    s.addText(l, { x: x + 0.2, y: 3.4, w: 1.95, h: 0.6, fontSize: 13, color: C.accent6, margin: 0, valign: 'top', isTextBox: true, objectName: `Stat ${i + 1} label` });
  });
  card(s, 0.6, 4.4, 6.9, 2.35, 'What exists today');
  s.addText('What exists today', { x: 0.85, y: 4.55, w: 6.4, h: 0.4, fontSize: 18, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Exists heading' });
  s.addText(bullets(['The full book works in a browser on phone, tablet and desktop.', 'It is built so the website and the iOS and Android apps can host it.', 'Automated checks pass for the money maths, both languages and accessibility.']), { x: 0.85, y: 5.0, w: 6.45, h: 1.65, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Exists list' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.8, y: 4.4, w: 4.9, h: 2.35, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: C.accent1, width: 2.5 }, objectName: 'Ask box' });
  s.addText('What I am asking for', { x: 8.05, y: 4.55, w: 4.4, h: 0.4, fontSize: 18, bold: true, color: C.accent1, margin: 0, isTextBox: true, objectName: 'Ask heading' });
  s.addText('Approval of the direction, the story and the neo integration. After that I will request the remaining items from the teams involved and finish the release version.', { x: 8.05, y: 5.0, w: 4.45, h: 1.6, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Ask text' });
  s.addNotes('The draft is complete and testable. The decision needed today is approval of the direction, story and neo integration. The walkthrough videos later in the deck show each interactive page.');
}

// ---------- 3. Reading experience ----------
{
  const s = content('Overview', 'THE READING EXPERIENCE', 'One page at a time, like a picture book');
  picture(s, shot('en-p07.jpg'), 0.6, 1.6, 7.2, 4.05, 'Desktop screenshot', { alt: 'Page 7 on desktop' });
  s.addText('Page 7 on desktop: the illustration sits beside the story, and the activity follows the text.', { x: 0.6, y: 5.8, w: 7.2, h: 0.5, fontSize: 12, color: C.accent6, margin: 0, isTextBox: true, objectName: 'Desktop caption' });
  picture(s, shot('phone-ar-p2.jpg'), 8.2, 1.6, 1.85, 4.0, 'Phone screenshot', { alt: 'Page 2 on a phone, in Arabic' });
  s.addText(bullets(['Arabic is the default. One tap switches to English and keeps the page and all answers.', 'Every page has a short story, a hands-on activity and feedback that explains why.', 'No timers, scores or alarms. Every child reaches the end.', 'Sound and animation start off.', 'Works with touch, mouse, keyboard and screen readers.'], { space: 8 }), { x: 10.3, y: 1.6, w: 2.45, h: 4.9, fontSize: 13, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Experience list' });
  s.addNotes('On a phone the book is a single scrolling page; on wider screens the illustration sits beside the text. Arabic is the default and the language can change at any point without losing progress.');
}

// ---------- 4. Storyboard ----------
{
  const s = content('Overview', 'THE 15 PAGES', 'From the first dinar to a real habit');
  const titles = ['Cover and invitation', 'Thoughtful money choices', 'Meet the Kuwaiti dinar', 'Need it or want it?', 'Give your money a plan', 'A goal worth saving for', 'Shop within your budget', 'Compare and check change', 'What does a bank do? (game)', 'How the balance changes', 'A card uses real money', 'Stop and ask for help', 'Help and care', 'Money Words crossword (game)', 'My small step starts today'];
  titles.forEach((t, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 0.6 + col * 2.46, y = 1.55 + row * 1.8;
    const f = i === 0 ? shot('cover-en.jpg') : shot(`en-p${String(i + 1).padStart(2, '0')}.jpg`);
    s.addImage({ path: f, x, y, w: 2.26, h: 1.27, sizing: { type: 'cover', w: 2.26, h: 1.27 }, objectName: `Page ${i + 1} thumbnail`, altText: `Page ${i + 1}: ${t}` });
    s.addText([{ text: `${i + 1}  `, options: { bold: true, color: C.accent1 } }, { text: t, options: { color: C.text1 } }], { x, y: y + 1.3, w: 2.26, h: 0.4, fontSize: 11.5, margin: 0, valign: 'top', isTextBox: true, objectName: `Page ${i + 1} label` });
  });
  s.addNotes('Settings are recognisably Kuwaiti: the Corniche and Kuwait Towers, Souq Al-Mubarakiya, a neighbourhood cooperative store, a bank branch and family homes.');
}

// ---------- Walkthroughs ----------
const WALKS = [
  { id: '01-cover', n: 1, title: 'Cover and language choice', ar: 'الغلاف واختيار اللغة',
    does: ['Meets Hessa, Hamad and neo on the Kuwait waterfront.', 'Reads "What is the neo account?" in plain words.', 'Switches between Arabic and English with one tap.', 'Taps "Start the journey".'],
    teaches: 'How the book works, and what the neo account is.', support: 'Sound starts off. Switching language keeps every answer. Works with sound and animation off.' },
  { id: '02-money-choices', n: 2, title: 'Making thoughtful money choices', ar: 'أتعامل مع المال بذكاء',
    does: ['Reads the short story.', 'Taps Spend, Save and Help in turn.', 'Reads an everyday example for each choice.'],
    teaches: 'Money can be spent, saved or used to help, and every family is different.', support: 'No wrong answers. A discovery stamp appears once all three are found.' },
  { id: '03-meet-dinar', n: 3, title: 'Meet the Kuwaiti dinar', ar: 'تعرّف على الدينار الكويتي',
    does: ['Taps 100-fils learning tokens into a tray.', 'Watches the total grow to 1,000 fils.', 'Sees that 1,000 fils make 1.000 KWD.', 'Tries the optional 50-fils challenge.'],
    teaches: '1 Kuwaiti dinar = 1,000 fils.', support: 'Tokens are labelled as learning tokens, not real coins. Add and remove buttons do the same job.' },
  { id: '04-needs-wants', n: 4, title: 'Do I need it or want it?', ar: 'أحتاجه أم أرغب فيه؟',
    does: ['Reads the situation on each item card.', 'Chooses Need or Want.', 'If a choice does not fit, rereads the situation and tries again.'],
    teaches: 'Needs depend on the situation. Wants are fine; needs come first.', support: 'No alarms or red crosses. Feedback explains the situation instead of saying "wrong".' },
  { id: '05-money-plan', n: 5, title: 'Give your money a plan', ar: 'لكل مبلغ خطة',
    does: ['Shares ten 100-fils tokens between Spend, Save and Help.', 'Watches the jars fill.', 'Sees the total stay at 1.000 KWD.', 'Can try a sample plan.'],
    teaches: 'Plan money before using it. Moving money does not create more.', support: 'Any plan is valid, even an empty Help jar. Feedback describes the choice without judging it.' },
  { id: '06-savings-goal', n: 6, title: 'A goal worth saving for', ar: 'هدفي يستحق الانتظار',
    does: ['Picks a goal that costs 10 dinars.', 'Starts with 5 dinars and adds 1 dinar a week.', 'Reaches the goal after 5 weeks.', 'Tries 0 fils a week and reads why that never works.'],
    teaches: 'Saving a little regularly reaches a goal.', support: 'An optional 500-fils plan takes 10 weeks. No countdowns or timers.' },
  { id: '07-budget-shop', n: 7, title: 'Shop within your budget', ar: 'أتسوّق ضمن ميزانيتي',
    does: ['Adds the notebook and pencil from the list.', 'Adds stickers and goes 100 fils over budget.', 'Puts the stickers back.', 'Pays 0.600 KWD and keeps 0.400 KWD.'],
    teaches: 'A budget is a plan. If money is short, choose what matters or wait.', support: 'Payment stays locked over budget. The wallet can never go below zero.' },
  { id: '08-compare-change', n: 8, title: 'Compare and check your change', ar: 'أقارن وأحسب الباقي',
    does: ['Compares two identical notebooks at 1.000 and 0.750 KWD.', 'Chooses one and reads why B costs less.', 'Picks the right change from three amounts.'],
    teaches: 'Compare the same item before buying, and check your change.', support: 'Wrong change shows the sum to work out. The cheapest is not always best.' },
  { id: '09-money-map', n: 9, title: 'Money Journey Map (game)', ar: 'خريطة رحلة المال',
    does: ['Taps or drags six pieces into a Kuwaiti neighbourhood.', 'Uses "Show the finished picture" or "Place one for me" when stuck.', 'Matches three money missions to home, co-op and bank.', 'Discovers three bank words.'],
    teaches: 'Where everyday money actions happen, and what a bank does.', support: 'Wrong spots cost nothing. Children can skip to the missions. A list view serves screen-reader users.' },
  { id: '10-balance', n: 10, title: 'How does the balance change?', ar: 'كيف يتغيّر الرصيد؟',
    does: ['Deposits 1 dinar from the wallet into the account.', 'Withdraws it again.', 'Reads the short transaction history.'],
    teaches: 'Deposits and withdrawals move money. The total stays 5 dinars.', support: 'Labelled as a learning simulation. A double tap only counts once.' },
  { id: '11-card-atm', n: 11, title: 'A card uses real money', ar: 'البطاقة تستخدم مالًا حقيقيًا',
    does: ['Watches neo present the neo debit cards.', 'Pays 1.000 KWD by card in the first example.', 'Opens the second example and takes 5 dinars from an ATM.'],
    teaches: 'A debit card and an ATM both use money already in the account.', support: 'No PIN entry or card details. The two examples have separate balances.' },
  { id: '12-stay-safe', n: 12, title: 'Stop and ask for help', ar: 'أتوقّف وأطلب المساعدة',
    does: ['Reads a practice message offering a prize for a code.', 'Tries "Tap the link" and reads a calm explanation.', 'Chooses "Stop, close the message and tell my parent".'],
    teaches: 'Never share a PIN or verification code. Stop and ask for help.', support: 'The practice link does nothing. The tone reassures rather than frightens.' },
  { id: '13-help-care', n: 13, title: 'Help and care for what you have', ar: 'أساعد وأحافظ على أشيائي',
    does: ['Chooses a way to help: fixing, sharing or helping the family.', 'Reads warm feedback about that action.', 'Can try the other two.'],
    teaches: 'Helping is about care, not about amounts of money.', support: 'All three options are equally right. No donations or amounts appear.' },
  { id: '14-crossword', n: 14, title: 'Money Words crossword (game)', ar: 'كلمات المال المتقاطعة',
    does: ['Picks a clue.', 'Chooses the word from the word bank, or types it.', 'Uses "Reveal a letter" if stuck.', 'Answers the optional four-question quiz.'],
    teaches: 'Reviews six money words: dinar, fils, bank, allowance, save and budget.', support: 'Separate Arabic and English grids. Hints have no penalty. A clue list works with screen readers.' },
  { id: '15-my-step', n: 15, title: 'My small step starts today', ar: 'خطوتي الصغيرة تبدأ اليوم',
    does: ['Chooses one habit to try with a parent.', 'Sees it on a keepsake Money Explorer card.', 'Saves or prints the card, or replays a game.'],
    teaches: 'Turning what they learned into one real habit.', support: 'No name, photo or personal data. A keepsake, not a certificate.' },
];
const firstWalkSlide = 7; // cover, summary, experience, storyboard, divider, index = 6 slides before

pres.addSection({ title: 'Walkthrough videos' });
{
  const s = pres.addSlide({ masterName: 'DIVIDER', sectionTitle: 'Walkthrough videos' });
  s.addText('INTERACTIVE WALKTHROUGHS', { placeholder: 'kicker' });
  s.addText('See exactly what a child does on each page', { placeholder: 'title' });
  s.addText('15 short videos recorded from the real book, about 8 minutes in total. A yellow pointer shows where the child taps, and a caption explains each step. Click a video to play it in PowerPoint.', { placeholder: 'body' });
  s.addImage({ path: img('neo-character.png'), x: 10.6, y: 3.9, w: 2.1, h: 2.7, objectName: 'neo character', altText: 'neo' });
  s.addNotes('Each video was recorded by driving the actual production build, step by step, the way a child would. Nothing is mocked. The pointer shows each tap, including some deliberately wrong answers so you can see the gentle feedback.');
}
{
  const s = content('Walkthrough videos', 'VIDEO INDEX', 'Fifteen walkthroughs: click a thumbnail to jump to it');
  WALKS.forEach((wk, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 0.6 + col * 2.46, y = 1.55 + row * 1.8;
    s.addImage({ path: img(`poster-${wk.id}.png`), x, y, w: 2.26, h: 1.27, objectName: `Walkthrough ${wk.n} thumbnail`, altText: `Walkthrough ${wk.n}: ${wk.title}`, hyperlink: { slide: firstWalkSlide + i, tooltip: `Go to walkthrough ${wk.n}` } });
    s.addText([{ text: `${wk.n}  `, options: { bold: true, color: C.accent1 } }, { text: wk.title.replace(' (game)', ''), options: { color: C.text1 } }, { text: `  ${dur(wk.id)}`, options: { color: C.accent6 } }], { x, y: y + 1.3, w: 2.26, h: 0.4, fontSize: 11, margin: 0, valign: 'top', isTextBox: true, objectName: `Walkthrough ${wk.n} label` });
  });
  s.addNotes('Thumbnails link to the matching walkthrough slide. The two games are on pages 9 and 14.');
}
WALKS.forEach((wk) => {
  const s = content('Walkthrough videos', `INTERACTIVE WALKTHROUGH ${wk.n} OF 15${wk.n === 14 ? ' · SHOWN IN ARABIC' : ''}`, `Page ${wk.n}: ${wk.title}`);
  s.addMedia({ type: 'video', path: path.join(VIDS, `${wk.id}.mp4`), x: 0.6, y: 1.6, w: 7.7, h: 4.33, cover: b64(img(`poster-${wk.id}.png`)), objectName: `Walkthrough video ${wk.n}` });
  s.addText([{ text: 'Click the video to play  ', options: { bold: true, color: C.text2 } }, { text: `${dur(wk.id)} · ${wk.n === 14 ? 'Arabic interface, English captions' : 'English interface; Arabic works the same way'}`, options: { color: C.accent6 } }], { x: 0.6, y: 6.05, w: 7.7, h: 0.35, fontSize: 12, margin: 0, isTextBox: true, objectName: 'Video caption' });
  s.addText(wk.ar, { x: 0.6, y: 6.42, w: 7.7, h: 0.4, fontSize: 14, bold: true, color: C.accent1, margin: 0, rtlMode: true, align: 'left', isTextBox: true, objectName: 'Arabic page title' });
  card(s, 8.65, 1.6, 4.1, 5.2, 'Explanation panel');
  s.addText('What the child does', { x: 8.9, y: 1.78, w: 3.6, h: 0.35, fontSize: 16, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Does heading' });
  s.addText(bullets(wk.does, { numbered: true, space: 5 }), { x: 8.9, y: 2.18, w: 3.65, h: 2.35, fontSize: 13.5, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Does list' });
  s.addText('What it teaches', { x: 8.9, y: 4.6, w: 3.6, h: 0.32, fontSize: 16, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Teaches heading' });
  s.addText(wk.teaches, { x: 8.9, y: 4.93, w: 3.65, h: 0.62, fontSize: 13.5, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Teaches text' });
  s.addText('Built-in support', { x: 8.9, y: 5.62, w: 3.6, h: 0.32, fontSize: 16, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Support heading' });
  s.addText(wk.support, { x: 8.9, y: 5.95, w: 3.65, h: 0.78, fontSize: 13, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Support text' });
  s.addNotes(`Walkthrough ${wk.n}: ${wk.title}. What the child does: ${wk.does.join(' ')} What it teaches: ${wk.teaches} Built-in support: ${wk.support}`);
});

// ---------- neo, brand, safety, quality, delivery ----------
pres.addSection({ title: 'Brand and quality' });
{
  const s = content('Brand and quality', 'NEO INTEGRATION', 'neo guides children through the book');
  s.addImage({ path: img('neo-logo.png'), x: 0.6, y: 1.55, w: 1.35, h: 0.86, objectName: 'neo logo', altText: 'neo from Gulf Bank' });
  s.addImage({ path: shot('neo-intro-en.jpg'), x: 0.6, y: 2.6, w: 3.6, h: 3.95, sizing: { type: 'crop', x: 0, y: 0, w: 3.6, h: 3.95 }, objectName: 'neo intro screenshot', altText: 'What is the neo account? section' });
  picture(s, shot('neo-card-guide-en.jpg'), 4.6, 1.6, 4.3, 1.19, 'neo card guide screenshot', { alt: 'neo presents the cards on page 11' });
  picture(s, shot('neo-guide-cover.jpg'), 4.6, 3.05, 3.9, 1.04, 'neo cover guide screenshot', { alt: 'neo speech bubble on the cover' });
  s.addText(bullets(['Page 1: "What is the neo account?" explains the account and its features, including what interest means.', 'neo’s speech bubbles on pages 1, 4, 6 and 15 repeat the lesson.', 'Page 11: the official animation presents the red and blue neo debit cards.', 'Page 9: a "Meet the neo account" panel for children.', 'Account details for parents sit in the parent section, with a note to check current terms.', 'No "open an account" buttons. The account is presented as optional.'], { space: 6 }), { x: 4.6, y: 4.35, w: 8.1, h: 2.45, fontSize: 14, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'neo list' });
  s.addImage({ path: img('neo-card-red.png'), x: 10.6, y: 1.6, w: 0.95, h: 1.5, objectName: 'neo red card', altText: 'Red neo debit card' });
  s.addImage({ path: img('neo-card-blue.png'), x: 11.7, y: 1.75, w: 0.95, h: 1.5, objectName: 'neo blue card', altText: 'Blue neo debit card' });
  s.addNotes('neo appears on five pages. Children see a plain description; product facts are for parents and carry a note to check current terms. The facts come from 2023 materials and need Compliance confirmation.');
}
{
  const s = content('Brand and quality', 'BRAND AND CAMPAIGN', 'Built on the Gulf Bank Brand Guidelines 2026');
  s.addText(bullets(['Logo: the supplied vector artwork, top right on every page, never redrawn or recoloured.', 'Colours: the published red, blue and grey values. Every text colour pairing passes contrast checks.', 'Type: Cairo for Arabic and English, hosted with the book.', 'Brand arrows: the real artwork from the guide, always pointing right or up.', 'Diraya: text credit on the cover, the last page and the parent section, naming the Central Bank of Kuwait (oversight) and the Kuwait Banking Association (management). No invented campaign artwork and no claim of approval.', 'Illustrations: original artwork made for this book, with no third-party or AI-generated images.'], { space: 8 }), { x: 0.6, y: 1.6, w: 6.3, h: 5.2, fontSize: 14.5, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Brand list' });
  picture(s, shot('cover-ar.jpg'), 7.3, 1.6, 5.45, 3.66, 'Arabic cover screenshot', { alt: 'The Arabic cover' });
  s.addText('The Arabic cover, with the short Diraya credit above the title.', { x: 7.3, y: 5.4, w: 5.45, h: 0.4, fontSize: 12, color: C.accent6, margin: 0, isTextBox: true, objectName: 'Arabic cover caption' });
  s.addNotes('Brand use follows the 2026 guidelines. One open question for Brand: the supplied logo file’s colours differ slightly from the published values; the logo was kept exactly as supplied.');
}
{
  const s = content('Brand and quality', 'SAFE FOR CHILDREN AND FOR THE BANK', 'Nothing a child does here touches real banking');
  const tiles = [
    ['No personal data', 'The book never asks for a name, photo, age, email, phone or account number. Progress is saved on the device only if a parent turns it on.'],
    ['No banking connection', 'No login, banking systems, real transactions, payment screens or PIN entry. Every simulation is labelled as one.'],
    ['No tracking', 'No analytics, ads or third-party scripts. Nothing loads from outside the bank’s own servers.'],
    ['Correct money facts', '1 KWD = 1,000 fils, real coin values, no other currencies. Prices are marked as learning examples.'],
    ['Calm safety lesson', 'Children learn to stop, close a strange message and ask a parent, without fear and without sharing any code.'],
    ['No pressure', 'No timers, lives, leaderboards or purchases. A keepsake card at the end, not a certificate.'],
  ];
  tiles.forEach(([t, d], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 4.1, y = 1.65 + row * 2.6;
    card(s, x, y, 3.9, 2.35, `Tile ${i + 1}`);
    s.addText(t, { x: x + 0.25, y: y + 0.22, w: 3.4, h: 0.4, fontSize: 18, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: `Tile ${i + 1} title` });
    s.addText(d, { x: x + 0.25, y: y + 0.7, w: 3.45, h: 1.5, fontSize: 14, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: `Tile ${i + 1} text` });
  });
  s.addNotes('The book is fully isolated from real banking and collects no personal data.');
}
{
  const s = content('Brand and quality', 'QUALITY CHECKS', 'Tested before review, with honest gaps');
  const tiles = [
    ['82 / 82', 'Unit tests passed', 'Money maths, crossword grids, both languages complete, contrast and neo content.'],
    ['89 / 89', 'Browser checks passed', 'Every activity played through, language switching, saved progress, website embedding and printing.'],
    ['0', 'Accessibility violations', 'Automated WCAG 2.2 AA scan of all 15 pages in both languages.'],
    ['225 KB', 'First load', 'The target was 2 MB. The main content appears in about 1.3 s on a slow mobile connection.'],
    ['320 px', 'Smallest screen tested', 'No sideways scrolling from small phones to desktop, in portrait and landscape.'],
  ];
  tiles.forEach(([n, t, d], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 4.1, y = 1.65 + row * 2.6;
    card(s, x, y, 3.9, 2.35, `Quality ${i + 1}`);
    s.addText(n, { x: x + 0.25, y: y + 0.18, w: 3.4, h: 0.7, fontSize: 36, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: `Quality ${i + 1} value` });
    s.addText(t, { x: x + 0.25, y: y + 0.9, w: 3.4, h: 0.35, fontSize: 16, bold: true, color: C.text1, margin: 0, isTextBox: true, objectName: `Quality ${i + 1} title` });
    s.addText(d, { x: x + 0.25, y: y + 1.28, w: 3.45, h: 1.0, fontSize: 13, color: C.accent6, margin: 0, valign: 'top', isTextBox: true, objectName: `Quality ${i + 1} text` });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.8, y: 4.25, w: 3.9, h: 2.35, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: C.accent1, width: 2 }, objectName: 'Not tested box' });
  s.addText('Not tested yet', { x: 9.05, y: 4.45, w: 3.4, h: 0.4, fontSize: 18, bold: true, color: C.accent1, margin: 0, isTextBox: true, objectName: 'Not tested title' });
  s.addText('Inside the real iOS and Android apps, on Safari, with screen-reader users and with children. These need the bank’s test access.', { x: 9.05, y: 4.92, w: 3.45, h: 1.55, fontSize: 14, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Not tested text' });
  s.addNotes('All automated checks pass. The remaining tests need access the bank controls: the real apps, Safari devices, screen-reader users and a session with children.');
}
{
  const s = content('Brand and quality', 'READY FOR THE WEBSITE AND THE APPS', 'A self-contained package the bank’s teams can host');
  card(s, 0.6, 1.65, 5.95, 3.6, 'Website card');
  s.addText('Website', { x: 0.85, y: 1.85, w: 5.4, h: 0.4, fontSize: 20, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Website heading' });
  s.addText(bullets(['Static files with no server code, hosted at a path such as /kids/money-book/.', 'Can be embedded in an existing page, with a ready example (and a Django CMS snippet if that is the platform).', 'Security header settings documented for the web team.'], { space: 8 }), { x: 0.85, y: 2.35, w: 5.5, h: 2.8, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Website list' });
  card(s, 6.8, 1.65, 5.95, 3.6, 'Apps card');
  s.addText('iOS and Android apps', { x: 7.05, y: 1.85, w: 5.4, h: 0.4, fontSize: 20, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: 'Apps heading' });
  s.addText(bullets(['Opens in the apps’ existing web view, with guidance on back and close buttons, screen edges, sound and downloads.', 'Works without app changes. An optional close button and page events are available.', 'App releases stay with the app teams’ normal process.'], { space: 8 }), { x: 7.05, y: 2.35, w: 5.5, h: 2.8, fontSize: 15, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Apps list' });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.5, w: 12.15, h: 1.2, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: 'DCDDDE', width: 1.5, dashType: 'dash' }, objectName: 'Handover box' });
  s.addText([{ text: 'Handover pack: ', options: { bold: true, color: C.text2 } }, { text: 'source code, production build, README, integration guide, brand notes, narration scripts for all 15 pages in both languages, these walkthrough videos and the script that re-records them, a verification report and a release checklist for each team.', options: { color: C.text1 } }], { x: 0.85, y: 5.6, w: 11.7, h: 1.0, fontSize: 14.5, margin: 0, valign: 'middle', isTextBox: true, objectName: 'Handover text' });
  s.addNotes('The package needs no backend. The website and app teams host and open it; app releases follow their usual process.');
}

// ---------- Decisions, items, next steps ----------
pres.addSection({ title: 'Decisions and next steps' });
function numbered(s, items, x, y, w, rowH, prefix, start = 1) {
  items.forEach(([t, d, owner], i) => {
    const yy = y + i * rowH;
    s.addShape(pres.shapes.OVAL, { x, y: yy, w: 0.42, h: 0.42, fill: { color: C.accent1 }, line: { color: C.accent1 }, objectName: `${prefix} ${i + 1} number circle` });
    s.addText(String(i + start), { x, y: yy, w: 0.42, h: 0.42, fontSize: 15, bold: true, color: C.background1, align: 'center', valign: 'middle', margin: 0, isTextBox: true, objectName: `${prefix} ${i + 1} number` });
    const runs = [{ text: t, options: { bold: true, color: C.text2, breakLine: true, fontSize: 16 } }, { text: d, options: { color: C.text1, fontSize: 13.5, breakLine: !!owner } }];
    if (owner) runs.push({ text: owner, options: { color: C.accent1, bold: true, fontSize: 11.5 } });
    s.addText(runs, { x: x + 0.6, y: yy - 0.04, w: w - 0.6, h: rowH - 0.06, margin: 0, valign: 'top', isTextBox: true, objectName: `${prefix} ${i + 1} text` });
  });
}
{
  const s = content('Decisions and next steps', 'DECISIONS FOR MANAGEMENT', 'Five decisions to move forward');
  numbered(s, [
    ['Approve the story, the characters (Hessa and Hamad) and the illustration style', 'The art is original drawn work. It can be upgraded later to commissioned 3D-style illustrations; briefs exist for every page.'],
    ['Approve how neo appears', 'Guide on five pages, a children’s panel on page 9, and account details for parents only. neo’s lines are a draft for Marketing sign-off.'],
    ['Confirm whether account facts may appear', 'Ages 0 to 14, 10 KWD to open, interest, opened in the app, debit card. They come from 2023 materials and can be hidden with one switch until Compliance confirms them.'],
    ['Choose narration for launch', 'A recorded human voice, a licensed synthetic voice, or launch without audio. Scripts are ready either way.'],
    ['Confirm the digital logo master', 'The supplied logo file’s colours differ slightly from the guide’s published values. The logo was kept exactly as supplied.'],
  ], 0.6, 1.7, 12.1, 1.02, 'Decision');
  s.addNotes('These five decisions unblock the release version.');
}
{
  const s = content('Decisions and next steps', 'ITEMS REQUESTED AFTER APPROVAL', 'What I need to finish the release version');
  const left = [
    ['Current neo account terms', 'Or access to the neo page on e-gulfbank.com, which was blocked from my working environment.', 'Compliance / Marketing'],
    ['Transparent neo master files', 'The standing character and the card animation without white backgrounds, plus the neo logo as a vector.', 'Brand'],
    ['Narration recordings or a voice decision', '15 pages in Arabic and 15 in English, using the scripts provided.', 'Marketing'],
    ['Diraya campaign artwork (optional)', 'Only if a logo is wanted, from the approved media kit with its co-branding rules.', 'Marketing'],
  ];
  const right = [
    ['Editorial review of all text', 'Arabic and English story, activity and parent copy, plus neo’s lines.', 'Arabic and English editorial'],
    ['Production web addresses', 'The website and app addresses that will host or embed the book, for the security settings.', 'Website / Information Security'],
    ['Test access to the iOS and Android apps', 'To check the book inside the real apps before release.', 'App teams'],
    ['Accessibility and child testing', 'A screen-reader review and a short session with children aged 7 to 11.', 'Accessibility / Marketing'],
  ];
  numbered(s, left, 0.6, 1.7, 5.9, 1.3, 'Item');
  numbered(s, right, 6.85, 1.7, 5.9, 1.3, 'Item right', 5);
  s.addNotes('Each item lists the team that owns it.');
}
{
  const s = content('Decisions and next steps', 'NEXT STEPS', 'From approval to release');
  const steps = [['Approval', 'Management approves the draft and the five decisions.'], ['Collect items', 'Teams send the items on the previous slide.'], ['Finish content', 'Add final neo files, confirmed terms, narration and editorial changes.'], ['Staging', 'The web team hosts the book on a bank test server; the apps open it.'], ['Reviews', 'Brand, Compliance, Information Security, Accessibility and a child test.'], ['Release', 'Publish on the website and in the apps.']];
  steps.forEach(([t, d], i) => {
    const x = 0.6 + i * 2.05;
    card(s, x, 1.7, 1.9, 2.55, `Step ${i + 1}`);
    s.addText(String(i + 1), { x: x + 0.2, y: 1.85, w: 1.5, h: 0.4, fontSize: 18, bold: true, color: C.accent1, margin: 0, isTextBox: true, objectName: `Step ${i + 1} number` });
    s.addText(t, { x: x + 0.2, y: 2.25, w: 1.6, h: 0.4, fontSize: 16, bold: true, color: C.text2, margin: 0, isTextBox: true, objectName: `Step ${i + 1} title` });
    s.addText(d, { x: x + 0.2, y: 2.7, w: 1.6, h: 1.45, fontSize: 12.5, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: `Step ${i + 1} text` });
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 4.65, w: 8.5, h: 1.75, rectRadius: 0.12, fill: { color: C.background1 }, line: { color: C.accent1, width: 2.5 }, objectName: 'Request box' });
  s.addText('Request', { x: 0.85, y: 4.8, w: 8, h: 0.4, fontSize: 20, bold: true, color: C.accent1, margin: 0, isTextBox: true, objectName: 'Request heading' });
  s.addText('Approve the draft so I can collect the items above and complete the release version of The Little Dinar Journey with neo.', { x: 0.85, y: 5.25, w: 8.0, h: 1.0, fontSize: 16, color: C.text1, margin: 0, valign: 'top', isTextBox: true, objectName: 'Request text' });
  s.addImage({ path: img('neo-character.png'), x: 9.6, y: 4.2, w: 1.75, h: 2.25, objectName: 'neo character', altText: 'neo' });
  s.addImage({ path: img('neo-card-red.png'), x: 11.45, y: 4.9, w: 0.78, h: 1.23, objectName: 'neo red card', altText: 'Red neo debit card' });
  s.addImage({ path: img('neo-card-blue.png'), x: 12.05, y: 5.1, w: 0.78, h: 1.23, objectName: 'neo blue card', altText: 'Blue neo debit card' });
  s.addNotes('No dates are given here because they depend on when the requested items arrive.');
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})();

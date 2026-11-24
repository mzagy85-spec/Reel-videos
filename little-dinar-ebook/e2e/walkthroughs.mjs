// Records one walkthrough video per interactive page, driving the real production build like a child would.
// Each video opens with a title card, shows a pointer that moves to every control before it is tapped,
// and explains each step with a caption. Output: WebM per page, then converted to MP4 by
// e2e/walkthroughs-encode.sh.
//
// Run: npm run build && npx vite preview --port 4173   (in another terminal)
//      node e2e/walkthroughs.mjs http://localhost:4173/ <outDir> [onlyId]

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, renameSync, readdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [BASE = 'http://localhost:4173/', OUT = 'e2e/out/walkthroughs', ONLY] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const W = 1280, H = 720;

// Overlay: title card, caption bar and pointer. Injected after load; it lives outside the React root,
// so it survives in-book navigation.
const OVERLAY = `
(() => {
  if (window.__wt) return;
  const css = document.createElement('style');
  css.textContent = \`
    #wt-cursor { position: fixed; left: 0; top: 0; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%;
      background: rgba(255,202,54,.55); border: 3px solid #020266; z-index: 2147483646; pointer-events: none;
      transition: transform .55s cubic-bezier(.4,.1,.2,1); transform: translate(640px, 760px); box-shadow: 0 2px 8px rgba(0,0,0,.25); }
    .wt-ripple { position: fixed; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; border: 4px solid #CE0000;
      z-index: 2147483645; pointer-events: none; animation: wt-r .6s ease-out forwards; }
    @keyframes wt-r { from { transform: scale(.6); opacity: 1; } to { transform: scale(2.6); opacity: 0; } }
    #wt-cap { position: fixed; left: 50%; bottom: 86px; transform: translateX(-50%); max-width: 1000px; z-index: 2147483644; pointer-events: none;
      background: rgba(2,2,102,.92); color: #fff; font: 600 22px/1.45 Cairo, sans-serif; padding: 12px 26px; border-radius: 16px;
      box-shadow: 0 6px 24px rgba(0,0,0,.25); text-align: center; transition: opacity .3s; opacity: 0; direction: ltr; }
    #wt-cap.on { opacity: 1; }
    #wt-step { position: fixed; left: 18px; top: 74px; z-index: 2147483644; pointer-events: none; background: #CE0000; color: #fff;
      font: 700 15px/1 Cairo, sans-serif; padding: 9px 14px; border-radius: 999px; direction: ltr; }
    #wt-card { position: fixed; inset: 0; z-index: 2147483647; background: #EF2B2D; color: #fff; display: flex; flex-direction: column;
      align-items: center; justify-content: center; text-align: center; font-family: Cairo, sans-serif; transition: opacity .5s; direction: ltr; }
    #wt-card .k { font-size: 24px; font-weight: 700; opacity: .95; margin-bottom: 8px; }
    #wt-card .t { font-size: 58px; font-weight: 700; line-height: 1.2; }
    #wt-card .a { font-size: 40px; font-weight: 700; margin-top: 6px; direction: rtl; }
    #wt-card .s { font-size: 22px; font-weight: 600; margin-top: 22px; max-width: 900px; line-height: 1.5; }
  \`;
  document.head.appendChild(css);
  const cur = document.createElement('div'); cur.id = 'wt-cursor'; document.body.appendChild(cur);
  const cap = document.createElement('div'); cap.id = 'wt-cap'; document.body.appendChild(cap);
  const step = document.createElement('div'); step.id = 'wt-step'; document.body.appendChild(step);
  window.__wt = {
    move(x, y) { cur.style.transform = 'translate(' + x + 'px,' + y + 'px)'; },
    ripple(x, y) { const r = document.createElement('div'); r.className = 'wt-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 700); },
    cap(t) { if (!t) { cap.classList.remove('on'); return; } cap.textContent = t; cap.classList.add('on'); },
    step(t) { step.textContent = t; step.style.display = t ? 'block' : 'none'; },
    card(k, t, a, s) { const c = document.createElement('div'); c.id = 'wt-card'; c.innerHTML = '<div class="k"></div><div class="t"></div><div class="a"></div><div class="s"></div>';
      c.querySelector('.k').textContent = k; c.querySelector('.t').textContent = t; c.querySelector('.a').textContent = a; c.querySelector('.s').textContent = s; document.body.appendChild(c); },
    uncard() { const c = document.getElementById('wt-card'); if (c) { c.style.opacity = '0'; setTimeout(() => c.remove(), 600); } },
  };
})();`;

function helpers(page) {
  const pause = (ms) => page.waitForTimeout(ms);
  const cap = async (text, ms = 2600) => { await page.evaluate((t) => window.__wt.cap(t), text); if (ms) await pause(ms); };
  const center = async (loc) => {
    loc = loc.filter({ visible: true }).first();
    await loc.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await pause(650);
    const b = await loc.boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const point = async (loc) => { const p = await center(loc); await page.evaluate(({ x, y }) => window.__wt.move(x, y), p); await pause(650); return p; };
  const tap = async (loc, after = 1100) => {
    const p = await point(loc);
    await page.evaluate(({ x, y }) => window.__wt.ripple(x, y), p);
    await page.mouse.click(p.x, p.y);
    await pause(after);
  };
  const show = async (loc, ms = 1600) => { await center(loc); await pause(ms); };
  const go = async (n) => { await page.evaluate((x) => { location.hash = `#/page/${x}`; }, n); await page.waitForSelector('#page-heading'); await pause(700); };
  return { pause, cap, tap, point, show, go };
}

const WALKS = [
  {
    id: '01-cover', page: 1, lang: 'en', title: 'Cover and language choice', ar: 'الغلاف واختيار اللغة',
    summary: 'Page 1: the child meets Hessa, Hamad and neo, picks a language and starts the journey.',
    async run(p, h) {
      await h.cap('The cover is page 1 of 15. neo, the Gulf Bank character, welcomes the child.', 3200);
      await h.show(p.locator('.cover-panel .neo-guide'), 1200);
      await h.cap('A short section explains what the neo account is, in plain words.', 1200);
      await h.show(p.locator('.neo-intro'), 2600);
      await h.cap('One tap switches the whole book to Arabic, right to left.', 800);
      await h.tap(p.locator('.lang-selector button[lang="ar"]'), 2400);
      await h.cap('And back to English. Nothing the child has done is lost.', 800);
      await h.tap(p.locator('.lang-selector button[lang="en"]'), 1800);
      await h.cap('Sound starts off. The child (or a parent) can turn soft sounds on.', 800);
      await h.point(p.locator('.sound-toggle')); await h.pause(1600);
      await h.cap('"Start the journey" opens page 2.', 800);
      await h.tap(p.getByRole('button', { name: 'Start the journey' }), 2200);
    },
  },
  {
    id: '02-money-choices', page: 2, lang: 'en', title: 'Making thoughtful money choices', ar: 'أتعامل مع المال بذكاء',
    summary: 'Page 2: three ways to use money. Each tap reveals an everyday example.',
    async run(p, h) {
      await h.cap('The child reads the short story, then taps each choice.', 2600);
      await h.cap('Spend: an example of buying something needed.', 600);
      await h.tap(p.locator('.choice-stone').nth(0), 2600);
      await h.cap('Save: keeping part of an Eid gift for a goal.', 600);
      await h.tap(p.locator('.choice-stone').nth(1), 2600);
      await h.cap('Help: helping can be time or effort, not only money.', 600);
      await h.tap(p.locator('.choice-stone').nth(2), 2400);
      await h.cap('All three found: the page earns its discovery stamp.', 600);
      await h.show(p.locator('.stamp-note'), 2400);
    },
  },
  {
    id: '03-meet-dinar', page: 3, lang: 'en', title: 'Meet the Kuwaiti dinar', ar: 'تعرّف على الدينار الكويتي',
    summary: 'Page 3: counting ten 100-fils learning tokens into a tray to make one dinar.',
    async run(p, h) {
      await h.cap('Each token is a labelled learning token worth 100 fils, not a picture of a real coin.', 3000);
      await h.cap('The child taps tokens into the tray. The total updates with every tap.', 600);
      for (let i = 0; i < 4; i++) await h.tap(p.locator('.token-pool .token-btn').first(), 750);
      await h.show(p.locator('.counter'), 1200);
      await h.cap('Tapping a token in the tray takes it back out.', 600);
      await h.tap(p.locator('.token-tray .token-btn').last(), 1400);
      await h.cap('Keep going to ten tokens...', 400);
      for (let i = 0; i < 7; i++) await h.tap(p.locator('.token-pool .token-btn').first(), 520);
      await h.cap('10 × 100 fils = 1,000 fils = 1.000 KWD. That is one dinar.', 600);
      await h.show(p.locator('.tokens-activity .feedback'), 2600);
      await h.cap('An optional challenge: two 50-fils tokens make 100 fils.', 600);
      await h.tap(p.locator('details.challenge summary'), 900);
      await h.tap(p.getByRole('button', { name: 'Add 50 fils', exact: true }), 700);
      await h.tap(p.getByRole('button', { name: 'Add 50 fils', exact: true }), 1800);
    },
  },
  {
    id: '04-needs-wants', page: 4, lang: 'en', title: 'Do I need it or want it?', ar: 'أحتاجه أم أرغب فيه؟',
    summary: 'Page 4: sorting four items by their situation, with gentle feedback when the child gets one wrong.',
    async run(p, h) {
      await h.cap('neo adds a tip, and each item card describes a situation.', 2800);
      await h.cap('Pencil: "You have no pencil, and school starts tomorrow." The child taps Need.', 600);
      await h.tap(p.locator('.item-card.is-active .btn-sort.need'), 2400);
      await h.cap('Glittery pencil: the child already has two pencils. Suppose they tap Need...', 600);
      await h.tap(p.locator('.item-card.is-active .btn-sort.need'), 2600);
      await h.cap('No alarm, no red cross. The book points back to the situation, and the child tries again.', 600);
      await h.tap(p.locator('.item-card.is-active .btn-sort.want'), 2400);
      await h.cap('Water bottle on a hot day: a need.', 600);
      await h.tap(p.locator('.item-card.is-active .btn-sort.need'), 1800);
      await h.cap('Toy car: a fun want. Wanting things is fine; needs come first.', 600);
      await h.tap(p.locator('.item-card.is-active .btn-sort.want'), 2600);
    },
  },
  {
    id: '05-money-plan', page: 5, lang: 'en', title: 'Give your money a plan', ar: 'لكل مبلغ خطة',
    summary: 'Page 5: sharing ten 100-fils tokens between Spend, Save and Help jars. The total always stays 1 dinar.',
    async run(p, h) {
      await h.cap('Ten tokens (1 dinar) wait to be shared between three jars.', 2600);
      const plus = (i) => p.locator('.jar').nth(i).locator('.btn-step.btn-primary');
      await h.cap('The child adds tokens to the Save jar with the + button...', 400);
      for (let i = 0; i < 4; i++) await h.tap(plus(1), 550);
      await h.cap('...and to Spend.', 300);
      for (let i = 0; i < 5; i++) await h.tap(plus(0), 500);
      await h.cap('The line below always shows the total is still 1.000 KWD. Money is moved, not made.', 600);
      await h.show(p.locator('.conservation'), 2200);
      await h.cap('Help can get a token, or stay empty: helping can be time or effort.', 600);
      await h.tap(plus(2), 1400);
      await h.cap('The plan is done. The feedback describes the choice and never calls a plan wrong.', 600);
      await h.show(p.locator('.jars-activity .feedback'), 2800);
    },
  },
  {
    id: '06-savings-goal', page: 6, lang: 'en', title: 'A goal worth saving for', ar: 'هدفي يستحق الانتظار',
    summary: 'Page 6: choosing a 10-dinar goal and saving 1 dinar a week from 5 dinars. It takes 5 weeks.',
    async run(p, h) {
      await h.cap('The child picks a goal. Each one costs 10 dinars in this learning example.', 600);
      await h.tap(p.locator('.goal-card').first(), 1800);
      await h.cap('They already have 5 dinars and save 1 dinar each week.', 2400);
      await h.cap('Each tap adds one week. The savings path fills up.', 600);
      for (let i = 0; i < 5; i++) await h.tap(p.getByRole('button', { name: /Add one week/ }), 900);
      await h.cap('Goal reached after 5 weeks. Waiting was worth it.', 600);
      await h.show(p.locator('.goal-activity .feedback'), 2400);
      await h.cap('What if they save nothing each week? The book explains why the goal is never reached.', 600);
      await h.tap(p.getByRole('button', { name: '0 fils', exact: true }), 2600);
    },
  },
  {
    id: '07-budget-shop', page: 7, lang: 'en', title: 'Shop within your budget', ar: 'أتسوّق ضمن ميزانيتي',
    summary: 'Page 7: shopping at the co-op with 1 dinar. Going over budget blocks payment until something goes back.',
    async run(p, h) {
      await h.cap('The child has 1.000 KWD and a list: a notebook and a pencil.', 2600);
      await h.tap(p.getByRole('button', { name: 'Add School notebook to basket' }), 900);
      await h.tap(p.getByRole('button', { name: 'Add Pencil to basket' }), 1200);
      await h.cap('Stickers are an extra. Adding them puts the basket 100 fils over budget.', 600);
      await h.tap(p.getByRole('button', { name: 'Add Stickers to basket' }), 1600);
      await h.show(p.locator('.shop-activity .feedback'), 2600);
      await h.cap('The Pay button stays locked. There is no borrowing and no going below zero.', 2400);
      await h.cap('The child puts the stickers back...', 600);
      await h.tap(p.getByRole('button', { name: 'Put Stickers back' }), 1400);
      await h.cap('...and pays 0.600 KWD. 0.400 KWD is left.', 600);
      await h.tap(p.getByRole('button', { name: /^Pay/ }), 2600);
    },
  },
  {
    id: '08-compare-change', page: 8, lang: 'en', title: 'Compare and check your change', ar: 'أقارن وأحسب الباقي',
    summary: 'Page 8: two identical notebooks at different prices, then counting the right change.',
    async run(p, h) {
      await h.cap('Two identical notebooks: A costs 1.000 KWD, B costs 0.750 KWD.', 2600);
      await h.cap('If the child picks A, the book explains B is the same notebook for 250 fils less.', 600);
      await h.tap(p.locator('.compare-card').nth(0), 2800);
      await h.tap(p.locator('.compare-card').nth(1), 1600);
      await h.cap('Next: they paid 1.000 KWD. How much change? Suppose they pick 150 fils...', 600);
      await h.tap(p.getByRole('button', { name: '150 fils change' }), 2400);
      await h.cap('The book shows the sum to work out: 1.000 − 0.750.', 600);
      await h.tap(p.getByRole('button', { name: '250 fils change' }), 2600);
    },
  },
  {
    id: '09-money-map', page: 9, lang: 'en', title: 'Money Journey Map (game)', ar: 'خريطة رحلة المال',
    summary: 'Page 9: a six-piece neighbourhood puzzle, then matching money missions to places. Tap, keyboard or drag.',
    async run(p, h) {
      await h.cap('The Money Journey Map: a drawn Kuwaiti neighbourhood in six pieces.', 600);
      await h.show(p.locator('.map-board'), 2200);
      await h.cap('The child picks a piece, then taps where it belongs.', 600);
      await h.tap(p.getByRole('button', { name: 'Piece: Bank' }), 900);
      await h.cap('A wrong spot? The piece just stays in the tray, with a hint. No penalty.', 600);
      await h.tap(p.getByRole('button', { name: /row 1, position 1/ }), 2200);
      await h.tap(p.getByRole('button', { name: /row 2, position 3/ }), 1600);
      await h.cap('Pieces can also be dragged into place.', 600);
      {
        // Keep the board and the tray both in view while dragging.
        await p.locator('.map-stage').evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        await h.pause(700);
        await p.evaluate(() => window.scrollBy({ top: -70 }));
        await h.pause(300);
        const piece = p.getByRole('button', { name: 'Piece: Kuwait Towers' });
        const pb = await piece.boundingBox();
        const from = { x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 };
        await p.evaluate(({ x, y }) => window.__wt.move(x, y), from); await h.pause(700);
        const slot = p.getByRole('button', { name: /row 1, position 1/ });
        const sb = await slot.boundingBox();
        const to = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
        await p.mouse.move(from.x, from.y); await p.mouse.down();
        for (let i = 1; i <= 14; i++) {
          const x = from.x + ((to.x - from.x) * i) / 14, y = from.y + ((to.y - from.y) * i) / 14;
          await p.mouse.move(x, y); await p.evaluate(({ x, y }) => window.__wt.move(x, y), { x, y }); await h.pause(45);
        }
        await p.mouse.up(); await h.pause(1400);
      }
      await h.cap('Stuck? "Show the finished picture" overlays the answer.', 600);
      await h.tap(p.getByRole('button', { name: 'Show the finished picture' }), 2200);
      await h.tap(p.getByRole('button', { name: 'Hide the finished picture' }), 800);
      await h.cap('"Place one for me" helps too. Children can even skip straight to the missions.', 600);
      for (let i = 0; i < 6 && (await p.locator('.tray-piece').count()) > 0; i++) await h.tap(p.getByRole('button', { name: 'Place one for me' }), 700);
      await h.cap('The map is complete. Now the real lesson: where does each money mission happen?', 600);
      await h.show(p.locator('.missions'), 2400);
      await h.cap('Deposit money with a parent: the child taps Park first...', 600);
      await h.tap(p.getByRole('group', { name: /Deposit money/ }).getByRole('button', { name: 'Community park' }), 2400);
      await h.cap('...gets a gentle nudge, and picks Bank.', 600);
      await h.tap(p.getByRole('group', { name: /Deposit money/ }).getByRole('button', { name: 'Bank' }), 2000);
      await h.tap(p.getByRole('group', { name: /Plan a savings goal/ }).getByRole('button', { name: 'Home' }), 1000);
      await h.tap(p.getByRole('group', { name: /Compare prices/ }).getByRole('button', { name: 'Cooperative store' }), 2000);
      await h.cap('Three bank words to discover: account, balance and payment.', 600);
      await h.tap(p.locator('.hotspot').nth(1), 2400);
      await h.cap('Below, neo introduces the neo account in children’s words.', 600);
      await h.show(p.locator('.neo-panel'), 2600);
    },
  },
  {
    id: '10-balance', page: 10, lang: 'en', title: 'How does the balance change?', ar: 'كيف يتغيّر الرصيد؟',
    summary: 'Page 10: deposits and withdrawals move money between wallet and account; the total stays 5 dinars.',
    async run(p, h) {
      await h.cap('A learning simulation: 2.000 KWD in the wallet, 3.000 KWD in the account.', 600);
      await h.show(p.locator('.ledger-boxes'), 2200);
      await h.cap('Deposit 1 dinar: the wallet goes down, the account goes up.', 600);
      await h.tap(p.getByRole('button', { name: 'Deposit 1.000 KWD' }), 2600);
      await h.cap('Withdraw 1 dinar: it moves back. The total never changes.', 600);
      await h.tap(p.getByRole('button', { name: 'Withdraw 1.000 KWD' }), 2600);
      await h.cap('Each step is listed in a short history, like a bank statement.', 600);
      await h.show(p.locator('.history'), 2600);
    },
  },
  {
    id: '11-card-atm', page: 11, lang: 'en', title: 'A card uses real money', ar: 'البطاقة تستخدم مالًا حقيقيًا',
    summary: 'Page 11: neo shows the neo debit cards; paying by card and using an ATM both reduce the balance.',
    async run(p, h) {
      await h.cap('neo presents the red and blue neo debit cards. The animation plays once.', 600);
      await h.show(p.locator('.neo-guide-card'), 4400);
      await h.cap('Example 1: paying 1.000 KWD by card, with a parent. No cash is seen...', 600);
      await h.tap(p.getByRole('button', { name: /^Pay 1.000 KWD by card/ }), 1200);
      await h.cap('...but the balance goes from 3.000 to 2.000 KWD.', 2600);
      await h.cap('Example 2 is separate: taking 5 dinars from an ATM.', 600);
      await h.tap(p.locator('details.example-box summary'), 1000);
      await h.tap(p.getByRole('button', { name: 'Withdraw 5.000 KWD from the ATM' }), 1400);
      await h.cap('The ATM does not make money. It gives cash from the balance.', 2800);
    },
  },
  {
    id: '12-stay-safe', page: 12, lang: 'en', title: 'Stop and ask for help', ar: 'أتوقّف وأطلب المساعدة',
    summary: 'Page 12: a practice message asks for a code. The safe answer is to stop, close it and tell a parent.',
    async run(p, h) {
      await h.cap('A clearly fake practice message promises a prize and asks for a code. Its link does nothing.', 600);
      await h.show(p.locator('.practice-message'), 2800);
      await h.cap('If the child chooses "Tap the link"...', 600);
      await h.tap(p.getByRole('button', { name: 'Tap the link' }), 2800);
      await h.cap('...the book calmly says it is only practice and why links can be tricks.', 2000);
      await h.tap(p.getByRole('button', { name: /Stop, close the message/ }), 2800);
      await h.cap('The safe choice: stop, close the message, tell a parent. A Diraya note links the lesson to the campaign.', 3000);
    },
  },
  {
    id: '13-help-care', page: 13, lang: 'en', title: 'Help and care for what you have', ar: 'أساعد وأحافظ على أشيائي',
    summary: 'Page 13: three equally kind ways to help. None of them is about money.',
    async run(p, h) {
      await h.cap('Three ways to help, all equally kind: fixing, sharing and helping the family.', 600);
      await h.tap(p.locator('.help-card').nth(0), 2400);
      await h.tap(p.locator('.help-card').nth(1), 2400);
      await h.tap(p.locator('.help-card').nth(2), 2600);
      await h.cap('The feedback praises the action, never the amount of money.', 2600);
    },
  },
  {
    id: '14-crossword', page: 14, lang: 'ar', title: 'Money Words crossword (game)', ar: 'كلمات المال المتقاطعة',
    summary: 'Page 14, shown in Arabic: a real crossword. Word bank or typing, hints without penalty, an optional quiz.',
    async run(p, h) {
      await h.cap('Shown here in Arabic: the grid reads right to left. English has its own grid.', 3000);
      await h.cap('The child picks a clue: "One thousand of these make one dinar".', 600);
      await h.tap(p.locator('.clue', { hasText: 'ألف منه يساوي' }), 1200);
      await h.cap('Then picks a word from the word bank. Too long? The book says how many letters fit.', 600);
      await h.tap(p.locator('.word-chip', { hasText: 'دينار' }), 2600);
      await h.tap(p.locator('.word-chip', { hasText: 'فلس' }), 2600);
      await h.cap('Correct words fill in, and the meaning is repeated.', 2000);
      await h.cap('Confident readers can type letters instead.', 600);
      await h.tap(p.getByRole('button', { name: 'كتابة الحروف' }), 900);
      await h.tap(p.locator('.clue', { hasText: 'عملة الكويت' }), 900);
      await p.keyboard.type('دين', { delay: 380 });
      await h.cap('Need help? "Reveal a letter" fills in one letter, with no penalty.', 600);
      await h.tap(p.getByRole('button', { name: 'اكشف حرفًا' }), 1200);
      await p.keyboard.type('ر', { delay: 300 });
      await h.pause(1600);
      await h.cap('After the crossword, an optional four-question challenge.', 600);
      await h.tap(p.locator('details.quiz summary'), 1200);
      await h.tap(p.locator('.quiz-list li').first().locator('.quiz-options button').nth(1), 2600);
    },
  },
  {
    id: '15-my-step', page: 15, lang: 'en', title: 'My small step starts today', ar: 'خطوتي الصغيرة تبدأ اليوم',
    summary: 'Page 15: choosing one habit to try with a parent, and a keepsake Money Explorer card.',
    async run(p, h) {
      await h.cap('The last page: the child chooses one real habit to try with a parent.', 600);
      await h.tap(p.locator('.habit').nth(1), 1800);
      await h.cap('Their choice appears on a keepsake "Money Explorer" card. No name or photo is asked.', 600);
      await h.show(p.locator('.completion-card'), 2800);
      await h.cap('The card can be saved or printed. Children can replay the map or the crossword any time.', 600);
      await h.show(p.locator('.replay'), 2400);
      await h.cap('For parents: the Diraya credit and information about the neo account.', 600);
      await h.show(p.locator('.closing-info'), 3000);
    },
  },
];

const browser = await chromium.launch();
const manifestPath = join(OUT, 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).filter((m) => existsSync(join(OUT, `${m.id}.webm`))) : [];
const failures = [];
for (const wk of WALKS) {
  if (ONLY && !wk.id.startsWith(ONLY)) continue;
  if (!ONLY && manifest.some((m) => m.id === wk.id)) { console.log(`skip ${wk.id} (already recorded)`); continue; }
  try {
  const tmp = join(OUT, `tmp-${wk.id}`);
  rmSync(tmp, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } }, reducedMotion: 'no-preference' });
  const t0 = Date.now();
  const page = await ctx.newPage();
  await page.goto(`${BASE}?lang=${wk.lang}#/page/${wk.page}`);
  await page.waitForSelector('#page-heading');
  await page.evaluate(OVERLAY);
  await page.evaluate((w) => window.__wt.card(`Page ${w.page} of 15 · Interactive walkthrough`, w.title, w.ar, w.summary), { page: wk.page, title: wk.title, ar: wk.ar, summary: wk.summary });
  const startAt = (Date.now() - t0) / 1000;
  await page.waitForTimeout(800);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2600);
  await page.evaluate((n) => { window.__wt.uncard(); window.__wt.step(`Page ${n} of 15`); }, wk.page);
  await page.waitForTimeout(800);
  const h = helpers(page);
  await wk.run(page, h);
  await h.cap('', 0);
  await page.waitForTimeout(1200);
  await ctx.close();
  const vid = readdirSync(tmp).find((f) => f.endsWith('.webm'));
  renameSync(join(tmp, vid), join(OUT, `${wk.id}.webm`));
  rmSync(tmp, { recursive: true, force: true });
  const entry = { id: wk.id, page: wk.page, lang: wk.lang, title: wk.title, ar: wk.ar, summary: wk.summary, trimStart: Math.max(0, startAt - 0.1) };
  const i = manifest.findIndex((m) => m.id === wk.id);
  if (i >= 0) manifest[i] = entry; else manifest.push(entry);
  manifest.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`recorded ${wk.id}`);
  } catch (e) {
    failures.push(`${wk.id}: ${String(e.message).split('\n')[0]}`);
    console.log(`FAILED ${wk.id}: ${String(e.message).split('\n')[0]}`);
    try { await browser.contexts().at(-1)?.close(); } catch { /* ignore */ }
  }
}
await browser.close();
if (failures.length) { console.log('\nFailures:\n' + failures.join('\n')); process.exitCode = 1; }

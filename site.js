// 首頁的互動：店門口、店裡、會動的 Milo 和 Lily、聲音。嘴型時間在 lines.js（tools/sound.mjs 產生）。
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 先看到標誌，第一個畫面的圖到了再打開 ----
const cover = $('.loading');
Promise.race([
  Promise.all([...$$('.street img, .lily-out img').map((i) => i.decode().catch(() => {})), wait(900)]),
  wait(5000),
]).then(() => cover.classList.add('done'));

// ---- 聲音：瀏覽器規定要等您點一下才能出聲；可以隨時關。進店後往下捲，音樂也不停 ----
let on = true, woken = false, inShop = false;
const voice = new Audio(), music = new Audio('sound/music.m4a');
music.loop = true; music.preload = 'none';
const level = () => { music.volume = speaking ? 0.3 : 0.9; };
const play = (a) => a.play().catch(() => {});
function tune() {
  level();
  if (on && inShop && !document.hidden) play(music); else music.pause();
  voice.muted = !on;
}
function wake() {
  if (woken) return;
  woken = true;
  voice.src = 'sound/hello.mp3'; voice.muted = true;
  voice.play().then(() => { if (!speaking) voice.pause(); }).catch(() => {});
}
function sound(name) { if (on && woken) play(new Audio(`sound/${name}.mp3`)); }
document.addEventListener('click', wake, { capture: true, once: true });
document.addEventListener('visibilitychange', () => { tune(); if (document.hidden) hush(); });
const switcher = $('.sound');
switcher.addEventListener('click', () => {
  on = !on;
  switcher.setAttribute('aria-pressed', on);
  $('span', switcher).textContent = on ? '聲音開' : '聲音關';
  tune();
});

// ---- 會動的 Milo 和 Lily（用 App 的圖：眨眼、揮手、跟著聲音動嘴巴）----
const KIND = {
  lily: { files: ['lily-body', 'lily-head-smile', 'lily-head-blink', 'lily-head-talk-half', 'lily-head-talk', 'lily-head-o', 'lily-head-ee', 'lily-wave', 'lily-wave-b', 'lily-wave-c'],
    show: (f) => f.startsWith('wave') ? ['lily-' + f] : ['lily-body', 'lily-head-' + f],
    wave: [['wave', 260], ['wave-b', 260], ['wave', 260], ['wave-c', 260]], rounds: 2, rest: 'smile', blink: 'blink' },
  milo: { files: ['milo-stand', 'milo-stand-blink', 'milo-wave-r0', 'milo-wave-r1', 'milo-wave-r2', 'milo-wave-r3', 'milo-wave-r4'],
    show: (f) => ['milo-' + f],
    wave: [['wave-r2', 70], ['wave-r1', 70], ['wave-r0', 90], ['wave-r1', 70], ['wave-r2', 70], ['wave-r3', 70], ['wave-r4', 90], ['wave-r3', 70]], rounds: 3, rest: 'stand', blink: 'stand-blink' },
  sit: { files: ['milo-sit-read', 'milo-sit-read-blink', 'milo-sit-look', 'milo-sit-look-blink', 'milo-sit-talk-half', 'milo-sit-talk', 'milo-sit-o'],
    show: (f) => ['milo-sit-' + ({ smile: 'look', ee: 'talk' }[f] || f)], rest: 'read', blink: 'read-blink' },
};
class Char {
  constructor(el) {
    this.el = el; this.kind = KIND[el.dataset.char]; this.busy = false; this.look = this.kind.rest;
    const box = document.createElement('span');
    box.className = 'frames';
    this.img = {};
    for (const f of this.kind.files) {
      const i = this.img[f] = new Image();
      i.alt = ''; i.src = `img/app/${f}.webp`;
      if (f.includes('-head-')) i.className = 'head';
      box.append(i);
    }
    this.ready = Promise.all(Object.values(this.img).map((i) => i.decode().catch(() => {}))).then(() => {
      this.set(this.look);
      const still = $(':scope > img', el);
      if (still) { if (still.alt) el.title = ''; still.style.visibility = 'hidden'; }
      el.append(box);
      if (!calm) this.blink();
    });
  }
  set(f) {
    if (f === this.now) return;
    this.now = f;
    const s = this.kind.show(f);
    for (const k in this.img) this.img[k].classList.toggle('on', s.includes(k));
  }
  async blink() {
    for (;;) {
      await wait(2500 + Math.random() * 3000);
      if (this.busy) continue;
      const shut = this.now === 'look' ? 'look-blink' : this.kind.blink, was = this.now;
      this.set(shut); await wait(130);
      if (!this.busy) this.set(was);
    }
  }
  async wave() {
    if (this.busy || calm) return;
    this.busy = true;
    const me = this.turn = {};
    for (let n = 0; n < this.kind.rounds; n++) for (const [f, ms] of this.kind.wave) {
      if (this.turn !== me) return;
      this.set(f); await wait(ms);
    }
    if (this.turn === me) { this.busy = false; this.set(this.kind.rest); }
  }
}
const chars = new Map();
const char = (el) => { if (!chars.has(el)) chars.set(el, new Char(el)); return chars.get(el); };

// ---- 說話：嘴巴看錄音播到哪裡；關掉聲音時照同樣的時間動，並看得到字 ----
const WORDS = {
  hello: 'Hello!', welcome: '我是 Lily，歡迎來到我的書店！', meet: '這是 Milo，他會陪你一起讀書！',
  shelf: '這裡有我們店裡所有的書，現在點點看！', counter: '讀完書的時候，我會問你問題，答對一題，就可以蓋星星章！',
  milo: "Hi! I'm Milo! Let's find your first book!",
};
Object.assign(WORDS, INTROS);
// 店裡的話在上面；往下捲以後，和手機上比較長的書籍簡介，像字幕一樣放在畫面下緣
const bubbles = $$('.say');
const quiet = () => bubbles.forEach((b) => { b.hidden = true; });
let speaking = null;
function hush() { if (speaking) { const s = speaking; speaking = null; voice.pause(); s.end(); level(); } }
async function say(who, ids) {
  hush();
  const me = speaking = { end: () => { who.busy = false; who.set(who.kind === KIND.sit ? 'look' : who.kind.rest); quiet(); } };
  await who.ready;
  if (speaking !== me) return;
  who.turn = null; who.busy = true;
  level();
  for (const id of ids) {
    quiet();
    const bubble = bubbles[who.el.closest('.scene') && !(INTROS[id] && innerWidth < 900) ? 0 : 1];
    bubble.textContent = WORDS[id]; bubble.hidden = false;
    const cues = LINES[id], last = cues[cues.length - 1][1] + 250;
    voice.src = `sound/${id}.mp3`; voice.muted = !on;
    let real = true;
    const t0 = performance.now();
    voice.play().catch(() => { real = false; });
    await new Promise((done) => {
      const step = () => {
        if (speaking !== me) return done();
        // 兩秒還沒播出來（被瀏覽器擋住或還在下載）就照時鐘走
        const late = performance.now() - t0;
        if (real && voice.currentTime === 0 && late > 2000) { real = false; voice.pause(); me.from = performance.now(); }
        const ms = real ? voice.currentTime * 1000 : performance.now() - (me.from || t0);
        const cue = cues.find((c) => ms + 40 >= c[0] && ms + 40 < c[1]);
        who.set(cue ? cue[2] : 'smile');
        if (ms >= last || (real && voice.ended)) return done();
        requestAnimationFrame(step);
      };
      step();
    });
    me.from = 0;
    if (speaking !== me) return;
    who.set('smile');
    await wait(250);
    if (speaking !== me) return;
  }
  speaking = null;
  me.end(); level();
}

// ---- 店門口 → 店裡 ----
const top_ = $('#top'), scene = $('#scene'), street = $('.street'), shop = $('.shop');
const lilyOut = char($('.lily-out')), miloOut = char($('.milo-out'));
const inner = () => [char($('.lily-in')), char($('.milo-in'))];
let moving = false;
// 門口輪流揮手打招呼
(async () => {
  if (calm) return;
  await Promise.all([lilyOut.ready, miloOut.ready]);
  await wait(1200);
  for (let n = 0; ; n++) {
    if (!inShop && !moving && !document.hidden && scrollY < innerHeight) await (n % 2 ? miloOut : lilyOut).wave();
    await wait(2200);
  }
})();
// 先把店裡的圖抓好，點門時就不用等
setTimeout(inner, 2500);

function card(name, focus) {
  for (const c of $$('.card')) c.hidden = c.dataset.card !== name;
  const c = $(`.card[data-card="${name}"]`);
  if (!c || !focus) return;
  c.focus({ preventScroll: true });
  if (c.getBoundingClientRect().top > innerHeight - 160) c.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
}
async function enter() {
  if (moving || inShop) return;
  moving = true;
  hush();
  sound('door-bell');
  const [lily, milo] = inner();
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  card('room');
  await Promise.race([Promise.all([lily.ready, milo.ready, $('.room .pic').decode().catch(() => {})]), wait(4000)]);
  const center = () => { shop.scrollLeft = innerWidth < 900 ? shop.scrollWidth * 0.145 : (shop.scrollWidth - shop.clientWidth) / 2; };
  if (!calm) {
    top_.classList.add('opening');
    await $('.door').animate([{ transform: 'none' }, { transform: 'rotateY(104deg)' }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).finished;
    shop.style.visibility = 'visible';
    center();
    // 店裡從打開的門裡面開始放大，門和店一起變大，直到整個畫面都是店裡
    const s = scene.getBoundingClientRect(), g = $('.door').parentNode.getBoundingClientRect(), u = g.width / 3168;
    const door = { x: g.left - s.left + 1599 * u, y: g.top - s.top + 1000 * u, w: 170 * u, h: 301 * u };
    const k = door.h / s.height, side = (s.width - door.w / k) / 2;
    const from = `translate(${door.x - s.width / 2}px,${door.y - s.height / 2}px) scale(${k})`;
    const walk = { duration: 1300, easing: 'cubic-bezier(.55,0,.5,1)' };
    street.animate([{ transform: 'none' }, { transform: `scale(${0.8 / k})` }], walk);
    await shop.animate([{ opacity: 0, transform: from, clipPath: `inset(0 ${side}px round ${door.w / k / 2}px ${door.w / k / 2}px 0 0)` }, { opacity: 1, offset: 0.2 }, { opacity: 1, transform: 'none', clipPath: 'inset(0 0px round 0 0 0 0)' }], walk).finished;
  }
  top_.dataset.at = 'shop';
  top_.classList.remove('opening');
  shop.style.visibility = '';
  $('.door').getAnimations().forEach((a) => a.cancel());
  center();
  inShop = true; moving = false;
  tune();
  say(lily, ['hello', 'welcome', 'meet']);
}
function leave() {
  hush();
  inShop = false;
  top_.dataset.at = 'door';
  card('door');
  tune();
  sound('tap');
  $('.go').focus({ preventScroll: true });
}
function open(name) {
  const [lily, milo] = inner();
  sound(name === 'shelf' ? 'page-turn' : 'tap');
  card(name, true);
  if (name === 'milo') say(milo, ['milo']);
  else if (name === 'parents') hush();
  else say(lily, [name]);
}
for (const b of $$('[data-enter]')) b.addEventListener('click', enter);
for (const b of $$('[data-open]')) b.addEventListener('click', () => open(b.dataset.open));
$('[data-leave]').addEventListener('click', leave);
for (const c of $$('.card[tabindex]')) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'shut'; b.setAttribute('aria-label', '關閉');
  b.innerHTML = '<img src="img/app/close.webp" width="120" height="120" alt="">';
  b.addEventListener('click', () => { sound('tap'); card('room'); });
  c.prepend(b);
}
for (const a of $$('.more')) a.addEventListener('click', hush);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && inShop) card('room'); });
$('.milo-out').addEventListener('click', () => { sound('tap'); miloOut.wave(); });
$('.lily-out').addEventListener('click', () => say(lilyOut, ['hello']));
$('.lily-in').addEventListener('click', () => say(inner()[0], ['hello', 'welcome']));

// ---- 認識 Milo 和 Lily、書封、蓋章 ----
new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); char(e.target); } }), { rootMargin: '300px' }).observe($('.who-milo'));
new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); char(e.target).ready.then(() => char(e.target).wave()); } }), { rootMargin: '0px' }).observe($('.who-lily'));
for (const b of $$('[data-say]')) b.addEventListener('click', () => say(char(b), b.dataset.say.split(',')));

// 點書：店裡的由坐在下面的 Milo 說，書單區的由標題旁的 Milo 說
for (const b of $$('.cover')) {
  b.addEventListener('click', () => say(char(b.closest('.mini') ? $('.milo-in') : $('.books-milo')), [b.dataset.book, b.dataset.book + '-zh']));
}
for (const b of $$('.stamps button')) b.addEventListener('click', () => {
  const put = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', put);
  sound(put ? 'stamp' : 'tap');
});

// 五個步驟、給家長四件事：畫面夠大時固定住，往下捲或點一項就換畫面。手機維持左右滑。
for (const box of document.querySelectorAll('.tour')) {
  const list = box.querySelector('.steps');
  const items = [...list.children];
  let pinned = null;
  const fit = () => {
    const w = innerWidth, h = innerHeight;
    const pin = (w >= 900 && h >= 640) || (w >= 700 && h >= 1000);
    if (pin !== pinned) {
      pinned = pin;
      box.classList.toggle('pin', pin);
      if (pin) list.removeAttribute('tabindex'); else list.tabIndex = 0;
    }
    if (!pin) return;
    const r = box.getBoundingClientRect();
    const at = Math.min(items.length - 1, Math.max(0, Math.floor((-r.top / (r.height - h)) * items.length)));
    items.forEach((li, i) => li.classList.toggle('on', i === at));
  };
  items.forEach((li, i) => li.addEventListener('click', () => {
    if (!pinned) return;
    const r = box.getBoundingClientRect();
    sound('page-turn');
    scrollTo({ top: scrollY + r.top + ((r.height - innerHeight) * (i + 0.5)) / items.length });
  }));
  addEventListener('scroll', fit, { passive: true });
  addEventListener('resize', fit);
  fit();
}

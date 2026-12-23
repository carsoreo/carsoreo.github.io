import { water } from './water.js';
import { supportCase } from './case.js';

const root = document.documentElement;
const $ = id => document.getElementById(id);
const moving = () => root.dataset.motion === 'on';
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: the choice lasts for this visit */ } };
const icon = (btn, name) => btn.querySelector('use').setAttribute('href', '#i-' + name);

$('year').textContent = new Date().getFullYear();

/* ---------- The pool ---------- */
let pool = null;
const h1 = document.querySelector('.hero h1');
// The name is drawn into the water, so its typeface has to be ready first.
document.fonts.load('700 100px "Bricolage Grotesque"').catch(() => {}).then(() => {
  pool = water(document.querySelector('.hero'), { word: h1, calm: document.querySelector('.pitch') });
  if (!pool) return;
  pool.play(moving());
  const r = h1.getBoundingClientRect();
  setTimeout(() => pool.drop(r.left + r.width * .3, r.top + r.height * .5, 1), 500);
  setTimeout(() => pool.drop(r.left + r.width * .82, r.top + r.height * .6, .7), 1100);
});
{
  // A pointer drags a light wake; a press is a proper splash.
  let px = 0, py = 0;
  const hero = document.querySelector('.hero');
  hero.addEventListener('pointermove', e => {
    if (Math.hypot(e.clientX - px, e.clientY - py) < 110) return;
    [px, py] = [e.clientX, e.clientY];
    pool?.drop(px, py, .28);
  }, { passive: true });
  hero.addEventListener('pointerdown', e => { if (!e.target.closest('a, button, .term')) pool?.drop(e.clientX, e.clientY, 1); });
}

/* ---------- Nav, theme and motion ---------- */
const nav = $('nav'), menu = $('menu');
const onScroll = () => {
  nav.classList.toggle('moved', scrollY > 16); // still on the pool, but its content now passes underneath
  nav.classList.toggle('solid', document.querySelector('.hero').getBoundingClientRect().bottom < 72);
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
onScroll();

function openMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  icon(menu, open ? 'close' : 'menu');
  document.body.style.overflow = open ? 'hidden' : '';
  for (const el of [$('main'), $('grid-view')]) el.inert = open; // focus stays in the menu while it covers the page
}
menu.onclick = () => {
  openMenu(!nav.classList.contains('open'));
  if (nav.classList.contains('open')) links[0].focus(); // the links come before the button in the page
};
matchMedia('(min-width: 1021px)').addEventListener('change', () => openMenu(false));

const system = matchMedia('(prefers-color-scheme: dark)');
const dark = () => (root.dataset.theme ?? (system.matches ? 'dark' : 'light')) === 'dark';
function setTheme(next) {
  const change = () => { root.dataset.theme = next; pool?.repaint(); };
  save('theme', next);
  if (!moving() || !document.startViewTransition) return change();
  const r = $('theme').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const t = document.startViewTransition(change);
  t.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), innerHeight)}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => {}); // a skipped transition still changes the theme
}
$('theme').onclick = () => setTheme(dark() ? 'light' : 'dark');
system.addEventListener('change', () => pool?.repaint());

function setMotion(on, keep = true) {
  root.dataset.motion = on ? 'on' : 'off';
  if (keep) save('motion', on ? 'on' : 'off');
  $('motion').setAttribute('aria-label', on ? 'Pause motion' : 'Play motion');
  icon($('motion'), on ? 'pause' : 'play');
  pool?.play(on);
}
$('motion').onclick = () => setMotion(!moving());
setMotion(moving(), false);

const links = [...document.querySelectorAll('#nav-links a[href^="#"]')];
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) for (const a of links) {
    const on = a.hash === '#' + e.target.id;
    a.classList.toggle('active', on);
    on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}), { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main > section[id], .hero').forEach(s => spy.observe(s));
// Contact is short, so on a tall screen the page ends before it reaches the middle.
addEventListener('scroll', () => {
  if (innerHeight + scrollY < root.scrollHeight - 2) return;
  for (const a of links) { const on = a.hash === '#contact'; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
}, { passive: true });

/* ---------- Links on this page glide instead of jumping ---------- */
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
let glide = 0;
function go(hash) {
  const target = document.querySelector(hash);
  if (!target) return;
  openMenu(false);
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
  const start = scrollY, end = Math.max(0, Math.min(target.getBoundingClientRect().top + scrollY - margin, root.scrollHeight - innerHeight));
  const dur = moving() ? Math.min(1300, 500 + Math.abs(end - start) * .25) : 0, t0 = performance.now();
  cancelAnimationFrame(glide);
  const step = now => {
    const p = dur ? Math.min(1, (now - t0) / dur) : 1;
    scrollTo(0, start + (end - start) * ease(p));
    if (p < 1) glide = requestAnimationFrame(step);
  };
  step(performance.now());
  history.replaceState(null, '', target.id === 'top' ? location.pathname + location.search : hash);
  // Keyboard and screen reader users continue from where the link took them.
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  go(a.hash);
});
for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, () => cancelAnimationFrame(glide), { passive: true });

/* ---------- Career chart ---------- */
{
  const chart = $('chart'), now = new Date(), today = now.getFullYear() + (now.getMonth() + 1) / 12, end = Math.ceil(today), first = 2020;
  chart.style.setProperty('--end', end);
  chart.querySelector('[data-now]').style.setProperty('--to', today);
  const years = chart.querySelector('.years');
  for (let y = end - 1; y >= first; y--) {
    const li = Object.assign(document.createElement('li'), { textContent: y });
    li.style.setProperty('--y', y);
    years.append(li);
  }
  // The role being read lights up its bar and the years it covers.
  const bars = [...chart.querySelectorAll('.bar.work')];
  const mark = id => {
    for (const bar of bars) {
      const on = bar.hash === '#' + id;
      bar.classList.toggle('on', on);
      if (!on) continue;
      const from = parseFloat(bar.style.getPropertyValue('--from')), to = parseFloat(bar.style.getPropertyValue('--to'));
      for (const li of years.children) { const y = +li.textContent; li.classList.toggle('on', y < to && y + 1 > from); }
    }
  };
  const reading = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && mark(e.target.id)), { rootMargin: '-35% 0px -60% 0px' });
  document.querySelectorAll('.job').forEach(j => reading.observe(j));
  mark('tanium');
}

/* ---------- CSAT: a hundred squares, 97 filled ---------- */
{
  const box = $('hundred');
  for (let i = 0; i < 100; i++) {
    const sq = document.createElement('i');
    sq.style.setProperty('--i', i);
    if (i >= 97) sq.className = 'rest';
    box.append(sq);
  }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { box.classList.add('in'); io.disconnect(); } }, { threshold: .6 }).observe(box);
}

/* ---------- K-means demo ---------- */
{
  const canvas = $('kmeans'), ctx = canvas.getContext('2d'), status = $('k-status');
  const INKS = ['#96D1AA', '#FFEFAE', '#5FB4CC', '#F0A58F', '#E8F0EC'];
  const MIN = 2, MAX = INKS.length;
  let k = 3, W = 0, H = 0, points = [], centers = [], drawn = [], round = 0, timer = 0, frame = 0, seen = false;

  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const near = (x, y, cs) => { let b = 0, d = Infinity; cs.forEach((c, i) => { const q = (c.x - x) ** 2 + ((c.y - y) * H / W) ** 2; if (q < d) { d = q; b = i; } }); return b; };
  // Points live in 0..1, so a resize only redraws them.
  function scatter() {
    const blobs = [];
    while (blobs.length < 4) { // keep the blobs apart, so there is something to find
      const b = { x: .16 + Math.random() * .68, y: .2 + Math.random() * .6 };
      if (blobs.every(o => Math.hypot(o.x - b.x, o.y - b.y) > .27)) blobs.push(b);
    }
    points = Array.from({ length: 240 }, (_, i) => {
      const b = blobs[i % 4];
      return { x: Math.min(.97, Math.max(.03, b.x + gauss() * .062)), y: Math.min(.95, Math.max(.05, b.y + gauss() * .085)), g: 0 };
    });
  }
  function seed() { // spread the starting centers out: each is the farthest of a few random points
    centers = [];
    while (centers.length < k) {
      const tries = Array.from({ length: 5 }, () => points[Math.floor(Math.random() * points.length)]);
      const far = p => Math.min(1e9, ...centers.map(c => Math.hypot(c.x - p.x, c.y - p.y)));
      const p = tries.sort((a, b) => far(b) - far(a))[0];
      centers.push({ x: p.x, y: p.y });
    }
    drawn = centers.map(c => ({ ...c }));
    round = 0;
  }
  const assign = () => points.forEach(p => { p.g = near(p.x, p.y, centers); });
  function step() { // one round: every center moves to the middle of its points; returns how far they went
    let moved = 0;
    centers = centers.map((c, i) => {
      const mine = points.filter(p => p.g === i);
      if (!mine.length) return c;
      const n = { x: mine.reduce((s, p) => s + p.x, 0) / mine.length, y: mine.reduce((s, p) => s + p.y, 0) / mine.length };
      moved = Math.max(moved, Math.hypot(n.x - c.x, n.y - c.y));
      return n;
    });
    assign();
    round++;
    return moved;
  }
  function draw() {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = .17; // each group's territory: the whole plot, cut down by the halfway line to every other center
    drawn.forEach((a, i) => {
      let shape = [[0, 0], [W, 0], [W, H], [0, H]];
      drawn.forEach((b, j) => {
        if (i === j) return;
        const nx = (b.x - a.x) * W, ny = (b.y - a.y) * H, mid = nx * (a.x + b.x) * W / 2 + ny * (a.y + b.y) * H / 2;
        const side = ([x, y]) => mid - nx * x - ny * y; // positive on a's side
        shape = shape.flatMap((p, n) => {
          const q = shape[(n + 1) % shape.length], sp = side(p), sq = side(q), f = sp / (sp - sq);
          const cut = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
          return [...(sp >= 0 ? [p] : []), ...(sp >= 0 !== sq >= 0 ? [cut] : [])];
        });
      });
      ctx.fillStyle = INKS[i]; ctx.beginPath();
      shape.forEach(p => ctx.lineTo(...p));
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    for (const p of points) { ctx.fillStyle = INKS[p.g]; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 3, 0, 7); ctx.fill(); }
    drawn.forEach((c, i) => {
      const x = c.x * W, y = c.y * H;
      ctx.fillStyle = '#0D2B33'; ctx.fillRect(x - 11, y - 11, 22, 22);
      ctx.fillStyle = INKS[i]; ctx.fillRect(x - 8, y - 8, 16, 16);
    });
  }
  function slide() { // the markers ease toward the real centers
    let left = 0;
    drawn.forEach((d, i) => { const c = centers[i]; d.x += (c.x - d.x) * .16; d.y += (c.y - d.y) * .16; left = Math.max(left, Math.abs(c.x - d.x) + Math.abs(c.y - d.y)); });
    draw();
    frame = left > .0005 ? requestAnimationFrame(slide) : 0;
  }
  const say = () => { status.textContent = `Settled in ${round} round${round === 1 ? '' : 's'}`; };
  function run() {
    clearTimeout(timer); cancelAnimationFrame(frame);
    assign();
    if (!moving()) { while (step() > .0005 && round < 60); drawn = centers.map(c => ({ ...c })); draw(); return say(); }
    status.textContent = 'Sorting';
    draw();
    const next = () => {
      const moved = step();
      cancelAnimationFrame(frame); slide();
      moved > .0005 && round < 60 ? timer = setTimeout(next, 420) : say();
    };
    timer = setTimeout(next, 500);
  }
  function setK(n) {
    k = Math.min(MAX, Math.max(MIN, n));
    $('k-count').textContent = `${k} groups`;
    $('k-less').disabled = k === MIN; $('k-more').disabled = k === MAX;
    seed(); run();
  }
  $('k-less').onclick = () => setK(k - 1);
  $('k-more').onclick = () => setK(k + 1);
  $('k-new').onclick = () => { scatter(); seed(); run(); };
  function add(x, y) {
    for (let i = 0; i < 14; i++) points.push({ x: x + gauss() * .018, y: y + gauss() * .024, g: 0 });
    if (points.length > 700) points.splice(0, points.length - 700);
    round = 0; run();
  }
  $('k-add').onclick = () => add(.1 + Math.random() * .8, .12 + Math.random() * .76);
  canvas.addEventListener('click', e => {
    const r = canvas.getBoundingClientRect();
    add((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (centers.length) draw();
  }).observe(canvas);
  scatter(); seed(); assign(); draw();
  // It waits until it can be seen, so a visitor catches the groups forming.
  new IntersectionObserver(([e], io) => { if (e.isIntersecting && !seen) { seen = true; io.disconnect(); run(); } }, { threshold: .5 }).observe(canvas);
}

/* ---------- Poster and team photo ---------- */
document.querySelectorAll('.reveal-toggle').forEach(btn => btn.addEventListener('click', () => {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', open);
  $(btn.getAttribute('aria-controls')).classList.toggle('open', open);
  btn.textContent = open ? 'Hide the poster and team photo' : 'Show the poster and team photo';
}));

/* ---------- Layout grid ---------- */
{
  const view = $('grid-view'), btn = $('inspect');
  const show = on => {
    view.hidden = !on;
    btn.textContent = on ? 'Hide the layout grid' : 'Show the layout grid';
    btn.setAttribute('aria-pressed', on);
    for (const el of document.querySelectorAll('main h2, main h3, .lede, .role, .big')) {
      if (!on) { el.removeAttribute('data-spec'); continue; }
      const s = getComputedStyle(el), px = v => Math.round(parseFloat(v));
      el.dataset.spec = `${s.fontFamily.split(',')[0].replaceAll('"', '').split(' ')[0]} ${s.fontWeight}, ${px(s.fontSize)}/${px(s.lineHeight)}`;
    }
  };
  btn.setAttribute('aria-pressed', 'false');
  btn.onclick = () => show(view.hidden);
  $('grid-close').onclick = () => { show(false); btn.focus({ preventScroll: true }); };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!view.hidden) show(false);
    if (nav.classList.contains('open')) { openMenu(false); menu.focus(); }
  });
}

/* ---------- Leaving for the photography site ---------- */
addEventListener('pageswap', e => {
  if (!e.viewTransition) return;
  const plate = document.querySelector('.plate.sky'), r = plate.getBoundingClientRect();
  const onScreen = r.bottom > 72 && r.top < innerHeight;
  if (moving() && onScreen && new URL(e.activation.entry.url).pathname.startsWith('/photography/')) { plate.style.viewTransitionName = 'sky'; plate.firstElementChild.style.viewTransitionName = 'eagle'; }
  else e.viewTransition.skipTransition();
});
addEventListener('pagereveal', e => { e.viewTransition?.ready.catch(() => {}); e.viewTransition?.skipTransition(); }); // coming back is a plain page load
addEventListener('pageshow', () => { // back again, from the cache
  const plate = document.querySelector('.plate.sky');
  plate.style.viewTransitionName = plate.firstElementChild.style.viewTransitionName = '';
});

/* ---------- Copy the address ---------- */
$('copy').onclick = async e => {
  const btn = e.currentTarget, label = btn.querySelector('span');
  try { await navigator.clipboard.writeText(btn.dataset.copy); } catch { location.href = 'mailto:' + btn.dataset.copy; return; }
  label.textContent = 'Copied'; icon(btn, 'done');
  $('said').textContent = 'Email address copied'; // for screen readers
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => { label.textContent = 'Copy address'; icon(btn, 'copy'); $('said').textContent = ''; }, 2000);
};

/* ---------- GitHub: when each listed repository was last updated ---------- */
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const ago = d => {
  const days = Math.floor((Date.now() - Date.parse(d)) / 864e5); // NaN for anything that isn't a date
  if (!(days >= 0)) return '';
  if (days < 1) return 'today';
  if (days < 2) return 'yesterday';
  for (const [n, u] of [[365, 'year'], [30, 'month'], [1, 'day']]) if (days >= n) { const v = Math.floor(days / n); return `${v} ${u}${v > 1 ? 's' : ''} ago`; }
};
(async () => {
  // shortcut: the unauthenticated API allows 60 requests an hour per visitor; past that the list shows no dates.
  try {
    const res = await fetch('https://api.github.com/users/carsoreo/repos?per_page=100');
    if (!res.ok) return;
    for (const r of await res.json()) {
      const li = r?.name && document.querySelector(`[data-repo="${CSS.escape(r.name)}"]`);
      const when = li && ago(r.pushed_at);
      if (when) li.querySelector('.info').textContent += `, updated ${when}`;
    }
  } catch { /* offline: the list stands without dates */ }
})();

/* ---------- Terminal ---------- */
// Commands read their answers from this page's own markup, so the two can't drift apart.
const out = $('term-out'), cmdIn = $('term-cmd'), term = $('term');
const rows = (sel, fn) => [...document.querySelectorAll(sel)].map(fn);
const txt = (node, sel) => node.querySelector(sel).textContent.trim();
const oops = s => el('span', { className: 'err', textContent: s });
const SITES = { github: 'https://github.com/carsoreo', linkedin: 'https://www.linkedin.com/in/carson-orejola', photos: 'https://carsoreo.github.io/photography/', resume: 'Carson-Orejola-Resume.pdf' };
const places = () => [...links.map(a => a.hash.slice(1)), ...Object.keys(SITES)];
let ticket = null; // the support case being worked on, if any
const COMMANDS = {
  help: () => ['whoami, experience, certs, projects, github, contact', 'case is a small support case to solve', 'open <place>: ' + places().join(', '), 'theme, motion and grid change this page', 'clear empties the screen. Tab completes, Up recalls.'],
  whoami: () => [txt(document, 'h1'), txt(document, '.role'), `${txt(document, '.degree')}, ${txt(document, '#education .meta').split(',')[0]}`],
  experience: () => rows('.job', j => `${txt(j, '.meta').split(',')[0].padEnd(8)}${txt(j, 'h3')}`),
  certs: () => rows('.cert', c => `${txt(c, '.year').slice(-4)}  ${txt(c, 'h3')}`),
  projects: () => [...rows('.project', p => `${txt(p, 'h3')}: ${p.dataset.stack}`), 'More with: open projects'],
  github: () => rows('#gh-repos li', li => `${txt(li, 'a')}: ${txt(li, '.info')}`),
  case: () => { ticket = supportCase(); return ticket.open; },
  contact: () => rows('.address a, #contact .actions a', a => el('a', { textContent: a.textContent.trim(), href: a.href })),
  open: place => {
    if (links.some(a => a.hash === '#' + place)) { go('#' + place); return `Scrolling to ${place}.`; }
    if (!Object.hasOwn(SITES, place)) return oops(`${place ? `open: no place called "${place}"` : 'open needs a place'}. Try one of: ${places().join(', ')}.`);
    window.open(SITES[place], '_blank', 'noopener');
    return `Opened ${place} in a new tab.`;
  },
  theme: () => { const next = dark() ? 'light' : 'dark'; setTheme(next); return `Switched to ${next}.`; },
  motion: () => { setMotion(!moving()); return moving() ? 'Motion on.' : 'Motion paused.'; },
  grid: () => { $('inspect').click(); return $('grid-view').hidden ? 'Grid hidden.' : 'Grid shown. Type grid again to hide it.'; },
  sudo: what => what === 'hire carson'
    ? ['Permission granted.', el('a', { textContent: 'carsoreo@gmail.com', href: 'mailto:carsoreo@gmail.com' })]
    : oops('You are not in the sudoers file. One command is allowed anyway: sudo hire carson'),
  clear: () => (out.replaceChildren(), []),
};
// Types lines out character by character. The lines are already in the page; only their text nodes are emptied
// and refilled, so links keep working. aria-busy holds a screen reader back until the whole answer is there.
// It runs with motion off too, like the fades: the text appears in place and nothing travels.
let finishTyping = () => {};
function type(lines, delay = 0, follow = true) { // follow: keep the newest line in view
  const parts = [];
  for (const p of lines) {
    p.hidden = true;
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { parts.push({ p, node: walk.currentNode, text: walk.currentNode.data }); walk.currentNode.data = ''; }
  }
  const total = parts.reduce((n, part) => n + part.text.length, 0), dur = Math.min(700, Math.max(250, total * 12));
  let i = 0, shown = 0, t0, frame;
  const done = () => {
    cancelAnimationFrame(frame);
    for (const part of parts) part.node.data = part.text;
    for (const p of lines) p.hidden = false;
    out.removeAttribute('aria-busy');
    if (follow) out.scrollTop = out.scrollHeight;
    finishTyping = () => {};
  };
  const tick = now => {
    t0 ??= now + delay;
    let budget = Math.ceil(Math.min(1, Math.max(0, now - t0) / dur) * total) - shown;
    shown += budget;
    while (budget > 0 && i < parts.length) {
      const part = parts[i], had = part.node.data.length;
      part.p.hidden = false;
      part.node.data = part.text.slice(0, had + budget);
      budget -= part.node.data.length - had;
      if (part.node.data.length === part.text.length) i++;
    }
    if (follow) out.scrollTop = out.scrollHeight;
    shown < total ? frame = requestAnimationFrame(tick) : done();
  };
  out.setAttribute('aria-busy', 'true');
  finishTyping = done;
  frame = requestAnimationFrame(tick);
}
// It opens with an answer already on screen, typed out once the terminal has surfaced.
out.append(...answer('projects', COMMANDS.projects()));
type([...out.children], 700, false);

// Typed text is only ever appended as a text node, never parsed as HTML.
function answer(line, result) {
  // A line starting with "!" is a problem the visitor should notice.
  const row = r => typeof r === 'string' && r[0] === '!' ? el('p', {}, oops(r.slice(1))) : el('p', {}, r);
  return [el('p', { className: 'cmd', textContent: line }), ...[result].flat().map(row)];
}
// `typed` is false for a shortcut button: nobody typed that command, so its echo types out too.
function run(line, typed = true) {
  const [name, ...args] = line.trim().split(/\s+/);
  if (!name) return;
  finishTyping();
  const r = term.getBoundingClientRect();
  pool?.drop(r.left, r.top + r.height / 2, .9); // every command lands in the pool
  const word = name.toLowerCase(), fn = Object.hasOwn(COMMANDS, word) && COMMANDS[word];
  let result;
  if (ticket?.has(word)) result = ticket.use(word); // the case's own tools, while it is open
  else if (ticket && word === 'quit') { ticket = null; result = 'Case closed unsolved. Type case to try again.'; }
  else result = fn ? fn(args.join(' ').toLowerCase()) : oops(`command not found: ${name}. ${ticket ? `Tools: ${ticket.tools.join(', ')}.` : 'Type help to see what works.'}`);
  if (ticket?.done) ticket = null;
  const pressed = document.activeElement;
  term.classList.toggle('on-case', !!ticket);
  // The buttons may just have been swapped: keep the keyboard on the first one of the new row.
  if (pressed?.dataset?.cmd && !pressed.offsetParent) term.querySelector(ticket ? '.tools-keys button' : '.term-keys button').focus({ preventScroll: true });
  if (fn === COMMANDS.clear) return;
  const lines = answer(line.trim(), result);
  out.append(...lines);
  while (out.children.length > 200) out.firstChild.remove(); // a long session keeps its last 200 lines
  out.scrollTop = out.scrollHeight;
  type(typed ? lines.slice(1) : lines);
  // A solved case ends with its write-up in view from the first line.
  const solved = lines.find(p => p.textContent.startsWith('Solved in'));
  if (solved) { finishTyping(); out.scrollTop += solved.getBoundingClientRect().top - out.getBoundingClientRect().top - 14; }
}
const past = []; let at = 0;
$('term-form').addEventListener('submit', e => {
  e.preventDefault();
  if (cmdIn.value.trim()) at = past.push(cmdIn.value);
  run(cmdIn.value);
  cmdIn.value = '';
});
cmdIn.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
    cmdIn.value = past[at] ?? '';
  }
  // Tab only completes a unique match; otherwise it moves focus as usual, so the input is never a keyboard trap.
  const hits = e.key === 'Tab' && !e.shiftKey && cmdIn.value ? [...Object.keys(COMMANDS), ...(ticket?.tools ?? [])].filter(c => c.startsWith(cmdIn.value.toLowerCase()) && c !== cmdIn.value) : [];
  if (hits.length === 1) { e.preventDefault(); cmdIn.value = hits[0]; }
});
term.addEventListener('click', e => {
  const key = e.target.closest('[data-cmd]');
  if (key) run(key.dataset.cmd, false);
  // A click anywhere else lands in the prompt, unless the visitor is selecting text or following a link.
  else if (!e.target.closest('a') && !String(getSelection())) cmdIn.focus({ preventScroll: true });
});

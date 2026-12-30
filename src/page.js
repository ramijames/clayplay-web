// The page around the paper: the menu, the film, and the clay edges between the parts.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], { sin, exp, min, max, abs, PI } = Math;
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- what comes into sight
const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add('here'); seen.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
for (const e of $$('.in')) seen.observe(e);
const away = () => root.classList.toggle('away', scrollY > 60);
away();

// ---- the film plays only while somebody can see it. A click stops it, and starts it again. A phone that
// saves power does not let it start, and then it gets buttons.
const movie = $('#movie'); let stopped = still;
if (movie) {
movie.muted = true; if (still) { movie.controls = true; } else movie.onclick = () => { stopped = !movie.paused; if (stopped) movie.pause(); else movie.play().catch(() => {}); };
new IntersectionObserver(([e]) => { if (!e.isIntersecting) movie.pause(); else if (!stopped) movie.play().catch((x) => { if (x.name === 'NotAllowedError') movie.controls = true; }); }, { threshold: 0.15 }).observe(movie);
}

// ---- the edges. Each one breathes, swells toward the mouse and wobbles when the page moves, twelve pictures a second.
const TALL = 72, mouse = { x: 0, y: -1e4 };
const edges = $$('.edge').map((el, n) => ({ el, n, cut: $('i', el), line: $('path', el), box: el.parentElement, riders: $$('.stand > span', el.parentElement), swell: 0, x: 0, on: false }));
let shake = 0, turn = 0, before = scrollY;
function height(e, x, w) {
  const long = min(1000, max(440, w * 0.72)), size = w < 700 ? 0.7 : 1, a = x / long * 2 * PI, p = e.n * 2.1;
  const rest = 13 * sin(a + p) + 5 * sin(a * 1.7 + p * 2.3), life = 4.5 * sin(a * 1.3 - turn * 0.9 + p) + 2.5 * sin(a * 2.6 + turn * 1.4), hit = shake * 9 * sin(a * 2.2 + turn * 7);
  return min(TALL - 6, max(2, 38 + (rest + life + hit) * size - e.swell * 22 * exp(-(((x - e.x) / 130) ** 2))));
}
function draw(e) {
  const w = e.box.clientWidth, n = max(24, Math.ceil(w / 24)), top = Array.from({ length: n + 1 }, (_, i) => [w * i / n, height(e, w * i / n, w)]).map(([x, y]) => [x.toFixed(1), y.toFixed(1)]);
  e.cut.style.clipPath = `polygon(${top.map(([x, y]) => `${x}px ${y}px`).join()},100% 100%,0 100%)`;
  e.line.setAttribute('d', `M${top.map((p) => p.join(' ')).join('L')}V${TALL}H0Z`);
  for (const r of e.riders) if (r.offsetWidth) r.style.setProperty('--y', `${height(e, r.parentElement.offsetLeft + r.offsetLeft + r.offsetWidth / 2, w).toFixed(1)}px`);
}
const redraw = () => edges.forEach(draw);
redraw(); addEventListener('resize', redraw); addEventListener('load', redraw);
addEventListener('scroll', () => { away(); shake = min(1, shake + abs(scrollY - before) / 900); before = scrollY; }, { passive: true });
if (!still) {
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.y = -1e4; });
  const look = new IntersectionObserver((list) => { for (const i of list) edges.find((e) => e.el === i.target).on = i.isIntersecting; }, { rootMargin: '40px' });
  for (const e of edges) look.observe(e.el);
  let last = 0;
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame); if (now - last < 1000 / 12 - 4) return; const dt = min(0.2, (now - last) / 1000); last = now; turn += dt; shake *= exp(-dt * 2.4);
    for (const e of edges) if (e.on) {
      const near = max(0, 1 - abs(mouse.y - e.el.getBoundingClientRect().top - 36) / 130);
      if (e.swell < 0.05) e.x = mouse.x; e.x += (mouse.x - e.x) * 0.45; e.swell += (near - e.swell) * 0.35; draw(e);
    }
  });
}

// ---- the menu
const sheet = $('#sheet'), paper = $('.sheet', sheet), button = $('#menu');
button.onclick = () => { sheet.showModal(); requestAnimationFrame(() => sheet.classList.add('on')); };
const shut = () => { if (!sheet.classList.contains('on')) return; sheet.classList.remove('on'); setTimeout(() => sheet.close(), still ? 0 : 280); };
$('#shut').onclick = shut;
sheet.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
sheet.addEventListener('close', () => sheet.classList.remove('on'));
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) { shut(); return; }
  const a = e.target.closest('a'), to = a && a.pathname === location.pathname && a.hash && $(a.hash); if (!to) return;      // on another page the link opens the home page
  e.preventDefault(); sheet.classList.remove('on'); sheet.close(); history.pushState(null, '', a.hash); to.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
});
// The page behind the menu stays where it is.
for (const kind of ['wheel', 'touchmove']) sheet.addEventListener(kind, (e) => { if (!paper.contains(e.target) || paper.scrollHeight <= paper.clientHeight) e.preventDefault(); }, { passive: false });

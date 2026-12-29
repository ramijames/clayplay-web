// The mouse over the paper: a soft lump of the chosen clay. It trails when it moves, it wobbles, and once in a while a
// drop gathers under it, lets go, falls and goes flat on the ground.
const { PI, sin, cos, atan2, hypot, min, max, exp, abs, random } = Math, SIZE = 15;

export function blob(host, { ground, still = false }) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), bar = new Image(); bar.src = 'palette.webp'; c.id = 'blob'; c.ariaHidden = 'true'; document.body.append(c);
  const at = { x: 0, y: 0 }, tail = { x: 0, y: 0, vx: 0, vy: 0 }, drops = []; let over = false, down = false, n = 0, hex = '#e2452f', grow = 0, wobble = 0, turn = 0, drip = -1, next = 2, last = 0, raf = 0, k = 1, pressed = 0;
  const fit = () => { k = min(devicePixelRatio || 1, 2); c.width = innerWidth * k; c.height = innerHeight * k; };
  fit(); addEventListener('resize', fit);
  const mouse = (e) => e.pointerType !== 'touch', wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const move = (e) => { if (!mouse(e)) return; if (!over) { over = true; tail.x = e.clientX; tail.y = e.clientY; tail.vx = tail.vy = 0; } wobble = min(1, wobble + hypot(e.clientX - at.x, e.clientY - at.y) / 90); at.x = e.clientX; at.y = e.clientY; wake(); };
  host.addEventListener('pointerenter', move); host.addEventListener('pointermove', move);
  host.addEventListener('pointerdown', (e) => { move(e); down = true; wobble = 1; }); addEventListener('pointerup', () => { down = false; }); addEventListener('pointercancel', () => { down = false; });
  host.addEventListener('pointerleave', () => { over = false; drip = -1; });

  const away = (a, b) => abs(atan2(sin(a - b), cos(a - b)));
  // A closed soft line through points, filled with the clay of the bar and shaded round.
  function lump(points, x, y, r, alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.beginPath(); const p = points, m = (i) => { const a = p[i % p.length], b = p[(i + 1) % p.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    g.moveTo(...m(0)); for (let i = 1; i <= p.length; i++) g.quadraticCurveTo(...p[i % p.length], ...m(i)); g.closePath();
    g.shadowColor = '#4d302166'; g.shadowBlur = 5 * k; g.shadowOffsetX = 1.5 * k; g.shadowOffsetY = 3 * k; g.fillStyle = hex; g.fill(); g.shadowColor = 'transparent'; g.clip();
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = min(...xs), y0 = min(...ys), w = max(...xs) - x0, h = max(...ys) - y0, s = max(w, h, r * 2), side = bar.naturalHeight;
    if (side) g.drawImage(bar, (n + 0.22) * side, side * 0.22, side * 0.56, side * 0.56, x0 - (s - w) / 2, y0 - (s - h) / 2, s, s);
    const lit = g.createRadialGradient(x - r * 0.35, y - r * 0.45, 0, x - r * 0.35, y - r * 0.45, r * 0.95); lit.addColorStop(0, '#ffffff59'); lit.addColorStop(1, '#ffffff00'); g.fillStyle = lit; g.fillRect(x0, y0, w, h);
    g.lineWidth = r * 0.5; g.strokeStyle = '#00000024'; g.translate(-r * 0.12, -r * 0.16); g.stroke(); g.restore();
  }
  const round = (x, y, rx, ry, N = 12) => Array.from({ length: N }, (_, i) => [x + cos(i / N * 2 * PI) * rx * 1.06, y + sin(i / N * 2 * PI) * ry * 1.06]);

  function frame(now) {
    const dt = min(0.04, (now - last) / 1000); last = now; turn += dt;
    grow += ((over ? 1 : 0) - grow) * min(1, dt * 16); pressed += ((down ? 1 : 0) - pressed) * min(1, dt * 18); wobble *= exp(-dt * 2.2);
    for (let i = 0; i < 2; i++) { const h = dt / 2; tail.vx += ((at.x - tail.x) * 420 - tail.vx * 24) * h; tail.vy += ((at.y - tail.y) * 420 - tail.vy * 24) * h; tail.x += tail.vx * h; tail.y += tail.vy * h; }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);

    const R = SIZE * grow * (1 - 0.14 * pressed), drag = still ? 0 : min(hypot(tail.x - at.x, tail.y - at.y), SIZE * 2.6), back = atan2(tail.y - at.y, tail.x - at.x);
    if (over && !still) {                                  // a drop gathers for a moment, then lets go
      if (drip < 0) { next -= dt; if (next < 0) drip = 0; } else { drip += dt / 0.7; if (drip >= 1) { drops.push({ x: at.x, y: at.y + R * 1.95, v: 40, r: SIZE * (0.34 + random() * 0.16), age: 0 }); drip = -1; next = 1.8 + random() * 3.4; wobble = 1; } }
    }
    const hang = drip < 0 ? 0 : drip * drip * R * 1.05, thin = 1 - drag / (SIZE * 9);
    if (grow > 0.03) {
      const pts = Array.from({ length: 40 }, (_, i) => {
        const a = i / 40 * 2 * PI, w = still ? 0 : (0.035 + 0.09 * wobble) * sin(a * 3 + turn * 5) + (0.03 + 0.05 * wobble) * sin(a * 2 - turn * 3.4);
        const r = R * thin * (1 + w) + drag * exp(-((away(a, back) / 0.62) ** 2)) + hang * exp(-((away(a, PI / 2) / (0.5 - 0.22 * max(0, drip))) ** 2)); return [at.x + cos(a) * r, at.y + sin(a) * r];
      });
      lump(pts, at.x, at.y, R);
    }
    for (const d of [...drops]) {
      if (!d.flat) {
        d.v += 1500 * dt; d.y += d.v * dt; const to = d.to ??= max(ground(), d.y + 50), long = 1 + min(0.7, d.v / 900); if (d.y >= to) { d.y = to; d.flat = 1e-3; }
        const p = round(d.x, d.y, d.r / Math.sqrt(long), d.r * long); p[9][1] -= d.r * (long - 1) * 1.2; lump(p, d.x, d.y, d.r);
      } else {
        d.flat += dt; const s = 1 - exp(-d.flat * 22) * cos(d.flat * 34), a = 1 - max(0, (d.flat - 0.9) / 0.5); if (a <= 0) { drops.splice(drops.indexOf(d), 1); continue; }
        lump(round(d.x, d.y, d.r * (1 + 0.4 * s), d.r * (1 - 0.42 * s)), d.x, d.y, d.r, a);
      }
    }
    if (over || drops.length || grow > 0.02) raf = requestAnimationFrame(frame); else { raf = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  return { wear(index, color) { n = index; hex = color; wobble = 1; } };
}

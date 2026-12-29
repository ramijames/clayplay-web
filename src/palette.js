// Makes palette.webp: the ten colors as one bar of clay blocks, with the clay of the page. Run it in a browser, by
// hand, when the colors change. It is not part of the page.
import * as THREE from 'three';
import { sculpt, clay, handmade } from './lib/claykit.js';

const COLORS = [0xe2452f, 0xf3902b, 0xf7c93b, 0x5baa46, 0x3a86d8, 0x7f4c98, 0xf285a8, 0xf6efe2, 0x5a3828, 0x2e2b30], PX = 176, CELL = 1.07, N = COLORS.length;
window.sheet = () => {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), S = 3; r.setSize(N * PX, PX); r.setPixelRatio(S); r.setClearColor(0, 0); r.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, N * CELL, CELL / 2, -CELL / 2, 0.1, 40); cam.position.set(0, 1.5, 20);
  COLORS.forEach((c, i) => {
    const e = 0.2, h = 0.24, block = (x, y, z) => {        // a square with soft corners, and a round end at both ends of the bar
      const k = (i === 0 && x < 0) || (i === N - 1 && x > 0) ? 0.5 : 0.24, a = Math.abs(x) - 0.5 + k, b = Math.abs(y) - 0.5 + k;
      const d = Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - k + e, w = Math.abs(z) - h + e; return Math.min(Math.max(d, w), 0) + Math.hypot(Math.max(d, 0), Math.max(w, 0)) - e;
    };
    const bounds = [-0.56, -0.56, -0.34, 0.56, 0.56, 0.34], f = handmade(block, { seed: 11 + i * 7, size: 0.34, amount: 0.022, dents: 0.5, bounds });
    const m = new THREE.Mesh(sculpt(f, bounds, { detail: 90, ao: 0 }), clay(c, { detail: 3.2, prints: 0.9, scale: 2.3, boil: 0, tint: 1.1, grip: 0.42, offset: i * 3.7 + 1 }));
    m.position.set((i + 0.5) * CELL, 1.5, 0); scene.add(m);
  });
  r.render(scene, cam);
  const c = document.createElement('canvas'); c.width = N * PX; c.height = PX; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.92);
};

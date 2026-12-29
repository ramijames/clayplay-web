// Sculpts out of sight, so that the page never stands still. It builds the same creature as the page will,
// and sends the shapes over (see sculpted() in lib/claykit.js).
import { doodle } from './lib/claydoodle.js';
import { sculpted } from './lib/claykit.js';

onmessage = ({ data: { id, make, strokes } }) => {
  const d = doodle([], make), works = strokes.map((s) => { const work = {}; sculpted(work, () => d.add(place(s, d))); return work.pieces; });
  const buffers = works.flat().flatMap((p) => [p.index, p.split?.ends, ...Object.values(p.attributes)].filter(Boolean).map((a) => a.buffer));
  postMessage({ id, works }, [...new Set(buffers)]); d.dispose();
};
const place = (s, d) => (s.local ? { ...s, points: s.points.map(([x, y]) => [x - d.origin[0], y - d.origin[1]]) } : s);

// Writes the parts that all pages share, the menu and the footer, between the marks in each page: node src/parts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const parts = {};
for (const [, name, html] of readFileSync('src/parts.html', 'utf8').matchAll(/<!-- (\w+) -->\n([\s\S]*?)<!-- \/\1 -->/g)) parts[name] = html;
for (const page of ['index.html', 'for-parents/index.html', 'releases/index.html', 'terms/index.html', 'privacy/index.html']) {
  const old = readFileSync(page, 'utf8'); let html = old;
  for (const [name, part] of Object.entries(parts)) { const mark = new RegExp(`<!-- ${name} -->\\n[\\s\\S]*?<!-- /${name} -->`); if (!mark.test(html)) throw new Error(`${page} has no place for "${name}"`); html = html.replace(mark, () => `<!-- ${name} -->\n${part}<!-- /${name} -->`); }
  if (html !== old) writeFileSync(page, html);
}

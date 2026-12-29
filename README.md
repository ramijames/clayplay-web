# ClayPlay website

One static page for ClayPlay, the clay toy for iPad. The iPad app is in a different project.

- `pnpm install`, then `pnpm start` shows the page at http://127.0.0.1:4173.
- `pnpm build` makes `site.js`, `sculptor.js` and `clay.js` from `src/`. These files are in the repository, so any static host can serve the folder.
- `terms.html` and `privacy.html` are plain pages with `page.css`. Change the date in them when you change the text.
- The licenses of the parts from other projects are in `LICENSES.txt`.

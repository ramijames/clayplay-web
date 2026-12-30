# ClayPlay website

One static page for ClayPlay, the clay toy for iPad. The iPad app is in a different project.

- `pnpm install`, then `pnpm start` shows the page at http://127.0.0.1:4173.
- `pnpm build` makes `site.js`, `page.js`, `sculptor.js` and `clay.js` from `src/`. These files are in the repository, so any static host can serve the folder.
- `src/main.js` is the drawing toy at the top. `src/page.js` is the rest of the page: the menu, the film and the moving clay edges.
- The menu and the footer of all pages are in `src/parts.html`. `pnpm build` writes them into each page. Their styles are in `parts.css`.
- `film.mp4` is the App Store film without its intro and without sound.
- `terms/` and `privacy/` are plain pages with `page.css` and `parts.css`. Change the date in them when you change the text.
- `releases/` lists what is new in each version of the app. Add the newest version at the top.
- The licenses of the parts from other projects are in `LICENSES.txt`.

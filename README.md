# dela · AI Infrastructure Engineering

Permanent portfolio for **dela** (`d3LA`), deployed to [https://d3la.github.io/](https://d3la.github.io/) via GitHub Pages.

Vite + React + TypeScript. Every page has its own address, for example `/learn/scenarios`. The build writes one HTML file per page, so a refresh works on GitHub Pages and LinkedIn and X can show that page's title, summary and picture. Older links with `/#/` still open the right page. Light Mode and Warm Lab Dark follow the OS by default, with an Auto / Light / Dark control in the navbar.

## Local development

```bash
npm ci
npm run dev
```

```bash
npm run check:faults && npm run typecheck && npm run lint && npm run verify
```

GitHub runs the same four checks on every pull request. `npm run verify` builds the site and uses it like a visitor. It needs Chrome.

## Try the kit

`/try` runs [gpu-node-triage-kit](https://github.com/d3LA/gpu-node-triage-kit) in the browser with [Pyodide](https://pyodide.org). The site serves its own copy of Pyodide, about 6 MB, and loads it the first time a visitor changes or pastes a log.

The kit's code is copied from one commit into `src/data/kit-bundle.json`. The logs, and what the kit says about them, are in `src/data/fault-cases.json`. Do not edit those files or `scripts/kit-expected.json` by hand. The problems on the page are in `scripts/fault_cases.py` and the one-press changes are in `src/modules/trykit/changes.json`. After a change there, or to move to a newer kit, run this with a clone of the kit:

```bash
python3 scripts/kit_bundle.py export ../gpu-node-triage-kit
```

GitHub runs every log and every change with normal Python. `npm run verify` does the same in Chrome and compares the output.

## Fault numbers

Every fault number comes from `src/data/fault-library.json`, exported from [gpu-node-triage-kit](https://github.com/d3LA/gpu-node-triage-kit). Read it through `src/data/faults.ts` and do not type a fault number into a page. To update it, run this in the kit on a clean `main`:

```bash
python -m gpu_triage.faultlib export --out ../d3LA.github.io/src/data/fault-library.json
```

## Adding a Build-in-Public note

Append an entry to `src/data/notes.ts`. The `/notes` index and `/notes/:slug` page pick it up automatically. Then run `npm run previews` and commit the new picture.

## Adding a Learn module (Day 3, Day 4, …)

1. Add a visualizer under `src/modules/learn/`.
2. Register it in `src/modules/learn/registry.tsx`. Its `slug` becomes the address, `/learn/<slug>`.
3. Run `npm run previews` and commit the new picture.

## Preview pictures

`npm run previews` draws the picture that LinkedIn and X show for each page into `public/previews/`. It needs Chrome. The file name changes when the words in the picture change, so the build stops if a picture is missing or out of date. After a design change, raise `PREVIEW_DESIGN` in `scripts/pages.mjs` and run it again. To give a new page a drawing, add it to `DRAWINGS` in `scripts/make-previews.mjs`.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds on push to `master` and on `workflow_dispatch`.

If the live site is still serving the 2019 static files after merge:

1. Open **Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Re-run the **Deploy GitHub Pages** workflow.

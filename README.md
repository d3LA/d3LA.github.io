# dela · AI Infrastructure Engineering

Permanent portfolio for **dela** (`d3LA`), deployed to [https://d3la.github.io/](https://d3la.github.io/) via GitHub Pages.

Vite + React + TypeScript. Hash routing keeps `/#/projects`, `/#/learn`, `/#/stack` and `/#/notes` refresh-safe on GitHub Pages. Light Mode and Warm Lab Dark follow the OS by default, with an Auto / Light / Dark control in the navbar.

## Local development

```bash
npm ci
npm run dev
```

```bash
npm run check:faults && npm run typecheck && npm run lint && npm run build
```

## Fault numbers

Every fault number comes from `src/data/fault-library.json`, exported from [gpu-node-triage-kit](https://github.com/d3LA/gpu-node-triage-kit). Read it through `src/data/faults.ts` and do not type a fault number into a page. To update it, run this in the kit on a clean `main`:

```bash
python -m gpu_triage.faultlib export --out ../d3LA.github.io/src/data/fault-library.json
```

## Adding a Build-in-Public note

Append an entry to `src/data/notes.ts`. The `/notes` index and `/notes/:slug` page pick it up automatically.

## Adding a Learn module (Day 3, Day 4, …)

1. Add a visualizer under `src/modules/learn/`.
2. Register it in `src/modules/learn/registry.ts`.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds on push to `master` and on `workflow_dispatch`.

If the live site is still serving the 2019 static files after merge:

1. Open **Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Re-run the **Deploy GitHub Pages** workflow.

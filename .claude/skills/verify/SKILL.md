---
name: verify
description: Test the whole site the way a visitor uses it. Use before opening or updating a pull request that touches pages, modules, styles or data.
---

# Verify the site

## 1. Run the checks

Run these in parallel. The last two need a clone of `d3LA/gpu-node-triage-kit`.

```bash
npm run check:faults
npm run lint
npm run verify
python3 scripts/kit_bundle.py check ../gpu-node-triage-kit
bash scripts/check-fault-library.sh ../gpu-node-triage-kit
```

`npm run verify` type-checks and builds the site, then opens it in headless Chrome. At 360, 768 and 1280 px, in Light and Warm Lab Dark, it fails when:

- a page is blank, missing or logs an error
- anything runs off the page
- a field scenario does not have exactly one right answer or does not show in a group
- a `documented` claim in a scenario has no source link
- a footnote link leaves the page, or Back loses the reader's place
- an address or an old `/#/` link opens the wrong page
- a page has no title, summary or picture for LinkedIn and X
- the kit prints something else in the browser than with normal Python, or `/try` contacts another server

It finds pages by following links and compares them with `src/data/pages.ts`, so a page that nothing links to also fails.

## 2. Look at what changed

Open each changed page at 360 px and 1280 px in both themes. The script cannot tell if a drawing is clear, if text is readable or if a claim is true.

- Look at new or changed pictures in `public/previews/`.
- Open every new source link and confirm that it supports the claim.
- Read new text against the Writing rules in `CLAUDE.md`.

## 3. Report

Put the result line from `npm run verify` in the pull request. Also say what was not checked. The script does not cover keyboard use, screen readers, Safari, Firefox or how LinkedIn and X draw the preview card.

If a check fails, fix the site. Change a check only when the check is wrong, and say so in the pull request.

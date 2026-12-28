# d3LA portfolio

AI infrastructure portfolio. Vite, React and TypeScript with one address per page, deployed to GitHub Pages from `master`.

## Commands
- Install: `npm ci`
- Develop: `npm run dev`
- Check before every PR: `npm run check:faults && npm run lint && npm run verify`. The steps are in `.claude/skills/verify/SKILL.md`

## Structure
- `src/data/`: profile, notes and stack content
- `src/modules/learn/registry.tsx`: register Learn modules here
- `src/data/pages.ts`: every address with its title and summary. After a change here or in a title, run `npm run previews`
- `src/oldLinks.ts`: keeps links with `/#/` working. Keep slugs stable once published
- `/stack` (Silicon to Tokens) is its own top-level tab
- `src/modules/trykit/`: the "Try the kit" page. Its copy of the kit comes from `scripts/kit_bundle.py`, never from an edit by hand

## Rules
- Fault values come from the exported fault library. Never type them into a component.
- Show evidence labels wherever a value is synthetic or inferred.
- Public, personal and open-source work only. No employer systems, tools, procedures or data.
- Ask before changing the certifications list.

## Design
- Themes: Light and Warm Lab Dark, with Auto following the OS. In dark mode every surface is dark, cards included.
- Dark palette: `#131311` base, `#1e1d1a` surface, `#f2ede4` text, `#e09f3e` amber, `#5eead4` teal.
- No horizontal page overflow from 360 px up. Long commands scroll inside their own box.
- Support keyboard use and reduced motion.

## Writing
- Formal, plain and direct. Normal capitalization. No Oxford commas and no em-dashes.
- No "not X, but Y" contrasts, staged openers, dramatic closers or buzzwords.
- Say "NVIDIA AIIO", "Building in public" and "throttle state". Never "clamp".
- Say which node is meant: compute node or NUMA node.
- Show the command with its output, in the exact format that tool prints.

## Pull requests
- `npm run verify` checks Light and Warm Lab Dark at 360, 768 and 1280 px. Look at changed pages yourself too.
- Never merge. The maintainer merges.

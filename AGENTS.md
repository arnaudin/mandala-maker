# AGENTS.md

If you have access to Ryan's private context repo (`arnaudin/context`, on his Mac at `~/Documents/Claude/context`), read these first:

1. `AGENTS.md` there: how to work on Ryan's projects (writing style, git, secrets).
2. `projects/mandala-maker.md` there: this project's commands, rules, gotchas and current state.

## Essentials

- Same seed + params must give a byte-identical SVG; the preview string is the inserted string.
- Rerolling one ring must leave every other ring byte-identical.
- `dist/` is gitignored here. Run `npm run build` before importing into Figma or opening the gallery.
- Once Figma issues the plugin id, swap it in and never change it again.
- No network access, no analytics.
- Write in American English, plainly, with no em dashes.

## Before you finish

If you learned something the next agent needs, update `projects/mandala-maker.md` in the context repo too. Commit it straight to `main` there and push; no branch or pull request needed.

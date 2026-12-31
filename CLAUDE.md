# Respondent Hub prototype

## Verifying changes

- **Do not verify in the browser preview after implementing.** No `preview_start`, screenshots, page reads or scripted clicks unless the user asks for them explicitly. It costs too many tokens.
- After code changes, run `npm run typecheck` and report the result. That is the default check.
- The user tests the result in the preview themselves.
- After changing `vite.config.ts`, restart the dev server (`preview_stop`, then `preview_start`): in this OneDrive folder Vite can miss the config change and keep serving with the old config.

## App structure

- One app, in `src/`, served at the site root `/` (page: `index.html`). The sample data is in `src/data` (alias `@data`).
- localStorage keys start with `respondent-hub:drawer-2:` (left over from the former Guided drawer variant). Keep them as they are, so saved views, columns and audiences survive.

## Component documentation

The Storybook in `src/component-docs/` documents the prototype's components for developers, designers and LLMs. Today it covers only the respondents table.

- **After every change to the prototype, check whether it affects a documented component**: its look, states, sizes, colors, texts, columns, rules, mouse behavior or keys.
- **Never change the documentation without the user's approval.** When it needs an update, make the prototype change, then show the proposal and wait for a yes:
  - where it is (page and section);
  - **Now**: what the documentation says or shows today;
  - **After**: what it would say or show, with the exact text. For a picture or an example, describe the visual change in plain words.
  - Approval covers only what was shown. Anything else found on the way is a new proposal.
- Where to look for the table, in `src/component-docs/table/`:
  - `Table.mdx` (Docs): when to use it, parts, states, examples, keyboard.
  - `TableSpecs.mdx` (Specs): sizes, colors, columns, rules, texts, behavior.
  - `TableStates.tsx` and `TableStates.css`: the pictures of the states. They copy the `:hover` and focus looks of `app.css`, so they don't follow a change there on their own.
  - `Table.stories.tsx`, `TableHeader.stories.tsx`, `TableCell.stories.tsx`, `TableRow.stories.tsx` and `TableExample.tsx`: the live examples, one file per group in the menu.
- End the reply with the proposal, or with one line saying that the documentation doesn't need to change.
- If the component isn't documented yet, say so in that line. Don't create a new page unless the user asks.
- Before a push, compare all pending changes with the documentation once more, and propose what is missing.

# Respondent Hub prototype

## Verifying changes

- **Do not verify in the browser preview after implementing.** No `preview_start`, screenshots, page reads or scripted clicks unless the user asks for them explicitly. It costs too many tokens.
- After code changes, run `npm run typecheck` and report the result. That is the default check.
- The user tests the result in the preview themselves.
- After changing `vite.config.ts`, restart the dev server (`preview_stop`, then `preview_start`): in this OneDrive folder Vite can miss the config change and keep serving with the old config.

## App structure

- One app, in `src/`, served at the site root `/` (page: `index.html`). The sample data is in `src/data` (alias `@data`).
- localStorage keys start with `respondent-hub:drawer-2:` (left over from the former Guided drawer variant). Keep them as they are, so saved views, columns and audiences survive.
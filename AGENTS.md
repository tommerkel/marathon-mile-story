<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The poster is drawn by one canvas function (`drawPoster` in `src/lib/poster.ts`) used for both the on-screen preview and the PNG export, laid out in units relative to the canvas width. Why: the download must match the preview at any size or shape.
- Race files (`src/lib/race-file.ts`) and the runner's photo are read in the browser only; nothing is uploaded. Why: no backend is needed and files stay private.
- Split maths lives in `src/lib/splits.ts` with tests in `src/test/splits.test.ts`. Why: unit switching and marathon-distance scaling are rules the owner cares about.
- Poster shapes, their safe areas and the layouts are data in `src/lib/poster.ts` (`FORMATS`, `LAYOUTS`), and all text and data are placed inside `contentBounds`; only the background and the skyline go beyond it. Why: a new shape or safe-area change must not need layout code edits, and nothing a viewer must read may land under an app's own buttons.
- Notes on splits are stored per unit (`Moment` in `src/lib/splits.ts`) and mapped with `notesForSplits`. Why: mile 18 and kilometre 18 are different places, so notes never carry across a unit switch.
- The page is dark only: colours are set once in `:root` in `src/styles.css`. Why: the poster stage is designed for a dark surround; there is no light theme to keep in sync.
- City skylines are traced silhouettes, one JSON path per city in `src/assets/skylines/`, listed in `src/lib/skylines.ts` and loaded on demand with `import.meta.glob`. Why: together they are large, and a visitor needs at most one.
- `drawPoster` returns where each split row landed; the preview uses that to zoom to a split. Why: the page must never re-derive poster layout on its own.


[**Open the live app → marathon-mile-story.lovable.app**](https://marathon-mile-story.lovable.app)

# Splits/Poster

Turn a marathon race file into a personal, high-resolution splits poster with the route you ran. Download a PNG or share it from a supported browser—no printed products, prices, or checkout.

## Screenshots

### Race and poster preview

![The dark Splits/Poster studio with race settings and a marathon poster preview](docs/screenshots/race-studio.png)

### Design options

![Poster layout choices, distance units, colors, and an updated poster preview](docs/screenshots/design-studio.png)

Screenshots use the app’s built-in example race, not an uploaded runner’s private data.

## What it does

- Reads **GPX and TCX** race files in your browser and draws the recorded route on the poster.
- Switches splits between **miles and kilometers**.
- Personalizes race details, runner name, finish time, and an optional bib number.
- Offers four layouts: **Splits first**, **Half and half**, **Route first**, and **Route behind** (a 50%-transparent route behind the splits).
- Includes color palettes, optional split times and texture, and an optional fastest-split highlight. The route always stays one color.
- Adds short **moments** to selected splits, with zoom controls to inspect their placement. Mile and kilometer notes stay separate.
- Adds a full-width city skyline, with 30 city options, or your own event photo. Photo visibility has Subtle, Balanced, and Strong settings.
- Exports a transparent-background PNG when selected; the event photo is hidden in transparent mode.
- Uses the same drawing function for the preview and the downloaded PNG.

### Export sizes

| Format | Aspect ratio | PNG dimensions |
| --- | --- | --- |
| Poster | 3:4 | 3000 × 4000 px |
| Post | 4:5 | 2400 × 3000 px |
| Story | 9:16 | 2160 × 3840 px |

The Story format keeps text and race data out of the top 14% and bottom 18% to leave room for social apps’ controls and captions. Platform overlays vary, so check the image before posting.

## Use it

1. Open the live app and add a GPX or TCX file under **Race**, or start with the example.
2. Enter your race details and optional bib number.
3. Choose units, a layout, colors, skyline, and optional photo under **Design**.
4. Add split notes under **Moments**, using the magnifier to check their position.
5. Choose Poster, Post, or Story, then **Download** or **Share**.

File sharing depends on browser and device support. When file sharing is unavailable, the app downloads the PNG instead.

## Privacy and limitations

Race files and event photos are read locally in the browser; they are not uploaded. No account, database, or API keys are needed. Fonts are loaded from an external font service. Refreshing the page resets your editing session.

FIT files are not supported. A route-only GPX cannot provide recorded split times; you can enter a finish time to generate evenly paced splits instead. Marathon-distance scaling is used to reconcile recorded distance with the marathon distance.

## Run locally

Install **Node.js 22 or newer** and **Bun**. Clone this repository using its GitHub URL, then open the cloned directory:

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed by Vite. No `.env` file or service credentials are required for the poster editor.

### Tests and other commands

```sh
bun run test --maxWorkers=2
bun run lint
bun run build
bun run preview
```

`preview` serves a production build locally after `build`. The default deployment target is Cloudflare; deployment to other hosts may require adapting the hosting configuration. The hosted app can also be published through Lovable.

## Built with

- React 19, TypeScript, and TanStack Start / TanStack Router
- Vite and Tailwind CSS v4
- Canvas 2D for poster previews and PNG exports
- Vitest and Testing Library

Core code: `src/lib/poster.ts` draws posters, `src/lib/race-file.ts` reads race files, `src/lib/splits.ts` calculates splits, and `src/lib/skylines.ts` loads city silhouettes. The editor lives in `src/routes/index.tsx`.

## License

Released under the [MIT License](LICENSE), copyright © 2026 Tom Merkel. Third-party dependencies and externally loaded fonts retain their own licenses; this license does not grant rights to photos or race files supplied by users.

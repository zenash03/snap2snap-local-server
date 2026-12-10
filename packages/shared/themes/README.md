# Event themes

Each `*.json` file here is one theme: the look of an event's guest page and the frames guests get in the
collage maker. Organizers pick a theme per event. The full design is in `docs/event-themes-plan.md`.

## Add or change a theme

1. Copy an existing file (e.g. `elegant.json`) to `<id>.json`. The file name must match `"id"`.
2. Edit it. Editors that read `"$schema"` (VS Code does) autocomplete keys and flag mistakes.
3. When changing an existing theme, raise `"version"` by one, or the sync won't apply it.
4. Load it into the database:

   ```bash
   pnpm themes:sync
   ```

   With Docker this runs on every `docker compose up`. On a deployed API, run it once after deploying;
   until then the API serves the themes bundled with the code.

The sync rejects a theme with unknown keys, a font or frame style that doesn't exist, a bad colour, or text
that is too hard to read (`foreground` on `background`/`surface` needs 4.5:1 contrast; `accentForeground` on
`accent` needs 3:1). It never changes whether a theme is published or hidden.

## Custom themes in admin

Admins can also make themes without a code change, at **/admin/themes**:

- **New theme** (or **Duplicate** on any theme) opens a JSON editor with a live preview of the guest page
  and the collage frames. Every rule above is checked as you type.
- New themes start as **Draft** (visible only in admin). **Published** themes can be picked by organizers.
  **Hidden** themes aren't offered any more, but events that already use them keep them.
- Built-in themes are read-only there (their source is the file here); you can publish or hide them.
  The default theme (`classic`) is always published.
- **Export JSON** downloads a theme, e.g. to turn a custom theme into a built-in file here.

## Reference

| Key | Values |
|-----|--------|
| `tier` | `free` (every plan) or `paid` (Premium and Pro) |
| `mode` | `light` or `dark` |
| `fonts.heading`, `fonts.body` | `fredoka`, `nunito-sans`, `playfair-display`, `cormorant`, `great-vibes`, `dm-serif`, `poppins`, `inter`, `space-grotesk`, `bebas-neue`, `pacifico`, `lora` |
| `backdrop.type` | `none`, `glow` (up to 4 `spots`), `confetti` (up to 6 `dots`), `grid`, `dots`, `gradient` (2 `colors`, `angle`) |
| `shape.radius` | `sharp`, `soft` (default), `round`: corners of cards, tiles, inputs and dialogs |
| `shape.buttons` | `pill`, `rounded`, `square`; leave out to keep each button's own shape |
| `gallery.layout` | `masonry` (default), `grid`, `polaroid` |
| `gallery.gap` | `tight`, `normal` (default), `airy` |
| `gallery.showNames` | `true` (default) or `false`: guest names and captions on the photos |
| `camera.shutter` | `accent` (default) or `white` |
| `collage.defaultFilter` | Any collage filter id, e.g. `golden`, `vivid`, `retro` (see `theme.schema.json`) |
| `collage.frames[].style` | `band`, `elegant`, `filmstrip`, `confetti`, `neon`, `magazine`, `header` |
| `collage.frames[]` options | `label` (name under the thumbnail), `colors` (`paper`, `ink`, `accent`, `accentInk`), `tagline` (the Cover frame's corner text) |
| `lightVariant` | Optional palette used when the organizer set the album background to light |

Fonts are loaded by `apps/web/app/fonts.ts`. To add one: add it there (with `preload: false`), add its key to
`THEME_FONTS` in `packages/shared/src/themes.ts` and in `apps/web/lib/event-templates.ts`, then regenerate the
schema. A web test fails if the lists drift apart.

`theme.schema.json` is generated from the zod schema in `packages/shared/src/themes.ts`. After changing that
schema, run `pnpm --filter @app/shared themes:schema`.

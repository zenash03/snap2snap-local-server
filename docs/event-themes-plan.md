# Event themes: JSON definitions stored in the database

Status: **plan, not built yet**. Decisions marked **(decide)** need an answer before building.

## Goal

- An organizer picks a theme when creating an event (and can change it later).
- A theme is one JSON document. To add a theme, you copy an existing JSON, change it, and load it.
- Themes are stored in the database, so the app never needs a code change to offer a new one.
- The chosen theme styles everything a guest sees: welcome screen, album/gallery, photo viewer,
  upload popup, camera, "My uploads", and the collage studio's frames and default filter.

Today the 6 themes are hard-coded in `apps/web/lib/event-templates.ts` and the event stores the
theme id in `events.template`. This plan moves the definitions into JSON + the database and widens
what a theme controls.

## Where themes live (recommendation)

**JSON files in the repo for the built-in themes, synced into the database; the database is what
the app reads. Custom themes can also be added from an admin page.**

```
packages/shared/themes/
  theme.schema.json        ← JSON Schema: editors autocomplete and flag mistakes
  classic.json
  elegant.json
  party.json
  birthday.json
  minimal.json
  corporate.json
```

- `pnpm themes:sync` validates every file and upserts it into the `event_themes` table.
  It runs in the Docker `setup` step and on deploy, like `drizzle-kit push`.
- Built-in themes (from files) are read-only in the admin page: they can be hidden or duplicated,
  not edited, so the next sync can't overwrite someone's changes.
- Custom themes are created in **/admin/themes** by pasting or uploading JSON (or duplicating a
  built-in). They live only in the database and can be exported back to a `.json` file.

Why this split: files give version control, code review and a ready-made example for new themes;
the database gives a single source at runtime and lets you add a theme without a deploy.

## The JSON structure

One file per theme. Every colour is a hex value; every font is a key from the curated list below.

```jsonc
{
  "$schema": "./theme.schema.json",
  "id": "elegant",                 // unique, lowercase, used in URLs and events.template
  "version": 1,                    // bump when you change the file; sync only rewrites newer versions
  "name": "Elegant",
  "description": "Ivory, gold and serif type for weddings and formal dinners.",
  "tier": "paid",                  // "free" | "paid"   (decide: see Plans below)
  "suggestedFor": ["wedding"],     // event categories that preselect this theme
  "sortOrder": 20,

  "mode": "light",                 // "light" | "dark": browser UI, scrollbars, form controls
  "fonts": {
    "heading": "playfair-display",
    "body": "nunito-sans"
  },
  "colors": {
    "background": "#FBF7F0",
    "surface": "#FFFFFF",          // cards, dialogs, tiles
    "soft": "#F3ECDF",             // chips, muted boxes
    "foreground": "#2B2420",
    "muted": "#7A6E63",
    "border": "#E6DCCB",
    "accent": "#8C6A35",           // main buttons, highlights, camera shutter ring
    "accentForeground": "#FFFFFF",
    "overlay": "#000000"           // optional: photo caption gradient / viewer backdrop
  },
  "backdrop": {                    // decoration behind the page; no raw CSS, so no injection
    "type": "glow",                // "none" | "glow" | "confetti" | "grid"
    "spots": [
      { "color": "#B08D57", "opacity": 0.18, "shape": "circle", "x": 0, "y": 0, "size": 38 },
      { "color": "#B08D57", "opacity": 0.14, "shape": "circle", "x": 100, "y": 0, "size": 34 }
    ]
  },
  "shape": {
    "radius": "soft",              // "sharp" | "soft" | "round": cards, buttons, inputs
    "buttons": "pill"              // "pill" | "rounded"
  },
  "gallery": {
    "layout": "masonry",           // "masonry" | "grid" | "polaroid"
    "gap": "normal",               // "tight" | "normal" | "airy"
    "showNames": true
  },
  "camera": {
    "shutter": "accent"            // "accent" | "white"
  },
  "collage": {
    "defaultFilter": "warm",
    "frames": [
      { "style": "elegant", "label": "Elegant" },
      { "style": "band", "label": "Name band", "colors": { "accent": "#2B2420" } },
      { "style": "magazine", "label": "Cover", "tagline": "OUR WEDDING DAY" }
    ]
  }
}
```

Rules enforced by validation (one zod schema in `@app/shared`, also exported as `theme.schema.json`):

- All required colours are present and valid hex; text/background pairs must reach a 4.5:1
  contrast ratio (`foreground` on `background`, `accentForeground` on `accent`), so a new theme
  can't ship unreadable buttons.
- Fonts must be from the curated list; frame `style` must be a known frame style.
- Unknown keys are rejected, so typos fail loudly instead of being ignored.

## Fonts (curated list)

Shipped with the app through `next/font`, downloaded by a browser only when a theme uses them
(`preload: false`), and usable in the collage export.

| Key | Font | Use |
|---|---|---|
| `fredoka` | Fredoka | rounded, playful (current heading) |
| `nunito-sans` | Nunito Sans | body (current) |
| `playfair-display` | Playfair Display | elegant serif (current) |
| `cormorant` | Cormorant Garamond | classic serif (current) |
| `great-vibes` | Great Vibes | wedding script |
| `dm-serif` | DM Serif Display | modern serif |
| `poppins` | Poppins | clean geometric sans |
| `inter` | Inter | neutral sans, corporate |
| `space-grotesk` | Space Grotesk | techy / modern |
| `bebas-neue` | Bebas Neue | tall poster headings |
| `pacifico` | Pacifico | fun handwritten |
| `lora` | Lora | warm serif body |

Adding a font later = one line in the font registry + a redeploy.

## Collage frames (decide)

**Recommendation: built-in frame styles + settings now, uploaded PNG frames as a later phase.**

- Now: a theme lists frames from the existing styles (`band`, `elegant`, `filmstrip`, `confetti`,
  `neon`, `magazine`, `header`) and may override their colours, label and tagline. The canvas code
  stays as it is, so the preview and the saved image keep matching.
- Later: `{ "style": "image", "overlays": { "story": "…png", "post": "…png", "square": "…png" },
  "textBoxes": [...] }`, uploaded from the admin page. This is what makes any
  designer-made look possible without code.
- Event name and date stay always visible on themed frames (your earlier decision).

## Database

New table `event_themes`:

| Column | Type | Notes |
|---|---|---|
| `id` | text, primary key | the JSON `id` |
| `name`, `description` | text | copied from JSON for listing/search |
| `tier` | text | `free` \| `paid` |
| `status` | text | `published` \| `hidden` \| `draft` |
| `source` | text | `builtin` (from a file) \| `custom` (admin) |
| `version` | integer | from JSON |
| `sort_order` | integer | picker order |
| `definition` | jsonb | the full validated JSON |
| `created_at`, `updated_at` | timestamptz | |
| `updated_by` | uuid, nullable | admin who last changed a custom theme |

`events.template` keeps its name and holds a theme `id` (no foreign key: if a theme is hidden or
deleted, the event falls back to `classic` instead of breaking). Existing values already match the
6 built-in ids, so no data migration is needed.

Hidden themes disappear from the picker but keep working for events that already use them.

## API

- `GET /themes`: published themes for the organizer picker (id, name, description, tier,
  suggestedFor, definition). Cached in memory like the plan catalog (`plan-catalog.ts`).
- `GET /e/:slug` (guest): includes the resolved theme definition inline, so the guest page needs no
  extra request. Resolution: chosen theme → `classic` if hidden/missing or not allowed on the
  event's plan.
- `POST /events`, `PATCH /events/:slug`: accept any published theme id.
- Admin: `GET /admin/themes`, `POST /admin/themes` (create custom from JSON),
  `PATCH /admin/themes/:id` (custom: edit JSON; any: status/sort order),
  `POST /admin/themes/validate` (dry run that returns readable errors), `GET /admin/themes/:id/export`.

## Plans (decided)

**Recommendation: a `tier` per theme, and organizers can pick any theme at creation.**

- `tier: "free"` themes work on every plan; `tier: "paid"` themes need Premium/Pro (the existing
  customization feature).
- A paid theme can still be chosen at creation and is saved; guests see it once the event is
  Premium/Pro, and see `classic` until then. The picker labels these "Premium" and the dialog says
  when it will apply.
- The API resolves the theme on every guest request, so upgrades and refunds take effect without
  touching the event.

## Web changes

- `lib/event-templates.ts` becomes a thin adapter: theme definition → CSS variables. The constants
  move to the JSON files.
- Guest pages already read design tokens (done in the templates work), so most screens follow the
  theme automatically. New tokens: radius, button shape, overlay colour, gallery layout/gap.
- Screens to check one by one: welcome, album header, gallery grid, photo viewer, upload popup,
  camera, "My uploads", recovery dialog, leaderboard, the empty and closed states, and the collage
  studio (frames, default filter).
- Organizer: theme picker loads from `GET /themes`, with live previews generated from the JSON.
- Admin: `/admin/themes` list (status, tier, source, events using it), JSON editor with validation
  errors and a live preview of the guest page and frames, publish/hide, duplicate, export.

## Build phases

1. **Foundation (done):** zod schema + JSON Schema, 6 JSON files (the current themes), `event_themes`
   table, `themes:sync` script, API reads from the database. No visible change. Notes:
   - The JSON files are bundled into the shared package at build time (`scripts/bundle-themes.mjs`),
     so the API never reads theme files from disk (safe on serverless). The bundled themes are also
     the fallback when the table is empty or unreachable.
   - The backdrop types became `none` / `glow` (positioned spots) / `confetti` / `grid`, which
     reproduce the old CSS exactly. An `image` backdrop is left for the admin phase.
   - `lightVariant` keeps the default theme's old light/dark album setting working.
   - Per-frame `label`, `colors` and `tagline` already work (pulled forward from phase 2).
   - Still keyed on the existing `customization` plan feature: paid themes need Premium/Pro, as before.
2. **Richer themes (done):** 12 curated fonts, `dots` and `gradient` backdrops, corner radius and
   button shape, gallery layout (masonry / grid / polaroid), gap and names, camera shutter, default
   collage filter. The five paid themes use them, and two new themes were added (Garden Romance,
   Retro Night). Notes:
   - Fonts are next/font variables named `--ff-<key>`, which a theme never overrides; the app's
     `--font-heading` / `--font-body` tokens point at them, so there's no variable cycle.
   - The default Snap2Snap theme leaves every new setting out and looks exactly as before.
   - The collage editor's own chrome (dark panel, title) stays the same in every theme.
   - The optional `overlay` colour is not built; tile captions keep their dark gradient.
3. **Creation flow (done):** any published theme can be picked in the new-event dialog and in event
   settings, on any plan. The dialog preselects the first theme whose `suggestedFor` matches the
   event type, until the organizer picks one. Paid themes carry a Premium badge and a note: guests
   see them once the event is on Premium or Pro (Snap2Snap until then). The API only checks that the
   theme exists and is published; `resolveEventTheme` applies the plan rule on every guest request.
4. **Admin page (done):** `/admin/themes` lists every theme (preview, plan, status, source, events
   using it). A JSON editor validates as you type (syntax locally, every theme rule via
   `POST /admin/themes/validate`) beside a live preview of the guest page and frames. Custom themes
   can be created, duplicated, edited (each save is a new version), exported and deleted (only
   when no event uses them); built-in themes are read-only there but can be published or hidden.
   Statuses: draft (admin only), published (offered), hidden (no longer offered; events that use it
   keep it). Organizer-made themes stay out of scope for now.
5. **Image frames (done):** a frame can be a designed PNG (Canva, Figma…) with a transparent window
   for the photos: `{ "style": "image", "label", "images": { "story" | "post" | "square": { "src",
   "area" } }, "background"?, "text"? }`. Notes:
   - `src` is a file shipped with the web app (`/theme-frames/<name>.png`) or an upload
     (`theme-assets/<uuid>.png`). Uploads are stored in R2; the API sends signed links alongside the
     theme (`themeImages` on the guest event, `imageUrls` in admin), never inside the definition.
   - `POST /admin/themes/assets` takes a raw PNG (≤ 5 MB), checks it is 9:16, 4:5 or 1:1 and has a
     see-through window, finds that window automatically and re-encodes it at 1080 px wide. The
     admin editor's **Upload frame image** button adds the result to the JSON.
   - The event name and date are printed by the app (`text`: position, colour, size, font), so one
     frame works for every event. A frame only appears for the sizes it has an image for; choosing
     it switches to one of those sizes.
   - Elegant now starts with a bundled example, **Golden arch**, in all three sizes.

Each phase ships on its own, with tests (schema validation, contrast rules, theme resolution per
plan, sync idempotency) and before/after screenshots of every guest screen.

## Decisions and open questions

1. Frames: built-in styles + settings, plus uploaded PNG frames (both done).
2. Plans: per-theme `tier`, any theme can be picked at creation and paid ones apply once the event is
   Premium/Pro (decided; phase 3).
3. Open: should organizers ever create their own theme (e.g. Pro: own colours on top of a theme), or is
   that admin-only?

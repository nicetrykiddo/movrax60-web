# movrax60

The [implementation plan](design/plan.md) maps the route, camera, assets and verification steps. One Three.js canvas carries the mascot and standard through the citadel. Scroll in either direction or use the navigation to reach a section. The roster and competition archive are also available in the server-rendered HTML.

## Run locally

```sh
npm ci
npm run dev
```

Use `npm run build` and `npm start` for the production build. The repository uses the Vercel Next.js preset. Run `npm test` for the browser checks with Google Chrome installed.

## Edit the design and content

### Chapters

[chapters.json](chapters.json) controls the order, labels, destinations, camera positions and audio choices. Each `id` identifies a section in [app/page.tsx](app/page.tsx). The header and footer derive their links from this list. Keep `identity` first and at least one section after it. Positions along the bridge decrease from 11 at the flag to -58 at the terrace.

To remove a chapter from the scroll, remove its entry. Its standalone route stays available. To insert a text section, add an entry to `chapters.json` with a unique `id`, a `label` for the heading, a `text` string, `href`, `z` and `sound`. For custom layouts, put the JSX under its ID in `sections` in `app/page.tsx` instead of setting `text`. For a section without a standalone page, use `/#` followed by its ID as the destination. Choose `homeAudio`, `membersAudio` or `resultsAudio`. The camera interpolates the path between neighboring entries. The tracker measures the rendered section heights, so adding members or results requires no new scroll positions.

### Content

- Click or tap the wizard on the flag to reveal the rotatable crest. Rebuild the asset with `PIN_EXPORT=/tmp/movrax60-crest.glb PIN_OUT=/tmp/movrax60-pin blender -b -t 4 --python art/pin/render.py`, then run `npx gltfpack -i /tmp/movrax60-crest.glb -o public/models/crest.glb -cc -kn -kv`.
- Edit `records.json` for results, member details, and contacts. Add URLs to enable the Telegram, Discord, and email links. The spotlight supplies the featured Hack The Box result. Keep other Hack The Box competitions in `htb.competitions` and practice, playgrounds and after parties in `htb.sessions`. Omit missing years and scores. The archive records team finishes.

### Add a member

Add an object to the `members` array in `records.json`. For a local photo, put the file in `public/members/` and use its site-relative URL.

```json
{
  "name": "Vera Tide",
  "bio": "I enjoy reversing challenges.",
  "image": "/members/vera-tide.webp"
}
```

Use `handle` by itself to display a handle, or add it alongside `name` to keep the profile URL stable if the display name changes. Give members distinct handles if their names would produce the same URL. Omit `image` to use a material close-up. The `profile` field can point to the member’s CTFtime page.

To update your own card, find your exact handle in [profiles.json](profiles.json). Fill in `name`, `bio`, `avatar` or `specialities` as needed. Use a local path or a full HTTPS URL for your avatar. Paste full HTTPS addresses into `links`. You can add any label, such as `"Writeups": "https://example.org/posts"`. Blank links stay hidden. A blank biography uses the roster biography or focus. Add a matching entry here for each new handle. These edits appear after the next deployment, including when the roster is managed through the admin panel.

Scrolling works with wheel, trackpad and touch. Grab the silk and drag up to pull it toward you or down to push it away. Drag toward the fixed edge to fold it inward. On touch, hold the cloth briefly before dragging up or down. The roster supports direct links, native scrolling and arrow keys. Reduced motion holds the cloth still and moves directly between chapter views. Sound is opt-in and changes with the route.

## Scene assets

- `world/keep.ts` builds the bridge and towers. `world/range.ts` generates terrain, sky and moving clouds. `world/hall.ts` assembles the environment and updates the camera.
- `cloth-response.ts` handles the cloth solver. `world/light.ts` shades the fabric and `textile.ts` handles pointer input, animation and GPU resource cleanup. The opening still is a fallback during loading or when WebGL is unavailable.
- The flag assets are already built. To regenerate them with Blender, gltfpack and ImageMagick, run the following from the repository root. The script writes intermediate files in `/tmp`.

```sh
blender -b art/textile/standard.blend -t 6 --python-exit-code 1 -P art/textile/silk.py
npx gltfpack -i /tmp/silk.glb -o public/models/silk.glb -cc -kn -kv -vpf -vp 16 -vtf -vt 16 -vn 12
magick /tmp/combined.png -quality 89 -define webp:method=5 public/silk/light.webp
magick /tmp/normal.png -resize 2560 -quality 82 public/silk/normal.webp
```

### Rebuild the architecture

Edit the shared stone, bronze, glass and lighting in `art/keep/bay.py`. The default build unwraps a single arch and bakes light with neighboring arches present. The tower has its own lower-resolution atlas for distant views. Rebuild only the model you changed, or both after a material change.

```sh
blender -b -t 6 --python-exit-code 1 -P art/keep/bay.py
npx gltfpack -i /tmp/arcade.glb -o public/models/arcade.glb -cc -vpf -vp 16 -vtf -vt 16 -vn 12 -kn -kv
magick /tmp/bay-COMBINED.png -quality 92 public/keep/stone.webp
magick /tmp/bay-NORMAL.png -resize 1536 -quality 83 public/keep/relief.webp
magick /tmp/bay-ROUGHNESS.png -resize 1024 -quality 86 public/keep/rough.webp

ASSET=tower SIZE=1536 SPP=20 blender -b -t 6 --python-exit-code 1 -P art/keep/bay.py
npx gltfpack -i /tmp/tower.glb -o public/models/tower.glb -cc -kv -kn -vpf -vtf -vt 16 -vp 16 -vn 12 -si 0.5
magick /tmp/tower-COMBINED.png -quality 88 public/keep/tower.webp
```

Keep `-kv` so the UV coordinates survive compression. The browser loads the textures separately. Run `npx playwright test tests/chapters.spec.ts` after packing. In the preview, check the lamp reflections as the camera moves through the first arch.

### Rebuild the terrain and stone

Run these from the repository root with Python, NumPy, SciPy and Pillow installed.

```sh
python3 art/keep/range.py
python3 art/keep/slate.py
```

The first script builds an elevation grid and bakes the sky exposure, direct light and snow coverage into the red, green and blue channels of `strata.webp`. Keep `ridge.bin` and the surface map together. The grid has 513 columns and 257 rows of signed little-endian 16-bit elevations scaled by 512. Adjust the height scale and shoreline in `range.py`, then inspect the terrain from the last arch and the terrace. The second script generates a repeating map of stone slopes and mineral variation for `world/arcade.ts`.

`world/wind.ts` exposes wind speed for the cloth and integrated displacement for the trees, mist, cloud cover and flurries. Keep these functions in sync when editing the gusts.

### Credits

The mountain mesh adapts elevations near Denali from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) accessed on 2026-12-20. United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736. [Data attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

- The crest's metal finish uses [Scratches 005, ambientCG](https://ambientcg.com/view?id=Scratches005), released under CC0.
- The paper grain uses [Grey Plaster 02, Poly Haven](https://polyhaven.com/a/grey_plaster_02), released under CC0.
- Projector from the previous design by [Jeremy Yap](https://unsplash.com/photos/J39X2xX_8CQ).
- Rain on glass, used in the roster, by [Christian Ladewig](https://unsplash.com/photos/ckyhWjWa3kU).
- Salinas Grandes from the previous design by [Mauro Mathys](https://unsplash.com/photos/Ck1TvNjEBUQ).

The Unsplash photographs are distributed under the [Unsplash License](https://unsplash.com/license). Desktop and mobile crops are served locally.

## Site administration

Open `/admin/` to manage the team, roster, competition archive, featured results, spotlight, field note, contact links, media paths, soundtracks, and per-page search metadata. Edits across sections form one draft. **Publish changes** validates and saves them together. Other visitors see the published version on their next page load. Concurrent editors receive a conflict message if their starting version is stale.

Set `ADMIN_PASSWORD` to a long, randomly generated secret in the server environment (or in `.env.local` locally). Restart the app after changing it. Changing the password invalidates existing sessions. Production sessions use HTTPS cookies.

On a persistent Node server, published revisions are stored in `.site-content/`. Set `CONTENT_DIRECTORY` to a persistent volume when running in a container. On Vercel, configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` with write access. Use separate databases or set `CONTENT_REDIS_KEY` for preview and production environments. Until the first publish, the site uses the bundled records and defaults.

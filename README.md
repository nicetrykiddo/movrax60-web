# movrax60

Scroll through a single Three.js scene from the embroidered flag to the roster, mechanical lock, field book and contact page. Scroll back to reverse the camera movement. The five marks at the bottom left jump to individual chapters. The lock opens as you scroll.

Select a medallion to open a player profile. Select the lock for the results archive or the book for the field notes. Each object has an equivalent text link. Back to journey returns to the matching chapter.

## Run locally

```sh
npm ci
npm run dev
```

Use `npm run build` and `npm start` for the production build. The repository uses the Vercel Next.js preset. Run `npm test` for the browser checks with Google Chrome installed.

## Edit the design and content

- Edit the chapter order and scroll positions in `flag-track.ts`. Camera positions and framing live in `world/hall.ts`. The desktop and portrait layouts share the same 3D models.
- Open `art/textile/standard.blend` for the Blender rig. Run `blender -b -t 4 --python art/textile/weave.py` to regenerate it and export `public/models/standard.glb`. The model export includes a shared cloth binding for the silk, stitching, and fringe. `cloth-response.ts` simulates the cloth around the fixed hoist edge. `textile.ts` handles lighting, rendering, and pointer input, and `world/hall.ts` defines the camera path.
- Click or tap the wizard on the flag to reveal the rotatable crest. Rebuild the asset with `PIN_EXPORT=/tmp/movrax60-crest.glb PIN_OUT=/tmp/movrax60-pin blender -b -t 4 --python art/pin/render.py`, then run `npx gltfpack -i /tmp/movrax60-crest.glb -o public/models/crest.glb -cc -kn -kv`.
- Edit `records.json` for results, member details, and contacts. Add URLs to enable the Telegram, Discord, and email links. The Hack The Box placement is player-reported.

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

Scrolling works with wheel, trackpad and touch. Grab the silk and drag up to pull it toward you or down to push it away. Drag toward the fixed edge to fold it inward. On touch, hold the cloth briefly before dragging up or down. The roster supports direct links, native scrolling and arrow keys. Reduced motion holds the cloth at a stable pose and disables the Results camera movement. Sound is opt-in and changes with the route.

## Scene assets

- The hall, cables, medallions, lock and pages are generated in `world/`. The home page uses a still flag while the 3D scene loads or if WebGL is unavailable.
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

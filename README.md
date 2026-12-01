# movrax60

Home opens on a live Three.js flag hung against black satin. The camera tracks the silk as a gust carries the shot into Contact. Scroll eases into either resting shot when the gesture ends. GSAP handles the exposure and camera timing, and Lenis smooths wheel scrolling. CTF Results screens three featured placements before the complete filterable table. Members shows the roster as film mounts on a light table. Field Notes opens with the Salt Crown recap.

## Run locally

```sh
npm ci
npm run dev
```

Use `npm run build` and `npm start` for the production build. The repository uses the Vercel Next.js preset. Run `npm test` for the browser checks with Google Chrome installed.

## Edit the design and content

- Open `design/movrax60-after-the-last-showing.fig` in OpenPencil for the editable desktop and portrait storyboard, from the shutter opening to the other routes.
- Open `art/textile/standard.blend` for the Blender rig. Run `blender -b -t 4 --python art/textile/weave.py` to regenerate it and export `public/models/standard.glb`. The model export includes a shared cloth binding for the silk, stitching, and fringe. `cloth-response.ts` simulates the cloth around the fixed hoist edge. `textile.ts` handles lighting, rendering, and pointer input, and `flag-track.ts` defines the camera path.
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

Scrolling works with wheel, trackpad and touch. Grab the silk and drag up to pull it toward you or down to push it away. Drag toward the fixed edge to fold it inward. On touch, hold the cloth briefly before dragging up or down. The roster supports direct links, native scrolling and arrow keys. Reduced motion holds the cloth at a stable pose and disables the Results camera movement. Sound is opt-in and changes with the route.

## Scene photography

- The Home backdrop is a generated satin plate. The flag, hoist, and moving optical effects are rendered live.
- The crest's metal finish uses [Scratches 005, ambientCG](https://ambientcg.com/view?id=Scratches005), released under CC0.
- The paper grain uses [Grey Plaster 02, Poly Haven](https://polyhaven.com/a/grey_plaster_02), released under CC0.
- Projector by [Jeremy Yap](https://unsplash.com/photos/J39X2xX_8CQ).
- Rain on glass, used in the roster, by [Christian Ladewig](https://unsplash.com/photos/ckyhWjWa3kU).
- Salinas Grandes by [Mauro Mathys](https://unsplash.com/photos/Ck1TvNjEBUQ). The salt landscape illustrates the edition title.

The Unsplash photographs are distributed under the [Unsplash License](https://unsplash.com/license). Desktop and mobile crops are served locally.

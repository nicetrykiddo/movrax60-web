# movrax60

One scroll-controlled journey through a citadel above the clouds. The wizard and the embroidered flag belong to movrax60. The story follows the team, and competition names appear with their results.

## Storyboard

1. **The standard** — A familiar cream wizard faces the camera on broken slate, holding the red silk beside a distant keep. Set the lowercase name above the flag. Cool light outlines the silhouette, amber light rises through the stone and wind moves the grass and cloth.
2. **The assembly** — As the camera advances, one gold wisp for each member rises from the rock. Follow the lights over the clouds toward the sealed gate. The roster appears over the moving scene. Hover, focus or touch on a player brightens that player's light.
3. **The crossing** — The lights draw together at the gate. Both leaves swing inward and the camera passes between them. A pool of warm light reveals the ranked finishes inside the arcade. Keep the scores legible in either direction.
4. **The signal** — Travel through the final arch into open sky. The lights return to the same standard on the far side. Place the contact links against the dark side of the view. Reversing the scroll reverses the sequence.

## Starting or resuming work

- Start in the project root on `main`. Review `git status --short` and `git diff` before editing. Preserve local artwork and unfinished changes.
- For a fresh checkout, install dependencies with `npm ci` and run `npm run dev`. Open the address printed by Next.js. Use an existing preview when one is already running.
- The four anchors are defined in `chapters.json`. The cloth solver, crest interaction, shaders, packed models and team data are available in the repository.
- The crag, city and gate have separate scene modules. Check their imports and calls in `world/hall.ts` to establish which parts are actually visible.
- Treat the mascot, wisp paths, cloud sea, camera timing and cross-route integration as work to verify in the assembled scene. A file on disk alone cannot confirm a working shot.
- Begin with the first failed checkpoint below. If the opening still shows the skiff or river, resume at stage 3 after checking the first two stages.

## Shot coordinates

Use continuous chapter progress `p`. Each integer corresponds to a chapter anchor. The camera travels toward decreasing world Z.

| Shot | Home anchor | p | Camera Z | Checkpoint |
| --- | --- | --- | --- | --- |
| Standard | `/#identity` | 0 | 11 | Entire wizard, grip, silk, name and team identity are legible |
| Assembly | `/#members` | 1 | -5 | Each roster entry has a wisp and the closed gate is ahead |
| Crossing | `/#featured` | 2 | -34 | Camera is inside the arcade and all visible scores can be read |
| Signal | `/#contact` | 3 | -58 | Last arch clears the view and the lights meet the standard |

## Build order

### 1. Content and navigation

- Render a semantic section for each stop in `app/page.tsx`. Keep IDs, the mobile menu, header anchors and footer destinations in sync through `flag-track.ts` and `app/header.tsx`.
- Use lowercase movrax60 throughout, including `app/masthead.tsx`, accessible names, browser titles and CSS text transforms. Keep event promotion, instructions and story copy out of the opening.
- Read bundled team data and contacts from `records.json` through `app/admin/storage.ts`. Check the published snapshot when local content differs from the JSON.
- Merge member detail and portfolio links from `profiles.json` by handle in `app/members/roster.ts`. Omit blank links and individual member rankings. Keep full profiles reachable through `/members/#<id>`.
- In `app/results.tsx`, filter team finishes to ranks 1–50, sort best first and take at most ten. Preserve every team placement and separate sessions in the full archive at `/results/#all-results`.
- Keep The Salt Crown as an event and Global Ynov as a team result with no solo label. Redirect `/field-notes/` to `/results/`. Use `nicetrykiddo@movrax60.com` for email.
- **Checkpoint** — With JavaScript disabled, scroll through all four sections, open a profile, reach the archive and inspect the contact links.

### 2. Scene lifecycle and camera

- Once section heights are available, use `position()` from `flag-track.ts` to measure progress. Recalculate after resizing, orientation changes, font loading and route changes.
- Keep a single Three.js canvas mounted through `app/client.tsx` and `mountTextile()` in `textile.ts`. Put scene assembly and camera transforms in `world/hall.ts`.
- Drive the camera, wisp paths, doors and chapter indicators from the same progress. Use elapsed seconds for ambient motion. Restore a bookmarked position before the first visible frame.
- Use `app/route-motion.tsx` for Lenis wheel smoothing. Let vertical touch swipes scroll naturally. Keep headings stable while reading tall sections and clear them during long camera moves.
- **Checkpoint** — Jump to each anchor, refresh, scroll both ways and navigate to a member and back. Verify the canvas persists and the chapter matches the URL.

### 3. Wizard and standard

- Start with `public/scenes/team-logo.webp`. Preserve the original cream cartoon mascot, silhouette, pose, proportions, colors and expression exactly. Add only depth and lighting. Leave its clothes and accessories unchanged.
- In `world/mage.ts`, face the wizard toward the camera. Set the local feet at the origin, height to 2.45 units and right-hand grip at `(1.26, 2.18, 0)`. Align the bare vertical pole through this grip.
- Parent the wizard, pole and flag under one transform in `world/hall.ts`. Keep this assembly available for the return shot. Remove the old boat and river from the active scene.
- Decode `public/models/silk.glb` with Meshopt. Keep the original red silk, stitched logo, UV layout and fixed hoist. Load `public/silk/light.webp` and `public/silk/normal.webp` for the weave.
- Pass the cloth grid through `cloth-response.ts` and `world/light.ts`. Transform world rays into the moving flag's local frame before testing the cloth. Recompute the inverse matrix after every rig movement.
- Seat the feet on `world/crag.ts` at local ground level. Check the contact shadow, wet slate, amber seams, loose shards and windblown grass against the silhouette.
- **Checkpoint** — Compare the front view directly to the source logo at desktop and phone sizes. Inspect both sides of the cloth and confirm the grip remains on the pole when dragging and releasing.

### 4. Sky, city and atmosphere

- Use the camera from stage 2 to frame the skyline. In `world/range.ts`, build a moving sky and cloud sea at different depths, leaving room for the name and near silhouette.
- Load `public/keep/ridge.bin` and `public/keep/strata.webp` together for the terrain. Layer the spires and lit windows from `world/city.ts` behind the flight path.
- Use `world/weather.ts` for light and precipitation transitions and `world/wind.ts` for shared gust timing. Keep the moving clouds, cloth and vegetation in the same apparent wind.
- In `world/veil.ts`, add near-lens embers and touch-driven motion. Keep fine gold accents and edge shading in `app/world.css` below sharp HTML labels and controls.
- **Checkpoint** — Move halfway between shots and compare near, middle and distant movement. Check the skyline for holes, hard fog boundaries, repeated silhouettes and geometry crossing the camera.

### 5. Roster lights

- Use the rendered roster from stage 1 and the camera from stage 2. Pass the actual player count from `app/page.tsx` and the row order from `app/lineup.tsx` into `world/lights.ts`.
- Create one wisp per member. Give each a stable path from the rock to the gate, through the arcade and back to the flag. Use the same path samples for forward and reverse travel.
- Bind hover, keyboard focus and touch on each player row to the corresponding wisp. Restore the group on leave, blur or touch cancellation. Keep member links clickable.
- Keep trails behind type, taper their brightness with distance and ensure a direct jump reconstructs the same formation. Handle empty and expanded rosters.
- **Checkpoint** — Count lights against the actual roster and focus the first, middle and last members. Reverse mid-flight and check for stale trails or a sudden reset.

### 6. Gate, arcade and return

- Install `gate(scene)` from `world/gate.ts` at Z -26. Its leaves meet at X 0 with hinges at X ±3.59. The arch rises from Y 4.75 to about 8.3.
- Feed the returned function an opening fraction and elapsed seconds. Use `THREE.MathUtils.smoothstep(p, 1.34, 1.62)` to swing inward to 90 degrees before the camera reaches the threshold.
- Fit `public/models/arcade.glb` through `world/arcade.ts`. Bind `stone.webp`, `relief.webp`, `rough.webp` and `slate.webp` from `public/keep/`. Keep shared geometry and textures across bays.
- Check lamp spill, warm door seams, bronze reflections and the transition from cool exterior to warm interior. Keep the results table readable through the full hold.
- As the final arch clears, bring the existing standard into the far view and converge all wisps on it. Place the CTFtime and email links in clear space beside it.
- **Checkpoint** — Inspect progress 1.33, 1.48, 1.63, 2 and 3, then reverse. Check both hinges, camera clearance, timing of the lights and continuity of the final reveal.

### 7. Interaction and resilience

- Keep direct silk dragging in `flag-grip.ts`. A tap on the stitched wizard opens the crest via `crest-inspection.ts` and `crest-dissolve.ts`. Load `public/models/crest.glb` on demand and restore focus on close.
- Let horizontal drags outside interactive controls adjust the view with a damped return. Cancel on vertical movement, lost focus or pointer cancellation. Preserve pinch zoom and ordinary link activation.
- Keep atmosphere controls in `app/conditions.tsx`, playback in `app/playback.tsx` and tactile feedback in `app/press.ts`. Request audio only after sound is enabled.
- Freeze ambient time on pause. Respect reduced motion across the camera, CSS, cloth and particles. Stop drawing hidden views and dispose of textures, simulations, listeners and frame callbacks on teardown.
- **Checkpoint** — Test touch swipes across cloth, keyboard navigation, Escape, weather changes, mute, pause and resume. Block the model request and disable WebGL separately. Keep every destination usable.

## Asset recovery

- Use the packed local assets first. The asset recipes in `README.md` cover Blender exports, gltfpack compression, texture conversion and source credits.
- For damaged cloth assets, rebuild from `art/textile/standard.blend` and `art/textile/silk.py`. Preserve the mesh name, UVs and normals. Use `art/pin/render.py` for the inspectable crest.
- Rebuild the arcade and tower with `art/keep/bay.py`. Regenerate terrain and slate with `art/keep/range.py` and `art/keep/slate.py`. Keep each baked map with its matching mesh.
- After repacking, run the chapter tests below and inspect the actual surface under moving light.

## Verification and handoff

1. Run `npx tsc --noEmit` and `npm run build`. Resolve errors before testing the production bundle.
2. With Google Chrome installed and port 4173 free, run `npx playwright test tests/chapters.spec.ts tests/cloth.spec.ts` followed by `npx playwright test tests/team.spec.ts tests/history.spec.ts`. Keep the build stable during both runs.
3. Capture all four anchors and the half-open gate at 1440 × 900 and 390 × 844. Also check a 320-pixel viewport. Inspect heading clearance, cropped characters, horizontal overflow, table alignment and link targets.
4. Test rapid direction changes, deep links, browser history and a full pass without clicking. Record any shader errors, failed requests, dropped frames and the device used. Measure motion on a hardware-accelerated device before claiming a frame rate.
5. Keep changes in small commits on `main`. Record the last verified stage, commit, viewport, failing check and next action when pausing. Update this plan when the direction changes.

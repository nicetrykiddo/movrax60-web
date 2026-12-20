# movrax60

## Direction

Build a compact international CTF team site. A visitor can find the results, team members and contact details by ordinary scrolling. Keep the cream mascot and lowercase wordmark. Use near-black charcoal, off-white text, restrained warm accents and thin separators. Leave out the film sequence, sound, fullscreen controls and scroll effects.

## Routes and ownership

1. In `app/layout.tsx` and `app/header.tsx`, share a small header with a home link and visible links to results, members and contact. Use native anchors so links work without hydration. Keep the admin interface separate.
2. In `app/page.tsx`, retain organization metadata and render a short introduction with the team name, international CTF identity and CTFtime link. Keep the team email accessible from the page. Show available point totals on wide screens and keep full details in the archive. Use `#identity`, `#featured`, `#members` and `#contact` for existing bookmarks.
3. Put ranked finishes next to the roster when space permits. Stack the two on narrow screens. Use the same page width, typography and spacing on the detail routes. Avoid nested scrolling and hidden content.
4. Keep `/results/` and `/results/#all-results` as the complete searchable archive. Use `app/results.tsx` for data and `app/results/table.tsx` for filters. Rank 1–50 qualifies for the homepage, ordered best first with ten entries maximum. Preserve the HTB sessions and unlabelled Global Ynov placement. Keep the old field notes redirect.
5. In `app/members/page.tsx`, use directly addressable profile rows. Keep the existing player IDs from `app/members/roster.ts`, custom photos, team captain, specialties, bios and links. Generate a symmetric pixel portrait from the stable player ID in `app/avatar.tsx` when a player has no uploaded photo. No individual scores or placeholder photos.
6. Keep `records.json` and the admin snapshot as team data. Use `profiles.json` for per-handle changes. Skip empty or invalid links. The current email is nicetrykiddo@movrax60.com.

## Three.js

Use only the existing cream mascot geometry in `world/mage.ts`. Mount the renderer inside the introduction, with a transparent background and fixed-size container. Load it after the main HTML and show the original logo until the first successful draw. A small tilt follows the pointer or touch, then settles. Cap the pixel ratio. Stop rendering offscreen, in a hidden tab and at rest. Dispose GPU resources on unmount. Respect reduced motion and fall back to the logo when WebGL is unavailable. Keep all other routes free of 3D initialization.

## Verification and handoff

- Run `npm ci`, `npx tsc --noEmit` and `npm run build`. Use `npm start -- --hostname 127.0.0.1 --port 3001` for local production preview.
- Check desktop and 320–390 px layouts, keyboard focus, ordinary scrolling, hash navigation, the search and year filters, and profile links. Confirm all names and ranks can be read without JavaScript.
- Inspect network requests on a fresh visit. No landscape meshes, baked textures, audio, camera scripts or animation framework should load. Check the mascot under WebGL, reduced motion and no WebGL.
- Run Playwright against the production build. Keep each independently working change in a small commit on main and push it. Update this plan if the design or route contracts change.

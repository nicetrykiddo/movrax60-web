# movrax60

One scroll-controlled journey through a citadel above the clouds. The wizard and the embroidered flag belong to movrax60. The story follows the team, and competition names appear with their results.

## Storyboard

1. The standard. Start behind the wizard on broken slate facing a distant keep. Frame the lowercase name above the red silk. Light the silhouette from the sky, with amber light from the rocks. Wind passes through the hat, cape, grass and cloth. Keep the existing logo colors.
2. The assembly. As the camera advances, the standard lifts and one gold light for each member rises from the rock. Follow the lights toward the sealed gate. The roster appears over the moving scene. Hover, keyboard focus or touch on a player brightens that player's light.
3. The crossing. The lights draw together at the gate. The two leaves open and the camera passes between them. A pool of warm light reveals the ranked finishes inside the arcade. Keep the scores legible in either direction.
4. The signal. Travel out through the arches into open sky. The lights return to the standard on the far side. Place the contact links against the dark side of the view. Reversing the scroll reverses the sequence.

## Camera and interaction

- Use one persistent Three.js scene. Derive camera travel and staging from the same scroll position. Hold text while it can be read and clear it during the long camera moves. Keep HTML targets for bookmarks, tab navigation and the mobile menu.
- Place moving mist and architecture at different depths. Use near-lens embers, passing particles and fine gold accents over the scene. Keep type sharp and controls unobstructed.
- Drag the cloth or tap its stitched wizard. Use horizontal movement elsewhere to look around, keep vertical swipes native, and respond to pointer movement and touch with light. Keep sound opt-in with tactile hover and press cues.
- Keep atmosphere controls, pause and reduced motion. Stop rendering hidden views. Preserve the roster, results and links without WebGL or JavaScript.

## Content

- Use lowercase movrax60 throughout. Keep the masthead free of individual event promotion, instructions and story copy.
- Read the team and contacts from records.json and member links from profiles.json. Use the actual roster count for lights. Show at most ten team finishes ranked 1–50, best first. Keep the complete archive and member profiles accessible by direct link.
- Retire the empty Field notes template. Redirect its old URL to the competition archive. Keep The Salt Crown as an event and preserve Global Ynov in the team results without a solo label.

## Verification

- Inspect the opening, transitions, gate and final view on desktop and portrait screens. Check for clipped geometry, disappearing objects, overlapping text and horizontal overflow.
- Verify reverse scroll, hash links, touch scrolling, cloth dragging, focus, weather, pause, sound, fallbacks and navigation across routes. Run the production build, type checks and browser suite.
- Keep changes in small commits on main. Update this file when the direction changes.

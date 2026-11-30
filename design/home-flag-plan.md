# movrax60 landing page

## What the visitor sees

Home opens on the red team flag from `cf7ba9d`. Its mascot is sewn into the front and five circular marks run along the lower hem. A visitor can open CTF Results or Members immediately. Scrolling takes a closer look at the embroidery, rounds the free edge to the team label, then pulls back for Contact. One flag and one camera carry the whole visit.

## Camera and content

The positions below use the original camera clock. One full lap is 1.25 units. The four text sections have their own anchors. All five hem marks share the same “Follow the fold” text.

| Camera position | Framing | Copy and action |
| --- | --- | --- |
| 0 | Full front, crest and all five marks in frame. On desktop the flag sits to the right. On mobile it sits above the title. | **movrax60**, International CTF team. CTF Results opens `/results/`, Members opens `/members/`, Follow the mascot goes to `#weave`. |
| 0.16 | Track down the fabric toward the hem. Keep the copy still while the distance closes. | Arrival gives way to The flag at 0.22. Visitors can reverse at any point. |
| 0.26, 0.34, 0.42, 0.50, 0.58 | Follow the diamond, stroke, plus, cross and ring in order. Each is stitched inside its own circle. Light briefly catches the nearest thread. The `#weave` link lands on the middle circle. | **Follow the fold**, Drag the silk to move the folds. Meet the team goes to `#team`. Scrolling through the marks adds zero headings, focus stops or history entries. |
| 0.65–0.79 | Round the free edge while the reverse label comes into view. Direct entry at `#team` lands at 0.79. | **Meet the team**, current roster count and description. Open Members goes directly to `/members/`. |
| 1 | Pull back from the reverse. Keep the cloth beside the contact links. | **Get in touch.** Use the current CTFtime team URL. Show Telegram, Discord and Email exactly as configured. Unconfigured channels remain plain text. |
| 1–1.25 | Continue around to the opening view. The forward and reverse paths meet at the same framing. | Return to the flag goes to `#top`. The shared header keeps Home, CTF Results, Members, Field Notes, Contact and sound. |

## Visual decisions

Use the historical GLB and its embroidery as the shape reference. Preserve the recognizable red cloth, cream mascot and dark facial marks. Check the crest beside the supplied PNG under a neutral key light. Use charcoal and gray for the backdrop, reading area and control chrome. Light on the folds supplies depth. Keep the stitch highlights on the cloth itself. A growing results list has no effect on the number of marks.

Set the existing DM Sans wordmark at the left on desktop, with room below for all three links. On portrait, reserve the lower reading area and keep fingers and text clear of the crest. Check neutral gray separators, consistent link/icon weights, and mobile browser chrome at 320 and 390 px. Use the existing headings and link labels.

## Interaction and recovery

- Wheel and trackpad move the camera continuously in either direction. Keep native momentum and the existing loop. Do not snap at each mark.
- A short horizontal drag on the fabric pulls the picked point. Let a predominantly vertical touch scroll the page. Release on pointer cancellation, browser blur or route departure. Preserve pinch zoom. A mark receives the same fabric interaction as the cloth around it.
- Keyboard users tab straight to actual links. The mark sequence runs from scrolling alone. Keep visible focus, the mobile menu's focus return, normal modified-click behavior and Back navigation.
- A fresh visit shows identity and links immediately. While the model loads, or if WebGL or the GLB fails, show the existing brand fallback on the neutral stage. Mount the scene independently of loading controls.
- Reduced motion uses four steady camera poses, instant anchor navigation and still cloth. Without JavaScript the four text sections stay in document order and links work. Sound stays opt-in.
- Preserve old competition hashes. For example, `/#chronos` still opens the filtered CTF Results page. The five visual marks do not claim those URLs.

## Design and implementation order

1. In the local OpenPencil file, use captures from the historical scene to compose arrival, five hem positions, the reverse and contact at 1440 × 860 and 390 × 844. Keep the UI text, navigation and prototype destinations editable. Link each reading section to its current destination. Put scroll notes outside the visitor frames.
2. Inspect the exports side by side. Check that all five symbols are distinct, the camera moves in the same direction across the hem, text clears the brightest thread, and no logo duplicates or movable text cover the cloth. Iterate the frames against the independent review.
3. In the website pass, restore the model and its five camera targets. Reuse the current four-stop reading and routing logic. Remove dependencies on the floating mascot intro. Keep the renderer mounted only on Home. Start with the current Three.js cloth solver and native scroll. A new animation dependency is unnecessary for this move.
4. Check direct entry, reload, Back, forward/reverse looping with one canvas, rapid change of direction, drag-and-release and vertical touch. Test standard motion, reduced motion, no JavaScript, slow and failed model loads. Verify all landing links, full contents at 320 px, and run the existing route tests for Results, Members and Field Notes.
5. For the website commit, review the diff against current main. Restrict it to Home and the assets or tests it uses. Publish the tested landing restoration as a new commit, preserving the other routes and shared header behavior.

## References reviewed

The public caption for Charles Liu's reel discusses subtle borders, matching icon strokes to text, and viewport sizing on mobile. Apply these to link affordances and the mobile reading area. [Charles Liu's reel](https://www.instagram.com/reel/DgVSDHlSaX2/)

The other caption lists component and animation libraries including Anime.js. Use the existing controls and motion tools for this restoration. [Ben's reel](https://www.instagram.com/reel/DgKmsp3xCkv/)

The reference checks used the published captions. Video playback was unavailable during review.

## Review checks added after critique

- As the focal point moves between two circles, interpolate their local highlights in either direction. Keep their stitching attached to the cloth while dragging.
- After deliberate in-page keyboard navigation, move focus to the destination heading with scroll prevention. Ordinary wheel movement must not steal keyboard focus. Test Back to the original section after opening Members and Results.
- Compare forward and reverse loop endpoints at equal phase before and after a viewport resize. On the same device, run three identical hem sweeps on each version and compare median and 95th-percentile frame times with the historical build. Investigate a regression above 10 percent before shipping.
- Sample the smallest active links against the brightest underlying fold. Require a 4.5 to 1 contrast ratio for normal text, a distinct keyboard focus indicator, and at least 44 CSS pixels of touch height.

# movrax60 motion direction

Planning document, 3 December 2026. This is a shot list and a set of rejection criteria. The next deliverable is an editable OpenPencil study of the opening. The website implementation follows a successful study.

## The cut worth building around

In Marina Budarina’s red koi scene, around 6–9 seconds, the fish passes in front of the headline. Its silhouette explains the depth even with the video paused. In the VIGA reel, around 1–3 seconds, a crane can lift a letter because that particular letter is a construction element. These are two different relationships between type and object. For movrax60, the lettering belongs behind the standard. The embroidered mascot belongs to the silk. Only the latter should deform when the visitor pulls the cloth. [Koi](https://www.instagram.com/reel/Ddj4YmwsnQn/) · [VIGA](https://www.instagram.com/reel/DgQc520O3Wu/)

I reject the local split-font draft. The copper italic digits separate the team name into a word and a suffix. Hovering individual glyphs, stretching all the letters on a cloth drag and adding an illuminated reflection give the eye three responses to the same gesture. A stronger opening can spend those frames on the seam lifting, the ink disappearing behind it and the hem settling.

## First proof in OpenPencil

1. Put two wordmark drawings on the **same actual frame of the flag** at 1440 × 900 and 390 × 844. First try a compact upright sans with blunt terminals and open counters. Compare it with a wider upright drawing with softer joins and a narrower waist in the x. Use lowercase movrax60, a shared baseline, comparable stroke weight and one neutral sampled from the light area of the embroidered mascot. Adjust the x–6 and 6–0 spaces by eye. Keep every letter editable as an outline and the team name as accessible text in the web build.
2. Make three stills for the better drawing. At rest, the whole name reads above the flag. At the crossing, the nearest free fold hides a small part of the lower lettering. At the landing, the featured result has its own clear reading area. Draw the phone crop independently. Keep the crest and the hoist legible with the navigation visible.
3. Play the three positions as a short forward and reverse motion study. View the stills in grayscale, at normal phone size and with the animation paused. Reject a drawing if the 60 looks appended, the 0 reads as another o, or the moving cloth has to obscure a whole letter to sell the depth. The typeface decision remains open until this proof passes.

## Shot list

| Moment | What the visitor sees and does | What ends the shot |
| --- | --- | --- |
| Arrival | The actual first view is available immediately. On a fresh visit the existing drawn mascot can finish as the standard comes into view. The team name sits at the top in one ink. The flag supplies the saturated red. | Any input can take over. A return visit goes directly to the scene. |
| Idle and inspection | The pole holds its position. The free edge catches a gust, a nearby foreground detail responds a beat later and small highlights break on the water. The same light grazes the wordmark. Hover or keyboard focus raises a tiny stitched detail on the mascot. A tap or Enter reveals the crest in place. A deliberate cloth drag loads the fold and release sends one ripple away from the hand. | The cloth settles. Closing the crest returns to the same position. Vertical touch gestures still scroll. |
| Hero to featured result | The opening camera moves far enough for the free hem to pass across the bottom of the title. Use that occlusion as the cut. The result appears in the space the flag leaves. A short wheel or touch gesture settles at a readable stop. | The result is fully readable, with its real score and link. A reverse gesture retraces the same shot. Scrolling onward leaves the scene. |
| CTF Results | Enter the full-size dark projector room. The rank appears as the beam reaches its reading area. A very short registration shift settles once. The event name, score and source remain together. | The next shot is cued by the next result. The archive remains directly reachable. |
| Members | Portraits sit on the light table. Moving near one changes its local reflection. Opening it carries that person’s portrait **and name** into the profile. The new reading position holds still. The same action works with tap and keyboard. | Closing returns focus to that member. Changing members identifies the incoming person early. A long name, missing portrait or another row of people must fit. |
| Field Notes and Contact | The edition enters like a two-line printed title. Let the second line resolve before the eye reaches the report. In the final ravine shot, the near water moves past the distant crest, then the scene holds on the contact links. | The last composition can be left onscreen. Visitors can read, follow a link or return to the flag immediately. |

## How the plan can fail

- **The cut misses the fold.** Today the chapter changes at normalized scroll progress 0.67. The cloth simulation runs on time, so a free-running fringe can arrive at a different height on each visit. In a browser study, project the existing cloth boundary into screen space and sample its relationship to the lettering at several idle phases. Use a reversible camera track and real overlap for the cut. If the contact point wanders too far on either crop, use the stable hoist-side fold as the landmark or reframe before adding effects.
- **The scene eats input.** Give the artwork, navigation and chapter magnet distinct input ownership. Test a small wheel movement, a fast fling, reversal during the snap, a vertical swipe starting on the mascot, tap, Enter, Escape, Back and a direct fragment link. Reject any shot that requires a second gesture just to escape it.
- **The polished shot costs the flag its responsiveness.** Record the published baseline and candidate on the same browser, hardware, viewport and pixel ratio. Compare frame-time traces for idle, sustained drag, crest reveal and scroll while keeping the current textures and cloth geometry identical. Check dropped-frame bursts and the 95th-percentile frame time. If the candidate regresses, remove an extra pass or decorative layer and measure again. Keep the crest model on demand. Emulated phone layout and physical phone performance are separate results.
- **The opening only works with motion.** Check the first still at 320, 390, 768 and 1440 pixels, plus short landscape. Test reduced motion, late scripts and failed WebGL. The semantic heading, navigation and real results need to be readable in each case. The magnet yields to native scrolling for reduced motion.
- **The motion only works in a linear demo.** Compare forward and reverse captures at the same scroll positions. Interrupt the intro and a profile transition halfway through. Verify the accessible name, focus destination and selected member after each interruption. Run the existing browser suite against the production build before publishing.

## Reference ledger

Each row records a visual observation and the decision it informed. The component roundup and design portfolio are sources for exploration. The moving shots supply the timing and staging references.

| Reel | Observation | Decision for movrax60 |
| --- | --- | --- |
| [Frontend toolkit roundup](https://www.instagram.com/reel/DgKmsp3xCkv/) | A succession of galleries, layouts, chart demos and motion tools. | Choose the shot first. Use the existing GSAP and Lenis where they support it. |
| [Six fragrances](https://www.instagram.com/reel/DgYSh-GTDDT/) | The centered bottle remains recognizable while the surrounding light and materials change together. | Grade the ravine around the flag. Carry the same light direction through the cut. |
| [Creative digital experiences](https://www.instagram.com/reel/DeNN7FRBNcB/) | Images advance through several depths around a large headline and a central focal point. | Use a near layer, subject and distance. Give the eye one destination. |
| [VIGA construction](https://www.instagram.com/reel/DgQc520O3Wu/) | The crane lifts part of the logo. Later the camera moves through a container and out onto a building site. | Give the crest a material home. Cross a real edge to change scenes. |
| [Velvette](https://www.instagram.com/reel/DgaOIbvIBFa/) | A continuous ribbon of chocolate wraps the scoop and carries it into the finished dessert. | Keep the same flag and fold in view on both sides of the chapter change. |
| [The art of composition](https://www.instagram.com/reel/De8cSIFM8sH/) | Several shots place one figure inside a tunnel, opening or pool of light. | Reserve negative space around the mascot and keep the cliff silhouette off its face. |
| [Bachynskyi’s projects](https://www.instagram.com/reel/DgSHrnYOjPF/) | A car, sphere and sculpted face each anchor a different layout and material treatment. | Give the projector room and portrait table their own composition. |
| [Pencil and needle](https://www.instagram.com/reel/DeTlbu_tH5Y/) | The long approach resolves at the almost-touching tips, followed by a change of scale and a new silhouette. | Let the flag crossing the type trigger the cut. Keep the visitor in control of the approach. |
| [Seasons](https://www.instagram.com/reel/DgZTYmzB4i-/) | The same tree and swing persist as summer gives way to autumn and snow. | Keep the geography and pole consistent while the atmosphere changes. |
| [ASCII Christmas tree](https://www.instagram.com/reel/DfoWsojSWA2/) | The tree silhouette resolves before the lights and gifts accumulate. | Establish the silhouette first. Use small details only at close inspection. |
| [Blender ravine](https://www.instagram.com/reel/DfJmUXbOVTn/) | The boat turns against a bright opening, and the water carries that same light into the foreground. | Tie the water reflection and rim light to the same opening. Keep rock texture at a credible scale. |
| [Anime parallax breakdown](https://www.instagram.com/reel/DfLxWfxN31r/) | The hand and bouquet, seated figure and bench hold their spatial relationships as the camera pulls back. | Build the outro in depth. Let a near object cross frame before the distant crest settles. |
| [Particle silhouettes](https://www.instagram.com/reel/DfRfuzqzCeU/) | A horse and flower remain recognizable while their outer contours disperse. | Confine particle breakup to the crest reveal and preserve its core silhouette. |
| [Marina’s interactive projects](https://www.instagram.com/reel/Ddj4YmwsnQn/) | The koi crosses huge pale type on red. Other projects use a different hierarchy for a different subject. | Treat the wordmark and flag as one composition. Use the poster-like overlap sparingly. |
| [Jelly slider](https://www.instagram.com/reel/DeevvT0v1KU/) | The bend follows the contact point, the material stretches and release resolves the gesture. | Put elastic response where the visitor actually grabs the silk. |
| [Odin signature](https://www.instagram.com/reel/De8dftXP_qr/) | One traveling stroke resolves into a complete, legible mark. | Keep a single accent of motion for the opening emblem and give the completed identity time to read. |
| [Portfolio interactions](https://www.instagram.com/reel/Dgdf7OCBXHL/) | At 35–38 seconds the same book lifts out of the row and opens into the page. At 20–24 seconds the edge of a rift carries the viewer into the next scene. | The member portrait and its name stay tied to the chosen entry. The flag supplies the moving edge during the chapter change. |

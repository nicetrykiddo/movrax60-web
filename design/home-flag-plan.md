# movrax60 landing page motion and atmosphere

## Direction

One red flag hangs in a dark textile studio. A narrow source of soft white light hits rough gray plaster on the far right. The cloth and embroidery carry the color. A dark foreground gauze edge and a few lit dust particles give the shot depth when the camera and the visitor are still. The original cream mascot and five sewn circles are visible together on arrival.

The current loop crosses 108° in one short interval late in the scroll. The new move tracks along the front of the flag and keeps every pose between −17° and +32°. At the end, the camera opens out to the same front pose it started in. Keep the screen upright and the current links available without scrolling.

## Scroll path

Percentages refer to a full scroll lap. Use a single continuous, reversible camera path. Let scroll distance drive the motion. A quick swipe may travel farther, with the follow motion easing toward the new position. The page never snaps to the circles.

| Progress | Camera | What the visitor sees |
| --- | --- | --- |
| 0–17% | Start at −17°. Ease forward and down toward the hem. | The full flag, movrax60, International CTF team, CTF Results and Members. The flag is already in view when the links are ready. |
| 23%, 29%, 35%, 41%, 47% | Follow the five hem circles. Yaw moves from −6° to +26° across the whole sweep. | Diamond, stroke, plus, cross, ring. Fiber catches the light near the center of the shot. “Follow the fold” stays in the same place. |
| 47–63% | Ease the close-up out toward the free edge. Reach +32° at the Members pose. | The cloth edge and fringe provide a natural reveal for “Meet the team.” “Open Members” leads to the roster. |
| 63–83% | Pull out while easing from +32° to +14°. Keep Contact usable throughout this passage. | The texture of the studio wall returns. “Get in touch” and the existing links sit in a quiet reading area. |
| 83–100% | Glide from +14° to −17°. Blend into the opening as the view widens. Match position, target, lens, and their derivatives at the loop seam. | The full face comes back into view. The same visible gauze and cloth keep moving across the seam. |

Keep `#identity`, `#weave`, `#team` and `#contact`. The hash for `#weave` still opens on the middle circle. Keep the current Results, Members, Field Notes and Contact destinations. The hem symbols are visual details, and their light response reverses with scroll direction. Keep the existing local cloth drag, native vertical touch scrolling, pinch zoom, and explicit navigation links.

## The scene in layers

| Layer | Material and composition | Idle motion | Scroll and interaction |
| --- | --- | --- | --- |
| Studio wall | Real gray plaster under low grazing light, with soft depth of field. The brightness stays around the flag and on the far right. Reserve the left reading area on desktop and lower reading area on phones. | Very slow variation in the soft light, around 3% over 12–18 seconds. | Small changes in perspective as the camera moves past the wall. The light stays in the same place in the room. |
| Flag | Reuse the Blender flag geometry, original crest colors and stitches. Use the scan to drive yarn normal and roughness while the cloth retains its red dye. Keep cloth thread smaller than visible seam thread and fringe. | Low-amplitude movement at the free edge. The weight of the fringe makes its follow-through slightly slower than nearby fabric. | Local drag creates a fold at the hit point. The camera can move independently of cloth deformation. Shade and stitches follow the cloth. |
| Air | Sparse off-white dust with varied depth, size, and blur inside the light. A close, soft gauze edge at the right or bottom corner reveals that the camera is looking through space. | Drift the lit dust slowly with horizontal and vertical variation. Give the gauze a small separate movement over 10–14 seconds. | Near gauze shifts farther across the screen than distant dust. A drag can briefly stir nearby dust. Keep the foreground clear of text and controls. |
| Interface | Existing navigation, headings, and contact state. A neutral shadow sits behind the copy when it overlaps a bright fold. | Flag, gauze and dust carry the idle motion. | Give links a short underline response and steady focus. Keep overlay layers out of hit testing. |

### Texture sources

- **Wall.** Use the diffuse, normal, and roughness maps from Rob Tuytel’s Grey Plaster 02. The source files are already in the project. [Poly Haven Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02)
- **Cloth and foreground.** Use the Fabric 060 scan for the flag's grain and the defocused gauze. Use the cloth color from the current site and preserve the crest separately. [ambientCG Fabric 060](https://ambientcg.com/view?id=Fabric060)

## Implementation and checks

1. The design file holds desktop and portrait frames, a camera timeline, and a layer breakdown. Each background, flag, near gauze, and dust pass can be inspected separately. Prototype links jump between the real content views. Continuous motion is represented by keyframes.
2. For the website pass, keep the existing Three.js cloth solver, use one render loop and replace the late rotation path. Smooth yaw, target and distance with a shared curve. The camera should respond immediately, with a short settling tail when wheel input stops.
3. Keep the plaster and fabric maps in mipmapped textures. Begin with 1K maps, a small foreground alpha atlas, and one particle draw call. Use fewer visible particles on mobile and pause the scene in hidden tabs. Keep a readable first paint for a slow or failed model load. Reduced motion uses still poses with the same links and disables dust drift and gauze travel.
4. Check all five marks at 1440 and 390 pixels, with an additional 320-pixel overflow check. Run slow wheel scroll, fast touch swipes, reversal at the last mark, a cloth drag, and two laps forward and backward. Compare the wrap at the same phase with overlays enabled. Check the title and links against the brightest fold and verify that all route links and keyboard focus remain usable.

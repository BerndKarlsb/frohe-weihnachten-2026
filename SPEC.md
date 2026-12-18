# Project Specification: Weihnachtsdorf Geschenkesuche (3D Digital Gift Unwrapping)

> **Aktueller Stand:** Das Dorf enthält **14 Geschenke** (13 echte Erinnerungen + 1 persönlicher Gutschein). Die Medien werden bildschirmfüllend im passenden Seitenverhältnis dargestellt; die Bedienleiste bleibt darüber anklickbar. Mama- und Papa-Gutschein sind Hochformat-JPEGs (`1752×2336`). Es gibt keine Hintergrundmusik und keine Spiel-Soundeffekte; **Videos spielen jedoch mit Originalton** und lassen sich pro Video stummschalten (mit Fallback-Taste, falls ein mobiler Browser Autoplay mit Ton blockiert). Der frühere Zähler `Geschenke: X / 11` am oberen Rand wurde entfernt, und die Geschenkboxen im Dorf werden in halber Größe dargestellt. Die Abschnitte zu Hintergrundmusik, HUD-Zähler und quadratischen Gutscheinen unten sind historische Anforderungen und durch diese Änderungen ersetzt.

## 1. Overview & Goal
Build an interactive, cozy, mobile-first **portrait** 3D web game using **Three.js / React Three Fiber** hosted as a static site on **GitHub Pages**.
On Christmas Eve, the user's parents ("Mama" and "Papa") will open this link on their phones without any verbal instructions.
1. They choose **"Für Mama"** or **"Für Papa"** on the landing screen.
2. They spin a miniature snowy Christmas village diorama like a turntable ("Lazy Susan") to find and tap **11 identical hidden red-and-gold gift boxes**.
3. The first **10 boxes** opened (regardless of tap order) are decoy memories containing funny photos **or videos** of varying aspect ratios from this past year, accompanied by a playful German message telling them they opened the wrong present (`Geschenk`) and need to keep searching.
4. The **11th (final) box** opened reveals their real present: a crisp **`1024x1024` gift card image** specific to either Mama or Papa (depending on who was selected on the landing screen), with buttons to download/save the gift card or reset everything back to the landing screen.

**Language Requirement:** 100% of all user-facing UI text MUST be natural German (`Geschenk` / `Geschenke`, never the English word "gift").

---

## 2. Visual Reference Files (CRITICAL — INSPECT BEFORE CODING)
Before writing any scene, lighting, or UI code, **open and inspect the three visual reference images located in the exact same directory as this `SPEC.md` file**:

1. **`ref_landing.jpg` (or `.png`)** — Shows the locked 9:16 portrait framing, background bokeh lights, falling snow, elevated diorama camera angle, and the bottom frosted-glass welcome card (`Frohe Weihnachten`, `Für Mama`, `Für Papa` golden pill buttons).
2. **`ref_turntable_4views.jpg` (or `.png`)** — Shows the 4 perspectives (`0°`, `90°`, `180°`, `270°`) of the circular wooden platter and low-poly snowy village (central decorated Christmas tree, clocktower building, cozy bakery/house with glowing windows and chimney smoke, wooden gazebo, stone bridge over a frozen pond, sleigh, streetlights, fences, cobblestone paths, and identical red gift boxes with gold ribbons tucked around the village).
3. **`ref_wrong_gift_open.jpg` (or `.png`)** — Shows the exact UI and 3D state when a decoy gift box is clicked:
   - Top frosted-glass pill counter: `[Gift Icon] Geschenke: 3 / 11`
   - The clicked red gift box floated to center-screen with its lid popped open at an angle, golden ribbons untied, warm golden glow & sparkles emerging from inside.
   - A clean white-bordered media frame floating out of the box displaying the memory (photo or video).
   - Bottom frosted-glass card with German text and golden **"Weitersuchen"** button. *(Note: Replace the English word "gift" seen in the mockup text with **"Geschenk"** — see exact copy in Section 5).*

Match the warm cozy color palette, frosted-glass (`backdrop-filter: blur(...)`) UI cards, golden gradient pill buttons, warm window lighting, dark winter-blue bokeh background, and low-poly miniature aesthetic from these references as closely as possible.

---

## 3. Viewport & Portrait-Only Constraint
* **Strict Portrait Format (`9:16`):** Do NOT build separate landscape layouts.
* On mobile portrait screens, fill `100dvw` × `100dvh` (`touch-action: none`, `overscroll-behavior: none`, `user-select: none` to prevent iOS Safari pull-to-refresh or rubber-band scrolling).
* If opened on a desktop browser, tablet in landscape, or wide window, constrain the entire app (3D Canvas + UI overlays) inside a centered **`9:16` portrait phone frame** (`height: 100dvh; max-width: calc(100dvh * 9 / 16); margin: 0 auto; position: relative; overflow: hidden; box-shadow: 0 0 60px rgba(0,0,0,0.7);`) over a dark winter background. This guarantees camera framing, FOV, and UI proportions never break on any screen.

---

## 4. Tech Stack & GitHub Pages Compatibility
* **Framework:** Vite + React + TypeScript
* **3D Engine:** `three`, `@react-three/fiber`, `@react-three/drei`
* **Animation:** `gsap` or `@react-spring/three` (for smooth box lift, lid pop, camera zoom, and UI transitions)
* **Post-Processing (Optional/Lightweight):** Subtle bloom on warm windows, tree fairy lights, and gift sparkles (keep mobile FPS smooth at 60fps; cap `dpr={[1, 2]}`).
* **Audio:** Procedural Web Audio API synthesizer (or generated embedded base64/local tiny audio buffers) so there are zero external CDN dependencies that could fail. Unlock `AudioContext` inside the `"Für Mama"` / `"Für Papa"` click handler!
  - Gentle background winter music box loop / ambient chime (with a tiny mute toggle icon `🔊 / 🔇` in the top-right corner during gameplay).
  - Soft chime/rustle when tapping a box.
  - Playful "oops / pop" chime on decoy reveal.
  - Grand celebratory sparkle/fanfare + fireworks audio on the 11th (real) gift reveal.
* **GitHub Pages Routing & Paths:**
  - Set `base: './'` in `vite.config.ts` so the built static bundle works regardless of the GitHub repository subfolder name (`https://<username>.github.io/<repo-name>/`).
  - Reference all media assets using relative paths (`./media/...`) so manual file replacement works effortlessly.

---

## 5. Complete User Flow & German Copy

### State 1: Landing Screen (`LANDING`)
* **3D Background:** The village diorama sits slightly higher in the upper ~62% of the portrait frame (matching `ref_landing`) and auto-rotates slowly (`0.15 rad/s`) while snow particles drift gently. Gift boxes on the diorama are visible, softly pulsing, and **not clickable yet**.
* **Bottom UI Card (Frosted Glass):**
  - Heading: **`Frohe Weihnachten`**
  - Button 1: **`Für Mama`**
  - Button 2: **`Für Papa`**
* **Action on Click:**
  - Store `selectedParent = 'mama' | 'papa'`.
  - Resume/unlock Web Audio Context and start gentle festive ambient audio.
  - Preload that parent's final `1024x1024` gift card image in the background.
  - Smoothly transition camera slightly closer to gameplay framing, fade out the landing card, fade in the top progress pill (`Geschenke: 0 / 11`), and enable turntable rotation + gift clicking.

### State 2: Village Search (`SEARCHING`)
* **Top UI Bar:**
  - Centered frosted-glass pill: **`🎁 Geschenke: X / 11`** (where `X` is number of opened boxes, `0` to `11`, dynamically derived from `config.memories.length + 1`).
  - Small subtle mute/unmute button in top-right corner.
* **Controls (Parent-Proofed):**
  - Horizontal turntable rotation (`OrbitControls` or custom drag handler rotating the diorama group around its Y-axis with smooth damping/inertia).
  - Lock panning (`enablePan = false`).
  - Lock or tightly clamp polar angle (`minPolarAngle = Math.PI / 4.2`, `maxPolarAngle = Math.PI / 3.0`) and zoom (`minDistance`, `maxDistance` tightly clamped or disabled) so parents cannot accidentally lose the village or clip under the platter.
  - **Idle Hint System:** If **8 seconds** pass in `SEARCHING` state without tapping an unopened box:
    1. Send a visible golden sparkle fountain + gentle chime up from one remaining unopened gift box.
    2. If all visible front-facing boxes are already opened and remaining boxes are on the back side of the village, briefly show a subtle pulsing swipe hint (`↔ Dorf drehen`) so they remember to spin the platter. Hide immediately on touch.
* **Hiding Spots & Hitboxes:**
  - Place **11 identical red gift boxes with gold ribbons** around the village matching `ref_turntable_4views` (e.g., inside the gazebo, beside gazebo steps, under the central Christmas tree [x2], in front of the bakery door, behind the bakery chimney side, in the wooden sleigh, by the clocktower entrance, behind the clocktower, beside the stone bridge, and near the frozen pond fence).
  - Attach an **invisible raycast sphere hitbox ~2.2× larger** than each visual gift box so thumb taps register generously without frustrating pixel-hunting, and differentiate a quick tap (`< 10px` pointer movement) from a turntable drag swipe.

### State 3: Opening Animation & Decoy Memory Modal (`OPENING_DECOY` — Boxes 1 to 10)
* **Queue Logic ("Magician's Force"):** Do NOT pre-assign the real gift to a specific 3D box! Maintain an index `openedCount` (`0` initially). The first `N` boxes clicked (`N = memories.length`, default `10`) pull sequentially (or from a shuffled-once list per session—keep sequential by default as listed in config) from the `memories` array.
* **3D Animation (~0.8s):**
  1. Lock turntable controls.
  2. Selected 3D gift box detaches from the diorama and arcs smoothly to the foreground center (`ref_wrong_gift_open`), scaling up while a subtle dark vignette dims the village behind it.
  3. Gold ribbon unties, lid pops upward at a playful jaunty tilt, and warm golden light + sparkle particles burst upward out of the open box.
* **Media Frame Overlay (Photo OR Video with Dynamic Aspect Ratio):**
  - Rises/fades smoothly out of the open box with a clean crisp white Polaroid-style border (`6px–8px` white frame + soft drop shadow).
  - **Mixed Media & Aspect Ratio Support:** Each entry in `memories` can be either an **image** (`.jpg`, `.png`, `.webp`) or a **video** (`.mp4`, `.webm`, `.mov`), and may be **portrait (e.g. 9:16, 3:4), square (1:1), or landscape (16:9, 4:3)**.
  - Render inside a flexible HTML overlay container positioned between the top counter pill and bottom card (`max-width: 88%; max-height: 54dvh; display: flex; align-items: center; justify-content: center;`) where the `<img>` or `<video>` uses `max-width: 100%; max-height: 52dvh; width: auto; height: auto; object-fit: contain;` so **nothing is ever cropped or stretched**.
  - **For Videos:** Autoplay immediately on reveal (`autoPlay`, `playsInline`, `loop`, `controls={false}` plus a subtle tap-to-toggle-sound or unmuted by default since the user already unlocked audio via the landing button—ensure `playsInline` is set for iOS Safari, and pause ambient music slightly/duck volume while a video with audio is playing!). Include a small play/replay or mute badge if helpful.
* **Bottom Frosted-Glass Card:**
  - Text:
    **`Ups, falsches Geschenk aufgemacht.`**
    **`Da musst du wohl weitersuchen!`**
    *(Optional: if a `caption` string is provided in the config for that memory, display it softly above or below in smaller italic text; if empty, omit).*
  - Golden Button: **`Weitersuchen`**
* **Dismissal:**
  - Tapping **`Weitersuchen`** fades out the media overlay, shrinks the opened foreground box away in a puff of snow particles, places a tiny warm glowing golden star/sparkle marker on its original village spot (so parents see where they already searched), increments `Geschenke: X / 11`, restores ambient music volume, and unlocks turntable rotation.

### State 4: Final Gift Reveal (`OPENING_FINAL` — Box 11)
* When the **last remaining unopened box** (`openedCount === memories.length`, i.e., 11th box) is tapped:
  1. Counter updates to **`🎁 Geschenke: 11 / 11`**.
  2. Box floats to center-screen, pauses briefly with an excited shake/shimmer drumroll (`~0.6s`), then pops open with **extra golden confetti particles and miniature festive fireworks** launching above the snowy village in the background!
  3. Out floats the parent-specific **`1024x1024` square gift card image** (`mama` or `papa` based on State 1 selection), displayed crisp and uncropped in a `1:1` square white-bordered frame (`width: 88%; aspect-ratio: 1 / 1; max-height: 52dvh; object-fit: contain;`).
* **Bottom Frosted-Glass Finale Card:**
  - Heading:
    - If Mama: **`Frohe Weihnachten, Mama! 🎄`**
    - If Papa: **`Frohe Weihnachten, Papa! 🎄`**
  - Subtext: **`Du hast dein echtes Geschenk gefunden!`**
  - Primary Golden Button: **`Gutschein speichern`** (Triggers direct download of the full-resolution `1024x1024` image file, or opens clean full-res image save on iOS).
  - Secondary Frosted/Outline Button: **`Nochmal von vorne`** (Resets all game state: closes modal, restores all 11 unopened gift boxes onto the village, resets `openedCount = 0`, clears `selectedParent`, and smoothly transitions right back to **State 1: Landing Screen** with the **`Für Mama`** / **`Für Papa`** buttons).

---

## 6. Easy Manual Media Replacement Architecture (IMPORTANT)
The repository owner will **manually replace all placeholder images, videos, and the two `1024x1024` gift cards later** without wanting to rebuild complex 3D logic.

1. Put all swappable media and their manifest inside **`public/media/`** so files can even be swapped directly inside the built folder or `public/media/` directory without touching TypeScript component code!
2. Load a runtime JSON configuration file **`public/media/config.json`** at startup (`fetch('./media/config.json')`):

```json
{
  "finalGifts": {
    "mama": {
      "image": "./media/final/mama_gutschein_1024.png",
      "downloadFilename": "Weihnachtsgeschenk_Mama.png",
      "title": "Frohe Weihnachten, Mama! 🎄"
    },
    "papa": {
      "image": "./media/final/papa_gutschein_1024.png",
      "downloadFilename": "Weihnachtsgeschenk_Papa.png",
      "title": "Frohe Weihnachten, Papa! 🎄"
    }
  },
  "memories": [
    { "type": "image", "src": "./media/memories/01_portrait.svg" },
    { "type": "video", "src": "./media/memories/02_clip_portrait.mp4" },
    { "type": "image", "src": "./media/memories/03_landscape.svg" },
    { "type": "image", "src": "./media/memories/04_square.svg" },
    { "type": "video", "src": "./media/memories/05_clip_landscape.mp4" },
    { "type": "image", "src": "./media/memories/06_portrait.svg" },
    { "type": "image", "src": "./media/memories/07_landscape.svg" },
    { "type": "video", "src": "./media/memories/08_clip_portrait.mp4" },
    { "type": "image", "src": "./media/memories/09_portrait.svg" },
    { "type": "image", "src": "./media/memories/10_landscape.svg" }
  ]
}
```

3. **Dynamic Box Count:** Support `memories` arrays of up to 10 items (if the owner removes 2 items from `config.json` leaving 8 items, automatically spawn `8 + 1 = 9` gift boxes from the predefined 11 hiding spot coordinates and display `Geschenke: 0 / 9`). Default placeholder setup MUST have **10 memories** (`11` total gift boxes).
4. **Generate Real Working Placeholders Now:**
   - During development, generate **10 distinct, colorful placeholder files** inside `public/media/memories/` covering **both images AND videos** and **different aspect ratios**:
     - Portrait (`9:16` and `3:4`), Landscape (`16:9` and `4:3`), and Square (`1:1`) placeholder images (clean generated PNGs or SVGs labeled clearly like `"Platzhalter #1 (Hochformat Bild)"`, `"Platzhalter #3 (Querformat Bild)"`).
     - At least **3 real playable placeholder `.mp4` or `.webm` short loop videos** (can be generated via a small Node canvas/ffmpeg script during setup or tiny valid synthesized `.webm`/`.mp4` blobs committed to `public/media/memories/`, e.g., one `9:16` portrait video and one `16:9` landscape video) so video playback, aspect-ratio sizing, audio ducking, and `playsInline` mobile behavior are 100% tested and verified out of the box!
   - Generate **2 distinct `1024x1024` placeholder PNG images** in `public/media/final/`:
     - `mama_gutschein_1024.png` (`1024x1024` festive placeholder clearly reading `"MAMA GUTSCHEIN (1024x1024 Platzhalter)"`)
     - `papa_gutschein_1024.png` (`1024x1024` festive placeholder clearly reading `"PAPA GUTSCHEIN (1024x1024 Platzhalter)"`)
   - Write a short section in `README.md` explaining exact steps for the owner to swap in their real photos/videos and edit `public/media/config.json`.

---

## 7. 3D Diorama Visual Checklist (Procedural Low-Poly Quality)
Since external 3D `.glb` assets might be unavailable, construct a genuinely charming, detailed procedural low-poly diorama in Three.js matching `ref_turntable_4views`:
* **Base Platter:** Beveled dark warm wood turntable cylinder (`MeshStandardMaterial` with subtle wood grain procedural texture) topped with an uneven sculpted white snow terrain disc (`CircleGeometry` / displaced `CylinderGeometry`).
* **Cobblestone Paths:** Slightly raised rounded stone tiles curving between the buildings and central square.
* **Frozen Pond & Stone Arch Bridge:** Glossy ice surface (`roughness: 0.12`, subtle light-blue tint) tucked into one quadrant with a curved low-poly grey stone bridge and tiny wooden post fences.
* **Central Christmas Tree:** Multi-tiered faceted pine cones dusted with snow caps on the branch tips, decorated with glowing warm emissive fairy-light spheres arranged in spirals.
* **Clocktower Building:** Tall warm-tan timber/stone tower with snow-peaked roof, 4 clock faces with hands, glowing warm amber windows (`emissive: #ffb347`, `emissiveIntensity: 1.5`), and double wooden doors.
* **Cozy Bakery / Timber Cottage:** Half-timbered walls, snow-draped pitched roof with dormers, striped awning, wreath over door, glowing windows, and a stone chimney puffing rising white low-poly icosphere smoke puffs.
* **Wooden Gazebo:** Hexagonal/octagonal warm wood pavilion with snowy roof segments, railings, steps, and warm interior lantern glow.
* **Props:** Small snow-dusted pine trees, miniature wooden sleigh, wrought-iron warm glowing streetlamps (with real subtle point lights or emissive halos), and rustic wooden snow fences.
* **Atmosphere:** Continuous falling 3D snow particles + out-of-focus warm golden bokeh circles floating in the dark night-blue background (`#0d1b2a` to `#2b1d19` subtle vertical gradient matching references).
* **Identical Gift Boxes (x11):** Satin red box base + separate animated lid mesh (`#c91c22`) wrapped in metallic gold cross-ribbons and a 3D multi-loop bow on top (`#eab34d`, `metalness: 0.6`, `roughness: 0.25`).

---

## 8. Acceptance Criteria & Verification Steps
Before finishing, the coding agent MUST verify:
1. `npm run build` succeeds cleanly with zero TypeScript or bundler errors and uses relative asset paths (`./`).
2. Inspect the running app in a mobile portrait viewport (`390x844` iPhone 14 Pro dimensions) AND desktop (`1440x900`) to confirm the centered `9:16` frame holds cleanly everywhere.
3. Click **`Für Mama`**, open all 10 decoy boxes (verifying portrait images, landscape images, AND inline videos all render uncropped without overflow, and German copy reads *"Ups, falsches Geschenk aufgemacht. Da musst du wohl weitersuchen!"*), then open the 11th box and confirm **Mama's `1024x1024` gift card** appears with fireworks, **`Gutschein speichern`**, and **`Nochmal von vorne`**.
4. Click **`Nochmal von vorne`**, verify complete reset to Landing, click **`Für Papa`**, and confirm the 11th box reveals **Papa's `1024x1024` gift card**.

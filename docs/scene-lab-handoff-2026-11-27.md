# Scene Lab: handoff (updated end of 2026-11-27)

Start here. **Since 2026-11-28 Scene Lab has its own repo (`nr9552031-debug/scene-lab`), cloned at `~/Desktop/lumen-brain/scene-lab`; paths below are relative to it.** Lumen still has an older copy in `Lumen-current/` until the owner decides what to do with it.

 Full detail of every feature is in `docs/scene-lab-notes.md` (one section per feature, newest at the bottom, just above "Owner preferences").

## What Scene Lab is
A standalone three.js prototype: an evolving, Bryce-like 3D landscape with many worlds (it starts in the Subterranean cave world), stages, seasons, a GPU murmuration flock that can become fish, a herd, ants, a ghoul or a dolphin, the owner's drawings, and a little model of the owner. It runs fully offline (three.js comes from Lumen's own `node_modules`).

## Where things are
- The app: `scripts/scene-evolve-proto.html` (one file, ~3,800 lines: HTML, CSS, JS, GLSL).
- The owner's drawings: `scripts/scene-lab-art/` (`art.js`, `sheets/`, numbered jpgs, viewer `sheet.html`). `scene-lab-art/me/` holds three photo cut-outs of the owner. They are **not used any more** and are kept out of git through `.git/info/exclude`. Never commit or publish them; ask the owner before deleting them.
- Screenshots: `docs/scene-lab-shots/` (no photos of the owner). Shots that show the owner's model are in `media/scene-lab-me/` (git-ignored).
- Dev bench: `scripts/scene-lab-bench.js`.

## How to run it
- **As an app (no server, since 2026-11-28):** `cd ~/Desktop/lumen-brain/scene-lab && npm run dist:mac` builds Scene Lab into `installers/lumen-builds/scene-lab/` (open the .dmg, drag to Applications). `npm start` runs it without building. Code: `scene-lab/`.
- Owner (Terminal): `cd ~/Desktop/lumen-brain/scene-lab && npm run serve`, then open http://localhost:8765/scripts/scene-evolve-proto.html. It needs a local server because browsers won't load ES modules from a file.
- Claude Code: `.claude/launch.json` has `scene-lab-proto` (same server, port 8765) for the preview pane.
- Testing hooks: `window.__proto` (go, switchEnv, setCamMode, setLife, opts, cam, FL, ME, meToggle, U, renderer, ...). Shader health: `__proto.renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable)`. Profiler: `window.__prof = true; __perf(true)` to reset, then `__perf()` gives the median, p95 and max of CPU and GPU ms. A hidden or background preview pane throttles the clock and frame rate, so measure only while the pane is visible.

## Built on 2026-11-27 (later session; all checked in the browser preview)
1. **Living wood** (Stage → Growth → Living wood dial): lichen spreading on bark, sap light rising in the furrows, foxfire at dusk; root tips that grow and die back; soil veins and cave mycelium slowly re-routing.
2. **You in the woods** (Life → You, key M): a stylized 3D model of the owner, hand-built in the hikers' style, with the photos used only as reference. Stocky build, curly dark hair, round tortoiseshell glasses, silver hoops, grey tee. The hair grows in 3D from short to medium to long as the world changes (Hair slider, Fresh haircut). It breathes, blinks and looks around, and the camera drifts around it.
3. **Dolphin leaps** (Flock → "The flock is", water worlds only, key 9): the murmuration pours into a 64 m dolphin that porpoises in and out of the sea. Birds in the air, fish under water, a crown of birds as splash at each surface break, a swimming body wave, and an occasional barrel roll. Follow flock frames it side-on.
3b. **Eagles** (Flock → "The flock is", Crazy peaks only, key 0): two giant eagles made of the flock soar, fight, lock talons and cartwheel down together, letting go near the ground. The owner wants more creature transformations like this for other worlds.
3c. **Giant camel** (Flock → "The flock is", Sahara only, key C): the flock becomes a giant camel pacing over the dunes, which lies down and gets up the camel way. The pattern for creatures: a body template texture (`FU.u...T`), a branch in the velocity shader, a JS behaviour block in `flockStep`, framing in `flockCam`, and a button in `buildFlockForm`.
4. **Cinematic camera** (Camera tab, on by default). Follow flock: a shot director (track, lead, chase, low, long lens, crane, drift), blended without cuts. Wander: occasional low glide, crane up through the canopy, pan, long-lens slow-down, watch the flock.
5. **Fixes**: the dolphin was on in every map (a bare Vector4 starting at w = 1); Reset this world wiped the stage and flock form; ride and walk speeds shared the Wander speed. Also **glitch fixes** in the cinematic camera (shot changes mid-blend no longer jump; the low glide no longer fights the ground safety). Measured afterwards: steady 60 fps in Follow flock with forced shot changes.

Earlier that day (another session): crown shyness, flock through drawings, murmuration funnel, herds, the "Keep world colours" dial, the Dive switch, mountains rolling in, the ghoul, the Subterranean world, and the Seasons tab.

## Built on 2026-11-28
- **Scene Lab as an app** (no server): see How to run it.
- **Giant horse** (Meadowlands, Flock → Giant horse, key J) with Stand / Walk / Trot / Canter / Gallop / Auto, keys [ and ]. Details in the notes.
- **Meadowlands: Roots and Bare earth stages removed** (owner: Subterranean is its own world; doesn't like Bare earth). It starts at Sprouts. `roots` stays in `STATES` but no world lists it; `bare` is still used by the Alien world.
- **Smooth exit from Subterranean** (owner: "weird unsmoothness"). Causes found by recording the camera and ground height every frame: (1) the camera's floor rules shoved it up through the roof the moment the world switched; (2) the look target jumped to the new land, tipping the view at the sky; (3) the land-change wave dropped the cave roof ~21 m in under a second right above you; (4) the water level rose from the cave's -900 m and snapped at the end; (5) the root-sequence plant left a glowing pole. Fixes: `cam.rise` (9 s smootherstep climb, monotone, floor rules paused, `RS.top`), level look while climbing, `uFront = 0` when leaving the cave, `applyWater` starts the new sea 120 m below its level, cave kept on (`caveStep`) until the camera is through the roof, `startEmerge` skipped when leaving the cave.
- **Fix:** the roots camera move no longer hijacks Follow flock (it dropped the camera underground for ~7 s).

## Open items
- The owner hasn't confirmed that the glitches are gone. If they still see some, ask what it looks like (camera jump, stutter, flicker) and where.
- Not verified: bare winter trees after a fix, Crystal caves up close, the ghoul in Wander mode.
- Ideas not done: the Wander camera doesn't follow the dolphin (the owner uses Follow flock for that); settings aren't remembered across reloads.
- Uncommitted files from other sessions (left as they were): `docs/bryce-workflow.md` (edited), `docs/lumen-code-2026-11-26.txt`, `docs/scene-lab-code.txt` (code dumps), `scripts/scene-evolve-before.html` (an older copy of the app).
- Moving Scene Lab into the Lumen app: only when the owner asks. Lumen is Electron and already loads its pages from files and ships three.js, so it will stay offline.

## Rules (from the owner)
- Scene Lab stays a prototype until the owner says to move it into Lumen.
- Psychedelia comes from **real natural phenomena** (murmurations, crown shyness, slime mould, synchronous fireflies, foxfire), not flashing colours. Transitions must be very smooth (no cuts, no pops).
- Anything representing the owner or their art comes only from their own drawings or photos. The owner's model uses the photos only as reference; no photo is drawn on it.
- The owner has ADHD: short answers, one next step at a time, show screenshots. Ask before deleting anything; prefer the Trash. Commit or push only when asked.

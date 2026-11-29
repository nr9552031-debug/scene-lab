# Scene Lab handoff to the PC, 28 Nov 2026 (evening)

This picks up from `scene-lab-handoff-2026-11-28.md`. The work is on branch `realism-overhaul` of `nr9552031-debug/scene-lab`.

## Start on the PC (Windows, GTX 1070, 32 GB)

1. Install **Node.js LTS** (nodejs.org) and **Git for Windows** (git-scm.com).
2. Open a terminal and run:

```bash
cd %USERPROFILE%\Desktop
git clone https://github.com/nr9552031-debug/scene-lab.git
cd scene-lab
git checkout realism-overhaul
npm install
npm start
```

If you already have the repo: `git fetch`, then `git checkout realism-overhaul`, then `git pull`.

To keep working with Claude there, open this folder in the Claude desktop app (Code tab) on the PC. Tell it to read this file first.

## Where things are

Everything is in `scripts/scene-evolve-proto.html`. The ground photo textures are in `scripts/scene-lab-art/textures/` (Poly Haven, CC0).

**Realism overhaul plan:**

- Steps 1–3 (sky, light, ground): done.
- Step 4 (grass, flowers, trees): done, plus speed work.
- Step 5: water.
- Step 6: camera and natural motion.
- Step 7: deeper oceans.
- Step 8: the fish school forms a scuba diver underwater, like the birds forming a dolphin.

**This session, in order:**

1. **Ground photo textures** were toned down (`GU.uGTex` .25).
2. **Look tab:** real graphics settings are under "Graphics": atmosphere, clouds, rays, ground detail, AO, Painterly and Film grain. Psychedelic options are parked under "Psychedelic (parked)", led by the Psychedelia dial. There is no duplicate slider any more.
3. **Grass:** thin, arched blades with per-blade tints, and no `discard`, because `discard` switches off Apple GPUs' hidden-surface removal. Plus translucency and darker soil between blades.
4. **Flowers:** a real stem, leaves and cupped petals.
5. **Trees:**
   - Leaf and needle textures.
   - Leaf cards shaded dark inside the crown.
   - No grey "plastic" sky sheen on leaves (specular occlusion).
   - Crown edges lit by the sun.
6. **Speed:**
   - Clouds are cheaper.
   - Full 3D trees now stop at about 150 m, with impostor cards beyond (tree `tile` 360). This cut ~6 ms per frame.
   - A per-plant check in the vertex shader skips off-screen plants (`uCull`).
   - Auto resolution goes down to 0.8×.
7. **Fixes after the owner said the look had got worse:**
   - Clouds are whiter and grain-free again (gentler "powder" term, shorter clear-air stride, wider blur).
   - Birds are dark brown-grey and fade into the haze with distance.
   - Grass reaches the horizon again (far ring `tile` 230). It thins gradually in a circle, and the far ground takes on the sward colour, so there's no visible edge.
   - **Follow flock** knows where the birds really are again. A GPU pass averages each half of the flock into `cenRT`. The CPU keeps a smooth ghost centre per half (`flockTrack`), and the birds feel a gentle pull (`uAnchor`) that keeps their real centre on the ghost. Nothing is read back to the CPU, because on the Mac any read-back stalls 20–130 ms.
   - A `//` comment had swallowed `FU.uSea/uLand/uSurfF` and `FR.uLandK` on one line, so the flock never heard about land or sea. Fixed.

## Not checked yet

- The owner hasn't seen the latest fixes in the app yet.
- Follow flock framing over a long run. Some shots are far off on purpose (the "long lens" shot).
- Speed on the Mac (base M4, on battery):
  - Meadow and flock: about 47 fps.
  - Forest: about 38 fps.
  - The PC's GTX 1070 should do better. Measure it there.
- The owner's drawings ("Your drawings", Life tab) show as solid black ink blocks in the realistic look. This needs a decision.

## How to measure speed properly (lessons)

- Measure in the real app, not a hidden browser preview, which throttles.
- Frames snap to the display's refresh steps. To see small gains, render several frames back to back and wait for the GPU. See `bench.js` in the method below.
- `opts.autoRes = false` snaps resolution back to the maximum. Wait a few frames before setting the pixel ratio yourself.
- Thermal and battery drift is large on the Mac, so always A/B within one run.
- Never read GPU data back to the CPU every frame (`readPixels` and similar). Never put a `//` comment mid-line. Never put an apostrophe inside a single-quoted shader string.

Method: start the app with `node node_modules/electron/cli.js . --remote-debugging-port=9333`. Then evaluate JS in the page through the Chrome DevTools Protocol, using `window.__proto` (renderer, composer, layers, opts, FL, gpu, posVar...).

## Rules (from CLAUDE.md)

- Never commit or publish photos of the owner (`scripts/scene-lab-art/me/` is git-ignored).
- Commit or push only when asked. Ask before deleting anything.
- Short answers, one step at a time, show screenshots.
- Every change must be smooth (no cuts, no pops). Psychedelia comes from real phenomena.
- Balance look and speed: check the views the owner actually uses (Follow flock from the air, Wander, the forest), not only the numbers.

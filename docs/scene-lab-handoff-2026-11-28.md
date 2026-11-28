# Scene Lab handoff, 28 Nov 2026

Picks up from `scene-lab-handoff-2026-11-27.md`. Repo: `nr9552031-debug/scene-lab` (`main`), folder `~/Desktop/scene-lab`.

## Start here

```bash
cd ~/Desktop/scene-lab && git pull && npm install && npm start
```

(First time only: `cd ~/Desktop && git clone https://github.com/nr9552031-debug/scene-lab.git`)

## What changed since 27 Nov

All of these were tested only in slow software graphics in the cloud (~10 fps), never on the Mac.

1. **Electron 33 → 45.5.0** (Chromium 156). Phase 1 of the Google graphics report.
2. **Cave exit**: the climb out of Subterranean now ends at exactly the height Wander wants, so there is no jolt at the end (`camStep`, `cam.rise`).
3. **Wander cam**:
   - It no longer turns to stare at the flock (the cinematic "watch" move is gone).
   - It glides forward and only nudges the view slowly (at most ~18°) to keep a flock that's ahead in frame. It never turns round to look behind (`cam.fYaw`, `cam.fUp`).
4. **Switching Wander ↔ Follow flock**:
   - Blend lasts 3.5 s.
   - The camera keeps its speed through the switch (`camVel`, `camBlend.v`, `FL.camV0`).
   - Fixed: the view spun 180° in one frame when the flock was behind you. The blend now turns by heading and tilt, and keeps the same direction of turn.
5. **Chalky ground** (Phase 2, step 1): the ground material is now `MeshPhysicalMaterial` with `diffuseRoughness: .85`. This is energy-preserving Oren-Nayar diffuse, so soil and rock should read dry and matte. **Not checked visually yet.**

## Check on the Mac first

- Wander in Meadowlands:
  - Is the flock mostly in view?
  - Is there still any glitching? Does the view jump, or does the motion stutter?
- Switch Wander → Follow flock → Wander. Is it smooth?
- Chalky ground: compare against the old look. In DevTools, find the ground material and set `diffuseRoughness = 0`. If it looks worse, set `.85` back in `scripts/scene-evolve-proto.html` (search `diffuseRoughness`).
- Measure the real frame cost:
  1. Open DevTools (View → Toggle Developer Tools).
  2. Run `await import('/scripts/scene-lab-bench.js')`.
  3. Run `await __cost('meadow')`, then `'forest'`, `'flock'`, `'under'` and `'desert'`.
  4. Use the second run of each.

## Phase 1 status (Google report)

- Electron upgrade: done.
- Shadows:
  - Grass, flowers, kelp and roots already don't cast shadows.
  - The shadow map is redrawn every other frame.
  - Swapping the one 3072² map for 2×1024² cascades needs the Mac timings first.
- Effects pass:
  - The Look, psy and bloom passes only run when switched on.
  - Depth of field only runs up close (`uDof`).
  - The report's "7 ms Look pass" is a guess. Measure it before merging passes or halving resolution.

## Phase 2 to do (one at a time)

1. ~~Chalky ground (diffuseRoughness)~~ done, needs a look.
2. Sun self-shadowing on hills: when the heightfield re-renders (~every 40 m), march toward the sun to get soft ridge shadows, plus a little horizon occlusion.
3. Painterly filter: anisotropic Kuwahara at reduced resolution, masked by depth so close things stay crisp. Report: α = 25, and compare by luminance.
4. Crown shyness: wind-driven gaps between tree crowns (Voronoi). The `uShy` feature already exists; build on it.
5. Cheaper distant forests: octahedral impostors or InstancedMesh2 LOD.

## Phase 3 (later, weeks)

Move to WebGPU and TSL, which means rewriting about 40 custom shaders. Only start it after Phases 1 and 2.

## Still open

- The owner said several animations were broken earlier. The likely suspects:
  - The cave-exit wave was turned off (`uFront = 0` in `switchEnv` when `fromCave`).
  - The roots "emerge" camera was skipped in Follow flock.
  - The Roots and Bare earth stages were removed.

  Ask which animations before changing anything.
- The old Scene Lab copy is still inside Lumen (`Lumen-current/`). Delete it only if the owner says so.

## Rules (from CLAUDE.md)

- Keep answers short, one step at a time, and show screenshots.
- Every change must be smooth (no cuts, no pops).
- Commit or push only when asked.
- Never commit owner photos (`scripts/scene-lab-art/me/`).

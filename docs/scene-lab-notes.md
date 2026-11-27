# Scene Lab — handoff notes (2026-11-26)

A real-time, Bryce-like evolving landscape prototype built with three.js. It stays a **standalone prototype** for now; the owner wants it moved into the Lumen app later, once it's where they want it. Don't start that move unless asked.

## Files
- `Lumen-current/scripts/scene-evolve-proto.html` — the whole app (~2,400 lines: HTML, CSS, module JS, GLSL). Untracked in git (not committed yet).
- `Lumen-current/src/shared/scene-lab.js` — pure helpers (land shapes, `heightAt`, integer-hash noise matching the GPU, scatter). Untracked.
- `.claude/launch.json` → `scene-lab-proto`: a node static server rooted at `Lumen-current` on port 8765. Open `http://localhost:8765/scripts/scene-evolve-proto.html`. (Needs the server: ES modules don't load from file://.)
- Shared online snapshot: https://claude.ai/artifact/CxbWedUdkVtFRoR2nbVnm4 (private until shared via its Share menu). It's a copy with the importmap pointed at `cdn.jsdelivr.net/npm/three@0.187.0`, `scene-lab.js` beside it, no doctype/html/head/body tags, title "Scene Lab". Republish after changes to update it.

## Testing in the browser pane
- `window.__proto` exposes: go, switchEnv, STATES, ENVS, setTime, cam, setCamMode, setLife, opts, prog/cur/eProg, U, layers, scene, renderer, sendTsunami, tsu, seaAt, HJ, FL (flock), flockReset, setCompose, commitScene, draft, camera, camMode, treeSpots.
- Shader health: `__proto.renderer.info.programs.filter(p=>p.diagnostics&&!p.diagnostics.runnable)`.
- FPS shows top-right (was ~43 in the meadow; ~50–60 after the animation pass). A hidden or covered pane throttles rAF to 1–15 fps, so fps readings are only valid while it is visible.
- Bench (dev only): `await import('/scripts/scene-lab-bench.js')`, then `await __cost('meadow'|'forest'|'flock'|'under'|'desert')` → median GPU/CPU ms per frame with frames driven back to back (valid even when the pane is hidden), `await __camJerk()` → camera smoothness on the app clock, `await __meas(name)` → live fps. The page's profiler (`window.__prof`, `__perf()`, `__frame`) is off unless asked. Run a scene twice and use the second number: the first includes the switch.
- `scripts/scene-evolve-before.html` = the pre-animation-pass version plus the profiler, for A/B. Temporary; bin it when no longer needed.
- Measure camera motion with the app clock (`U.uTime`), not rAF timing — rAF sampling gave false "jitter" before.
- The owner often uses the pane while you test; reloads interrupt them. Keep tests short.

## How it's built (key ideas)
- GPU heightfield (HalfFloat RT, R = world A, G = world B), morph uniforms for world transitions. CPU `HJ()` mirrors it for the camera.
- Instanced plant layers wrap around the camera; a per-layer GPU instance pass computes placement/growth. Stage growth spreads outward from the camera (`uGrowO`, `uSpread`).
- Worlds (`ENVS`), stages (`STATES`, grouped Ground / Ecosystem / Seasons / Under water), per-world life (`WORLD_LIFE`), per-world controls (`WORLD_UI`).
- Flock: 64×64 GPU boids (GPUComputationRenderer), stochastic neighbour sampling (1/8 of flock per frame). Drawn as starling birds / silver fish / bison by masks (surface, ground). Per-world form choice (Birds / Fish / Auto / Herd). Predators (falcons, sharks), split/rejoin, density waves, agitation ripples, banking. Centroid read back async (32 agents) → `FL.Cs`.
- Follow-flock camera: springs for position and aim, drifting orbit, swoops, bank + breathing FOV scaled by the Look's Psychedelic amount; `groundRing` + `clearSight` keep it out of terrain and the view clear.
- Underwater: Snell's window surface, caustics, light shafts, bubbles, marine snow, kelp; camera swims through the water column with the school. Dive/Surface button (key U). Tsunami.
- Look pass (post): cycling cosine palette, ink lines from depth, print bands + dither, flow warp, grain. Presets Natural/Dream/Acid/Print/Neon. Effects that are faded out are skipped (`window.__gated`) — invisible effects once dropped FPS to ~3.
- Changes ease: sliders glide (`liveTweens`), palettes/water fade, roads/trails/camps fade in, camera mode switches blend, life grows in/out.
- Header modes: Live (optional Instant cuts) / Hold (set up the next scene, then Transition ▶ or Cut; flips A/B between current and next) / Auto (worlds change by themselves). "Flock carries world changes": the flock sweeps across the view and the world swaps as it passes.

## Animation pass (2026-11-26)
- Layers with nothing grown are skipped (no instance pass, draw or shadow); ungrown plants exit the vertex shader early; roots only draw near/under the surface; hidden people/animal meshes are switched off. This was most of the GPU saving.
- Plants: per-plant rhythm, sway lags up the stem, gust patches roll with the wind (noise texture), side-to-side loops, leaf flutter, kelp surge. Growth overshoots and settles (height leads); receding plants wither. Ground cover, dryness, snow and root veins now spread outward with the plants (`uGF`/`uGT`, `gLoc`).
- Flock: third GPGPU texture `tHead` = eased heading + a stroke/stride phase that follows speed (fish tail wave head→tail, bison strides match ground speed, head nod; birds flap to climb, glide/sweep back in dives). Starts loose, not as a ball. Falcons bank, sharks swing.
- Camera (wander/hover): heading and look point on critically damped springs; looks ahead for rising ground and climbs early; the floor limit eases instead of snapping.
- Water: three slow swells at deep-water speeds (`swellH` / `swellJS`, faded beyond ~150–600 m; ice flat, lava heaves); `seaAt` matches, so boats/dolphins ride them. Clouds billow (detail layer drifts its own way). Look flow churns instead of sliding. Small 'Birds' flock: own loops, real banking, flap/glide. Walkers: gait from distance walked, bob in step. Jellies: squeeze-relax pulse, surge, trailing tentacles.
- Per-frame allocations removed from the main loop, look easing, flock camera, predators, palette easing, camera blend, birds.
- Not changed: heightfield re-render (~2 ms GPU when it happens: every 40 m of travel, or each frame while a road/trail fades); the Look pass (~7 ms) and shadows (~6 ms) are the biggest remaining GPU costs.

## Owner preferences (from this work)
- Smooth, seamless, psychedelic; avoid generic "AI slop" looks. Lots of visible control, but no redundant controls (e.g. the flock camera lives only in the Camera tab).
- Nothing auto-switches unless enabled; calm, steerable camera; transitions not too intense.
- Short answers, one next step at a time (ADHD).

## Known gaps / ideas not done
- Settings aren't remembered across reloads; no keyboard shortcuts beyond H (panel), U (dive), arrows/A/D.
- Look may need per-world tuning (ink on dense close grass gets busy); birds read slightly brown under the palette.
- No preview of the "next" scene in Hold mode.
- Owner hinted at a "weird direction" for the project that hasn't been discussed yet.
- Lumen docs (STATUS/TODO/KNOWN_ISSUES/CHANGELOG) not updated for Scene Lab; nothing committed.

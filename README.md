# ⚠️ MOVED: this repo is no longer used

Everything here (all branches and history) now lives in **https://github.com/nr9552031-debug/lumen** under `archive/repos/scene-lab/`.
Scene Lab and Lumen are one project in that repo. Don't work here.

---

# Scene Lab

An evolving, Bryce-like 3D landscape: many worlds, stages and seasons, a murmuration flock that becomes fish, herds, a dolphin, eagles, a camel or a horse, and the owner's drawings. three.js, fully offline.

It lives here as a prototype until it moves into Lumen.

## Run it
```
npm install      # once
npm start        # opens Scene Lab as a desktop app (no server)
```
Build a Mac app: `npm run dist:mac` (into `../installers/lumen-builds/scene-lab/` when this folder sits in `lumen-brain`).
In a browser instead: `npm run serve`, then open http://localhost:8765/scripts/scene-evolve-proto.html.

## Where things are
- `scripts/scene-evolve-proto.html`: the whole app (HTML, CSS, JS, GLSL)
- `src/shared/scene-lab.js`: land shapes and noise shared with the GPU
- `scripts/scene-lab-art/`: the owner's drawings (`sheets/1-14.jpg`, cut up by `art.js`)
- `scene-lab/`: the desktop app (Electron) and its build config
- `docs/`: start with `scene-lab-handoff-2026-11-27.md`, then `scene-lab-notes.md`; screenshots in `docs/scene-lab-shots/`

The folder layout matches `Lumen-current/` in the Lumen repo, so moving it back in is a copy.

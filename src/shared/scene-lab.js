/* Scene Lab (2026-11-25, owner: "a small scene lab (pick terrain, material, sky and floating objects, then animate
   them)" ... "like landscapes, not just mountains, forests, dense fields").
   This file is the pure part (no three.js, no DOM), shared by the editor, the projector windows and the tests:
   - the scene document: normalised and clamped (old / hand-edited / future files load safely),
   - catalogues (land shapes, layers, materials, skies, objects, motions),
   - the land's height at any point (seeded, so every window builds the same landscape),
   - where each layer's plants / rocks stand (seeded scatter),
   - keyframes and motions: an object's state at time t depends only on t (no accumulated state), so two projector
     windows given the same time draw the same picture.
   The renderer (src/renderer/scene-lab-3d.js) turns a normalised scene into three.js meshes. */
(function (root) {
  'use strict';

  const clamp = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const str = (v, max, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
  let idSeq = 0;
  const newId = (p) => `${p}${Date.now().toString(36)}${(idSeq++).toString(36)}`;

  // ---------- catalogues (key, label) ----------
  const LAND_SHAPES = [['hills', 'Rolling hills'], ['mountains', 'Mountains'], ['crazy', 'Crazy peaks'], ['alpine', 'Alpine peaks'], ['valley', 'Valley'], ['islands', 'Islands'], ['ocean', 'Open ocean'], ['volcano', 'Volcanoes'], ['canyon', 'Canyon & mesas'], ['dunes', 'Dunes'], ['plains', 'Plains'], ['flat', 'Flat']];
  const MATERIALS = [
    ['grass', 'Grass'], ['meadow', 'Meadow'], ['sand', 'Sand'], ['rock', 'Rock'], ['snow-rock', 'Snowy rock'],
    ['psyche-bands', 'Psychedelic bands'], ['rainbow-checker', 'Rainbow checker'], ['acid-grass', 'Acid grass'], ['lava', 'Lava'],
    ['iridescent', 'Iridescent'], ['chrome', 'Chrome'], ['eyeball', 'Eyeball'], ['solid', 'Solid colour'],
  ];
  const SKIES = [['clear', 'Clear day'], ['evening-flame', 'Evening flame'], ['acid-dawn', 'Acid dawn'], ['cosmic', 'Cosmic night'], ['storm', 'Storm'], ['candy', 'Candy clouds']];
  const LAYER_KINDS = [['grass', 'Dense grass'], ['flowers', 'Flower meadow'], ['trees', 'Forest'], ['pines', 'Pine forest'], ['rocks', 'Rocks'], ['mushrooms', 'Giant mushrooms'], ['crystals', 'Crystals']];
  const OBJECT_TYPES = [['eye', 'Floating eye'], ['sphere', 'Sphere'], ['torus', 'Ring'], ['cube', 'Cube'], ['crystal', 'Crystal'], ['mountain', 'Mountain']];
  const MOTIONS = [['none', 'None'], ['bob', 'Bob'], ['spin', 'Spin'], ['orbit', 'Orbit'], ['pulse', 'Pulse']];
  const EASES = ['smooth', 'linear', 'hold'];
  const KEY_PROPS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale', 'hue', 'look'];
  const CAM_PROPS = ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov'];
  const keysOf = (list) => list.map((x) => x[0]);

  // how many instances a layer gets at density 1 (GPU instancing keeps these cheap)
  const LAYER_MAX = { grass: 60000, flowers: 12000, trees: 2500, pines: 3000, rocks: 1500, mushrooms: 600, crystals: 800 };
  const LAYER_DEFAULTS = {
    grass: { material: 'grass', size: 1, density: 0.7, minH: -1, maxH: 1, maxSlope: 0.7, clump: 0.2 },
    flowers: { material: 'solid', size: 1, density: 0.4, minH: -1, maxH: 1, maxSlope: 0.5, clump: 0.5 },
    trees: { material: 'solid', size: 1, density: 0.5, minH: -1, maxH: 0.7, maxSlope: 0.6, clump: 0.65 },
    pines: { material: 'solid', size: 1, density: 0.5, minH: -1, maxH: 0.85, maxSlope: 0.75, clump: 0.6 },
    rocks: { material: 'rock', size: 1, density: 0.3, minH: -1, maxH: 1, maxSlope: 1, clump: 0.3 },
    mushrooms: { material: 'psyche-bands', size: 1, density: 0.3, minH: -1, maxH: 0.6, maxSlope: 0.5, clump: 0.7 },
    crystals: { material: 'iridescent', size: 1, density: 0.3, minH: -1, maxH: 1, maxSlope: 1, clump: 0.6 },
  };

  // ---------- seeded noise (identical in every window and in Node) ----------
  function hash2(ix, iz, seed) {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const fade = (t) => t * t * (3 - 2 * t);
  function vnoise(x, z, seed) { // value noise, 0..1
    const ix = Math.floor(x), iz = Math.floor(z), fx = fade(x - ix), fz = fade(z - iz);
    const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }
  function fbm(x, z, seed, oct, rough) { // 0..1
    let sum = 0, amp = 0.5, norm = 0, f = 1;
    for (let i = 0; i < oct; i++) { sum += vnoise(x * f, z * f, seed + i * 101) * amp; norm += amp; amp *= rough; f *= 2.03; }
    return sum / norm;
  }
  function ridged(x, z, seed, oct, rough) { // sharp crests, 0..1
    let sum = 0, amp = 0.5, norm = 0, f = 1;
    for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(vnoise(x * f, z * f, seed + i * 57) * 2 - 1); sum += n * n * amp; norm += amp; amp *= rough; f *= 2.1; }
    return sum / norm;
  }

  // ---------- normalising ----------
  function land(l) {
    l = l && typeof l === 'object' ? l : {};
    return {
      shape: pick(l.shape, keysOf(LAND_SHAPES), 'hills'),
      size: clamp(l.size, 100, 3000, 900), height: clamp(l.height, 0, 300, 40), rough: clamp(l.rough, 0.2, 0.8, 0.5),
      scale: clamp(l.scale, 0.2, 5, 1), seed: Math.round(clamp(l.seed, 0, 1e6, 1)), level: clamp(l.level, -2, 2, 0), // level: raises / lowers all land (more or fewer islands)
      material: pick(l.material, keysOf(MATERIALS), 'grass'), hue: clamp(l.hue, 0, 360, 0), color: colour(l.color, '#4f8a3a'),
      water: { on: !!(l.water && l.water.on), level: clamp(l.water && l.water.level, -1, 1, -0.2), material: pick(l.water && l.water.material, ['water', 'psyche-water', 'lava'], 'water') },
      clear: clamp(l.clear, 0, 1, 0.3), // flattened clearing in front of the camera, 0..1
    };
  }
  function colour(v, d) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d; }
  function keys(k, props, lim) {
    const out = {};
    if (!k || typeof k !== 'object') return out;
    for (const p of props) {
      if (!Array.isArray(k[p])) continue;
      const list = k[p].filter((x) => Array.isArray(x) && Number.isFinite(Number(x[0])) && Number.isFinite(Number(x[1])))
        .slice(0, 64).map((x) => [clamp(x[0], 0, lim, 0), Number(x[1]), pick(x[2], EASES, 'smooth')]).sort((a, b) => a[0] - b[0]);
      if (list.length) out[p] = list;
    }
    return out;
  }
  function layer(l, i) {
    l = l && typeof l === 'object' ? l : {};
    const kind = pick(l.kind, keysOf(LAYER_KINDS), 'grass'), d = LAYER_DEFAULTS[kind];
    return {
      id: str(l.id, 64) || `layer${i}`, kind, on: l.on !== false,
      density: clamp(l.density, 0, 1, d.density), size: clamp(l.size, 0.2, 5, d.size),
      material: pick(l.material, keysOf(MATERIALS), d.material), hue: clamp(l.hue, 0, 360, 0), color: colour(l.color, ''),
      minH: clamp(l.minH, -1, 1, d.minH), maxH: clamp(l.maxH, -1, 1, d.maxH), maxSlope: clamp(l.maxSlope, 0, 1, d.maxSlope),
      clump: clamp(l.clump, 0, 1, d.clump), wind: clamp(l.wind, 0, 1, 0.4), seed: Math.round(clamp(l.seed, 0, 1e6, i * 7919 + 3)),
    };
  }
  function object(o, i, len) {
    o = o && typeof o === 'object' ? o : {};
    const type = pick(o.type, keysOf(OBJECT_TYPES), 'sphere');
    const m = o.motion && typeof o.motion === 'object' ? o.motion : {};
    return {
      id: str(o.id, 64) || `obj${i}`, type, name: str(o.name, 60, ''), hidden: !!o.hidden,
      x: clamp(o.x, -5000, 5000, 0), y: clamp(o.y, -500, 2000, 20), z: clamp(o.z, -5000, 5000, 0),
      rx: clamp(o.rx, -720, 720, 0), ry: clamp(o.ry, -720, 720, 0), rz: clamp(o.rz, -720, 720, 0),
      scale: clamp(o.scale, 0.01, 1000, type === 'mountain' ? 200 : 10), stretch: clamp(o.stretch, 0.05, 5, type === 'mountain' ? 0.4 : 1),
      material: pick(o.material, keysOf(MATERIALS), type === 'eye' ? 'eyeball' : type === 'mountain' ? 'psyche-bands' : 'iridescent'),
      hue: clamp(o.hue, 0, 360, 0), color: colour(o.color, '#d0d0d0'), seed: Math.round(clamp(o.seed, 0, 1e6, i + 1)),
      look: clamp(o.look, 0, 1, 0), // 1 = turns to face the camera (eyes)
      motion: { kind: pick(m.kind, keysOf(MOTIONS), 'none'), amount: clamp(m.amount, 0, 1, 0.3), speed: clamp(m.speed, 0, 4, 1), phase: clamp(m.phase, 0, 1, 0) },
      keys: keys(o.keys, KEY_PROPS, len),
    };
  }
  function scene(s) {
    s = s && typeof s === 'object' ? s : {};
    const len = clamp(s.len, 1, 600, 8);
    const c = s.camera && typeof s.camera === 'object' ? s.camera : {};
    const sky = s.sky && typeof s.sky === 'object' ? s.sky : {};
    return {
      v: 1, name: str(s.name, 80, 'Untitled scene'), len, loop: s.loop !== false,
      // time of day 0..24 drives the sun's height and the light colour (dawn / noon / dusk / night)
      sky: { preset: pick(sky.preset, keysOf(SKIES), 'clear'), hue: clamp(sky.hue, 0, 360, 0), speed: clamp(sky.speed, 0, 4, 1),
        time: clamp(sky.time, 0, 24, 15), clouds: clamp(sky.clouds, 0, 1, 0.4) },
      fog: clamp(s.fog, 0, 1, 0.35), sun: clamp(s.sun, 0, 360, 200),
      hueSpeed: clamp(s.hueSpeed, 0, 1, 0), // whole-scene colour cycling, turns per minute / 10
      camera: { x: clamp(c.x, -5000, 5000, 0), y: clamp(c.y, -100, 2000, 25), z: clamp(c.z, -5000, 5000, -180),
        tx: clamp(c.tx, -5000, 5000, 0), ty: clamp(c.ty, -500, 2000, 30), tz: clamp(c.tz, -5000, 5000, 100),
        fov: clamp(c.fov, 15, 110, 55), drift: clamp(c.drift, 0, 1, 0.15), keys: keys(c.keys, CAM_PROPS, len) },
      land: land(s.land),
      layers: (Array.isArray(s.layers) ? s.layers : []).slice(0, 12).map((l, i) => layer(l, i)),
      objects: (Array.isArray(s.objects) ? s.objects : []).slice(0, 64).map((o, i) => object(o, i, len)),
    };
  }

  // ---------- the land's height ----------
  // world (x, z) -> height in scene units. The land spans [-size/2, size/2] in x and z.
  function heightAt(L, x, z) {
    const s = L.scale / 120, seed = L.seed, H = L.height;
    const u = x * s, v = z * s;
    let h;
    switch (L.shape) {
      case 'flat': h = 0; break;
      case 'plains': h = (fbm(u * 0.5, v * 0.5, seed, 4, L.rough) - 0.5) * 0.35; break;
      case 'hills': h = (fbm(u, v, seed, 5, L.rough) - 0.45) * 1.1; break;
      case 'mountains': { const r = ridged(u * 0.7, v * 0.7, seed, 6, L.rough); h = r * r * 2.2 - 0.25 + (fbm(u * 2, v * 2, seed + 9, 3, 0.5) - 0.5) * 0.2; break; }
      case 'alpine': { // sharp peaks rising behind lower foothills (higher further from the camera)
        const r = ridged(u * 0.6, v * 0.6, seed, 7, L.rough), back = Math.min(1, Math.max(0, (z / (L.size * 0.5) + 0.6) / 1.2));
        h = (r ** 2.4 * 3.2 * (0.25 + back * 0.95)) + (fbm(u * 1.5, v * 1.5, seed + 4, 4, 0.5) - 0.5) * 0.3 - 0.35; break; }
      case 'islands': { const n = fbm(u * 0.55, v * 0.55, seed, 6, L.rough); h = Math.max(-0.6, (n - 0.52) * 3.2) + (n > 0.52 ? ridged(u, v, seed + 2, 4, 0.5) * (n - 0.52) * 3 : 0); break; }
      case 'dunes': { const w = fbm(u * 0.4, v * 0.4, seed, 3, 0.5) * 6; h = (Math.sin(u * 2.2 + w) * 0.5 + 0.5) ** 2 * 0.6 + (fbm(u, v, seed + 3, 3, 0.5) - 0.5) * 0.15; break; }
      case 'valley': { const side = Math.min(1, Math.abs(x) / (L.size * 0.35)); h = side * side * 1.6 + (fbm(u, v, seed, 5, L.rough) - 0.5) * 0.5 - 0.2; break; }
      case 'canyon': { const n = fbm(u * 0.8, v * 0.8, seed, 5, L.rough); const steps = 4; const t = Math.floor(n * steps * 1.6) / steps; const frac = n * steps * 1.6 - Math.floor(n * steps * 1.6); h = (t + Math.max(0, frac - 0.85) * 6 / steps) * 0.9 - 0.4; break; }
      // (the GPU copy of these shapes lives in the Scene Lab renderer; keep the two in step)
      case 'crazy': { const r = ridged(u * 0.45, v * 0.45, seed, 7, L.rough); const sp = Math.max(0, vnoise(u * 1.6, v * 1.6, seed + 77) - 0.8) * 9;
        h = r ** 2.6 * 4.6 + ridged(u * 2.3, v * 2.3, seed + 5, 3, 0.5) * 0.35 + sp * r - 0.45; break; }
      case 'ocean': { const n = fbm(u * 0.4, v * 0.4, seed, 5, L.rough); h = -1.2 + n * 0.8 + Math.max(0, n - 0.66) * 7; break; }
      case 'volcano': { // a field of volcanoes, one per 650-unit cell, each with a crater
        const C = 650, cx = Math.floor(x / C), cz = Math.floor(z / C); let best = 1e9;
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
          const px = (cx + dx) * C + C / 2 + (hash2(cx + dx, cz + dz, seed) - 0.5) * 300, pz = (cz + dz) * C + C / 2 + (hash2(cx + dx, cz + dz, seed + 1) - 0.5) * 300;
          best = Math.min(best, Math.hypot(x - px, z - pz));
        }
        const d = best / 260, sm = (e0, e1, t) => { const k = Math.min(1, Math.max(0, (t - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
        h = Math.max(0, 1 - d) ** 1.7 * 3.4 - (1 - sm(0, 0.16, d)) * 1.5 + ridged(u, v, seed + 3, 5, L.rough) * 0.5 + (fbm(u * 0.6, v * 0.6, seed + 8, 4, 0.5) - 0.5) * 0.6 - 0.3; break; }
      default: h = 0;
    }
    h += L.level;
    // flattened clearing in front of the camera so close layers do not block the view
    if (L.clear > 0) { const d = Math.hypot(x, z + L.size * 0.2) / (L.size * 0.18); if (d < 1) h *= 1 - L.clear * (1 - d * d) ** 2; }
    return h * H;
  }
  // surface tilt 0 (flat) .. 1 (vertical)
  function slopeAt(L, x, z) {
    const e = 1.5, dx = heightAt(L, x + e, z) - heightAt(L, x - e, z), dz = heightAt(L, x, z + e) - heightAt(L, x, z - e);
    return Math.min(1, Math.hypot(dx, dz) / (2 * e) / 1.5);
  }

  // ---------- scatter: where a layer's things stand ----------
  // Returns a Float32Array of [x, y, z, scale, rotation, variant] per instance; deterministic for the same land + layer.
  function scatter(L, lay, cap) {
    const max = Math.min(cap || Infinity, Math.round((LAYER_MAX[lay.kind] || 1000) * lay.density));
    if (!lay.on || max <= 0) return new Float32Array(0);
    // small things (grass, flowers) only matter close to the camera: pack them into the foreground
    const near = lay.kind === 'grass' ? 0.32 : lay.kind === 'flowers' ? 0.4 : 0.92;
    const area = L.size * near, cz = near < 0.9 ? -L.size * 0.2 + area * 0.42 : 0;
    const cells = Math.ceil(Math.sqrt(max * 1.8)), step = area / cells;
    const out = new Float32Array(max * 6); let n = 0;
    const hMin = lay.minH * L.height, hMax = lay.maxH * L.height;
    const fine = L.height > 0;
    for (let j = 0; j < cells && n < max; j++) for (let i = 0; i < cells && n < max; i++) {
      const seed = lay.seed;
      const x = -area / 2 + (i + hash2(i, j, seed)) * step, z = cz - area / 2 + (j + hash2(i, j, seed + 1)) * step;
      // clumping: patches (forests, meadows) where a low-frequency noise is high
      if (lay.clump > 0) { const c = fbm(x / 90, z / 90, seed + 5, 3, 0.5); if (c < lay.clump * 0.62) continue; }
      if (hash2(i, j, seed + 2) > 0.62) continue; // thin out the grid so it does not look regular
      const y = heightAt(L, x, z);
      if (fine && (y < hMin || y > hMax)) continue;
      if (L.water.on && y < L.water.level * L.height) continue; // nothing grows under water
      if (lay.maxSlope < 1 && slopeAt(L, x, z) > lay.maxSlope) continue;
      const k = n * 6;
      out[k] = x; out[k + 1] = y; out[k + 2] = z;
      out[k + 3] = lay.size * (0.6 + hash2(i, j, seed + 3) * 0.8);
      out[k + 4] = hash2(i, j, seed + 4) * Math.PI * 2;
      out[k + 5] = hash2(i, j, seed + 6);
      n++;
    }
    return out.slice(0, n * 6);
  }

  // ---------- time ----------
  const ease = (e, f) => (e === 'hold' ? 0 : e === 'linear' ? f : f * f * (3 - 2 * f));
  function localTime(sc, t) { t = Number(t) || 0; return sc.loop ? ((t % sc.len) + sc.len) % sc.len : Math.min(sc.len, Math.max(0, t)); }
  // a keyed value at time t (keys sorted, each [t, value, ease into the next key])
  function valueAt(list, t, d) {
    if (!list || !list.length) return d;
    if (t <= list[0][0]) return list[0][1];
    const last = list[list.length - 1];
    if (t >= last[0]) return last[1];
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i], b = list[i + 1];
      if (t >= a[0] && t < b[0]) { const f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 1; return a[1] + (b[1] - a[1]) * ease(a[2], f); }
    }
    return last[1];
  }
  // an object's state at time t: base values, overridden by keyframes, plus its motion
  function objectAt(o, t) {
    const st = {};
    for (const p of KEY_PROPS) st[p] = valueAt(o.keys[p], t, o[p]);
    const m = o.motion, w = (t * m.speed + m.phase) * Math.PI * 2 / 4; // one cycle every 4 s at speed 1
    if (m.kind === 'bob') st.y += Math.sin(w) * m.amount * st.scale * 0.6;
    else if (m.kind === 'spin') st.ry += (t * m.speed * 90 * (0.2 + m.amount * 2)) % 360;
    else if (m.kind === 'orbit') { const r = m.amount * 80; st.x += Math.cos(w) * r; st.z += Math.sin(w) * r; }
    else if (m.kind === 'pulse') st.scale *= 1 + Math.sin(w * 2) * m.amount * 0.25;
    return st;
  }
  function cameraAt(sc, t) {
    const c = sc.camera, st = {};
    for (const p of CAM_PROPS) st[p] = valueAt(c.keys[p], t, c[p]);
    if (c.drift > 0) { const w = t * Math.PI * 2 / 20; st.x += Math.sin(w) * c.drift * 30; st.y += Math.sin(w * 1.7) * c.drift * 6; }
    return st;
  }
  // set (or replace) a key at time t on an object / camera prop; returns the normalised list
  function setKey(list, t, value, e = 'smooth') {
    const out = (list || []).filter((k) => Math.abs(k[0] - t) > 1e-4);
    out.push([t, Number(value), pick(e, EASES, 'smooth')]);
    return out.sort((a, b) => a[0] - b[0]);
  }

  // ---------- starters (one click = a finished-looking landscape) ----------
  const STARTERS = [
    ['alpine-lake', 'Alpine lake'], ['misty-forest', 'Misty forest'], ['desert-canyon', 'Desert canyon'], ['tropical-islands', 'Tropical islands'],
    ['rolling-meadow', 'Rolling meadow'], ['dune-sea', 'Dune sea'], ['alien-world', 'Alien world'], ['blank', 'Blank'],
  ];
  function starter(key) {
    switch (key) {
      case 'alpine-lake': return scene({
        name: 'Alpine lake', len: 30, sky: { preset: 'clear', time: 16, clouds: 0.45 }, fog: 0.35,
        land: { shape: 'alpine', height: 120, rough: 0.55, material: 'snow-rock', seed: 7, water: { on: true, level: -0.12, material: 'water' }, clear: 0.2 },
        layers: [{ kind: 'pines', density: 0.75, maxH: 0.25, maxSlope: 0.6 }, { kind: 'grass', density: 0.5, maxH: 0.1 }, { kind: 'rocks', density: 0.3 }],
        camera: { y: 30, drift: 0.2 },
      });
      case 'misty-forest': return scene({
        name: 'Misty forest', len: 30, sky: { preset: 'storm', time: 9, clouds: 0.8 }, fog: 0.75,
        land: { shape: 'hills', height: 55, material: 'meadow', seed: 12 },
        layers: [{ kind: 'trees', density: 0.9, clump: 0.35 }, { kind: 'pines', density: 0.6, clump: 0.5 }, { kind: 'grass', density: 0.7 }, { kind: 'rocks', density: 0.15 }],
        camera: { drift: 0.3 },
      });
      case 'desert-canyon': return scene({
        name: 'Desert canyon', len: 30, sky: { preset: 'clear', time: 18.2, clouds: 0.2 }, fog: 0.25,
        land: { shape: 'canyon', height: 90, rough: 0.5, material: 'sand', hue: 0, seed: 3 },
        layers: [{ kind: 'rocks', density: 0.35 }],
        camera: { y: 40 },
      });
      case 'tropical-islands': return scene({
        name: 'Tropical islands', len: 30, sky: { preset: 'clear', time: 13, clouds: 0.5 }, fog: 0.2,
        land: { shape: 'islands', height: 60, material: 'grass', seed: 5, water: { on: true, level: 0, material: 'water' }, clear: 0 },
        layers: [{ kind: 'trees', density: 0.6, minH: 0.05, clump: 0.3 }, { kind: 'grass', density: 0.5, minH: 0.03 }],
        camera: { y: 35, drift: 0.25 },
      });
      case 'rolling-meadow': return scene({
        name: 'Rolling meadow', len: 30, sky: { preset: 'clear', time: 11, clouds: 0.55 }, fog: 0.25,
        land: { shape: 'hills', height: 35, material: 'meadow', seed: 21 },
        layers: [{ kind: 'grass', density: 1, wind: 0.6 }, { kind: 'flowers', density: 0.6 }, { kind: 'trees', density: 0.25, clump: 0.75 }],
      });
      case 'dune-sea': return scene({
        name: 'Dune sea', len: 30, sky: { preset: 'clear', time: 19, clouds: 0.1 }, fog: 0.2,
        land: { shape: 'dunes', height: 40, material: 'sand', seed: 31 },
        layers: [{ kind: 'rocks', density: 0.08 }],
      });
      case 'alien-world': return scene({
        name: 'Alien world', len: 20, sky: { preset: 'acid-dawn', time: 7, clouds: 0.6 }, fog: 0.35, hueSpeed: 0.05,
        land: { shape: 'mountains', height: 70, material: 'psyche-bands', seed: 42, water: { on: true, level: -0.1, material: 'psyche-water' } },
        layers: [{ kind: 'mushrooms', density: 0.5, size: 1.4 }, { kind: 'crystals', density: 0.4 }, { kind: 'grass', density: 0.6, material: 'acid-grass' }],
        objects: [{ id: 'p1', type: 'sphere', x: 200, y: 320, z: 900, scale: 140, material: 'iridescent', motion: { kind: 'spin', amount: 0.2, speed: 0.2 } }],
      });
      default: return scene({ name: 'New scene', land: { shape: 'hills', height: 30 } });
    }
  }

  // 🎲 a random but good-looking landscape (Bryce-style): a land shape with matching ground, plants, water and sky.
  // r() is a 0..1 random source (Math.random in the app; seeded in tests).
  function randomLandscape(r = Math.random) {
    const one = (list) => list[Math.floor(r() * list.length) % list.length];
    const shape = one(['hills', 'mountains', 'alpine', 'valley', 'islands', 'canyon', 'dunes', 'plains']);
    const dry = shape === 'canyon' || shape === 'dunes';
    const wet = shape === 'islands' || (!dry && r() < 0.45);
    const height = { hills: 45, mountains: 90, alpine: 130, valley: 70, islands: 60, canyon: 90, dunes: 40, plains: 25 }[shape] * (0.7 + r() * 0.6);
    const material = dry ? 'sand' : shape === 'alpine' || (shape === 'mountains' && r() < 0.5) ? 'snow-rock' : one(['grass', 'meadow', 'grass', 'rock']);
    const layers = [];
    if (!dry) {
      layers.push({ kind: 'grass', density: 0.4 + r() * 0.6 });
      if (r() < 0.8) layers.push({ kind: one(['trees', 'pines']), density: 0.3 + r() * 0.6, clump: 0.3 + r() * 0.5, maxH: shape === 'alpine' ? 0.25 : 0.8 });
      if (r() < 0.4) layers.push({ kind: 'flowers', density: 0.3 + r() * 0.5 });
    }
    if (r() < 0.6) layers.push({ kind: 'rocks', density: 0.1 + r() * 0.3 });
    const time = one([7, 9, 12, 15, 17.5, 18.5, 19.2]);
    return scene({
      name: 'Random landscape', len: 30,
      sky: { preset: r() < 0.8 ? 'clear' : one(['storm', 'candy', 'evening-flame']), time, clouds: r() * 0.8 },
      fog: 0.15 + r() * 0.45,
      land: { shape, height, rough: 0.4 + r() * 0.3, material, seed: Math.floor(r() * 1e6), clear: 0.3,
        water: { on: wet, level: shape === 'islands' ? 0 : -0.1 - r() * 0.15, material: 'water' } },
      layers, camera: { y: 25 + r() * 30, drift: 0.2 },
    });
  }

  const api = {
    LAND_SHAPES, MATERIALS, SKIES, LAYER_KINDS, OBJECT_TYPES, MOTIONS, EASES, KEY_PROPS, CAM_PROPS, LAYER_MAX, STARTERS,
    scene, land, layer, object, heightAt, slopeAt, scatter, valueAt, objectAt, cameraAt, localTime, setKey, starter, randomLandscape, newId,
    noise: { hash2, vnoise, fbm, ridged },
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LumenSceneLab = api;
})(typeof self !== 'undefined' ? self : this);

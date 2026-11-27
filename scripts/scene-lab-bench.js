// Scene Lab dev bench (prototype only; paste into the console or load from the page).
// __meas('meadow' | 'forest' | 'flock' | 'under' | 'desert') sets a scene, lets it settle, then measures:
// fps from rAF (only meaningful while the page is visible), and median CPU / GPU ms per frame from the page's profiler.
window.__bench = async (sec = 4) => { const t0 = performance.now(); let n = 0, lastT = t0; const dts = [];
  await new Promise((res) => { const f = (now) => { n++; dts.push(now - lastT); lastT = now; if (now - t0 < sec * 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  dts.sort((a, b) => a - b); const el = (performance.now() - t0) / 1000;
  return { fps: +(n / el).toFixed(1), p50: +dts[dts.length >> 1].toFixed(1), p95: +dts[Math.floor(dts.length * .95)].toFixed(1), max: +dts[dts.length - 1].toFixed(1), pr: __proto.renderer.getPixelRatio() }; };
window.__set = (name) => { const P = __proto; P.opts.autoRes = false; P.opts.instant = true;
  if (name === 'meadow') { P.switchEnv('meadowlands', true); P.setCamMode('wander'); P.go('meadow', true); }
  if (name === 'forest') { P.switchEnv('meadowlands', true); P.setCamMode('wander'); P.go('forest', true); }
  if (name === 'flock') { P.switchEnv('meadowlands', true); P.go('meadow', true); P.setCamMode('flock'); }
  if (name === 'under') { P.switchEnv('ocean', true); P.setCamMode('wander'); P.go('kelpforest', true); }
  if (name === 'desert') { P.switchEnv('desert', true); P.setCamMode('wander'); P.go('scrub', true); P.setLife('caravan', true); P.setLife('nomads', true); } };
// GPU / CPU cost with frames driven back to back (works even when the pane is hidden or throttled: the GPU stays busy)
const yieldMC = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
window.__gpuBench = async (n = 150, extra = null) => { const R = __proto.renderer; R.setAnimationLoop(null); let t = performance.now(); window.__perf(true); window.__prof = true;
  window.__extraWork = extra; for (let i = 0; i < n; i++) { t += 1000 / 60; window.__frame(t); await yieldMC(); } window.__extraWork = null;
  for (let i = 0; i < 30; i++) { await yieldMC(); window.__profGpu(); }
  const r = window.__perf(); window.__prof = false; R.setAnimationLoop(window.__frame); return r; };
window.__cost = async (name, settle = 4000) => { if (name) __set(name); await new Promise((r) => setTimeout(r, settle)); return { name, ...(await __gpuBench()) }; };
window.__meas = async (name, settle = 5000) => { if (name) __set(name); await new Promise((r) => setTimeout(r, settle)); window.__perf(true); window.__prof = true;
  const b = await __bench(5); const r = window.__perf(); window.__prof = false; return { name, vis: document.visibilityState, ...b, ...r }; };
// camera smoothness on the app clock: frames driven at a fixed 1/60 s; reports RMS and peak angular acceleration of the view
// direction (rad/s²; lower = smoother, no snaps into or out of turns) and RMS position jerk (m/s³)
window.__camJerk = async (n = 600) => { const P = __proto, R = P.renderer; R.setAnimationLoop(null); let t = performance.now(); const F = [], Pp = [], dt = 1 / 60;
  for (let i = 0; i < n; i++) { t += 1000 / 60; window.__frame(t); const d = P.camera.getWorldDirection(new P.camera.position.constructor()); F.push(d.clone()); Pp.push(P.camera.position.clone()); if (i % 20 === 0) await yieldMC(); }
  R.setAnimationLoop(window.__frame);
  let sa = 0, pa = 0, sj = 0, k = 0;
  for (let i = 2; i < n - 1; i++) { const a = F[i + 1].clone().sub(F[i].clone().multiplyScalar(2)).add(F[i - 1]).length() / (dt * dt); sa += a * a; pa = Math.max(pa, a);
    const j = Pp[i + 1].clone().sub(Pp[i].clone().multiplyScalar(3)).add(Pp[i - 1].clone().multiplyScalar(3)).sub(Pp[i - 2]).length() / (dt * dt * dt); sj += j * j; k++; }
  return { angAccRms: +Math.sqrt(sa / k).toFixed(4), angAccPeak: +pa.toFixed(3), posJerkRms: +Math.sqrt(sj / k).toFixed(3) }; };

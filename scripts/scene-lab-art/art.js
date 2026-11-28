// Scene Lab: the owner's drawings. sheets/1.jpg … sheets/14.jpg are pages with up to four drawings each, laid out
// two by two and already upright. Each quarter of a sheet that has ink is one drawing: it is trimmed to its ink and
// kept as a coverage mask (0 = paper, 255 = ink).
export const SHEETS = 14;

export async function* artPieces(max = 720) { // yields { data: Uint8Array mask (bottom row first, for a GL texture), w, h, canvas (for viewing), sheet, quarter }
  for (let s = 1; s <= SHEETS; s++) {
    let img; try { img = new Image(); img.src = new URL(`./sheets/${s}.jpg`, import.meta.url).href; await img.decode(); } catch (e) { console.warn('sheet', s, e); continue; }
    const k = 400 / Math.max(img.width, img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, ink = (q, y) => { const p = (y * w + q) * 4; return (d[p] + d[p + 1] + d[p + 2]) / 3 < 150; };
    for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) {
      const X0 = Math.round(qx * w / 2), X1 = Math.round((qx + 1) * w / 2), Y0 = Math.round(qy * h / 2), Y1 = Math.round((qy + 1) * h / 2);
      // trim to the ink: rows and columns with more than a speck of it
      const rows = [], cols = new Array(X1 - X0).fill(0); let total = 0;
      for (let y = Y0; y < Y1; y++) { let n = 0; for (let q = X0; q < X1; q++) if (ink(q, y)) { n++; cols[q - X0]++; } rows.push(n); total += n; }
      if (total < (X1 - X0) * (Y1 - Y0) * .0012) continue; // an empty quarter
      const rmin = (X1 - X0) * .006, cmin = (Y1 - Y0) * .006;
      let a = 0, b = rows.length - 1, l = 0, r = cols.length - 1;
      while (a < b && rows[a] <= rmin) a++; while (b > a && rows[b] <= rmin) b--; while (l < r && cols[l] <= cmin) l++; while (r > l && cols[r] <= cmin) r--;
      const sx = (X0 + l - 1) / k, sy = (Y0 + a - 1) / k, sw = (r - l + 3) / k, sh = (b - a + 3) / k;
      const f = max / Math.max(sw, sh), ow = Math.max(8, Math.round(sw * f)), oh = Math.max(8, Math.round(sh * f));
      const o = document.createElement('canvas'); o.width = ow; o.height = oh; const ox = o.getContext('2d', { willReadFrequently: true });
      ox.fillStyle = '#fff'; ox.fillRect(0, 0, ow, oh); ox.drawImage(img, sx, sy, sw, sh, 0, 0, ow, oh);
      const px = ox.getImageData(0, 0, ow, oh).data, data = new Uint8Array(ow * oh);
      for (let y = 0; y < oh; y++) for (let q = 0; q < ow; q++) { const p = (y * ow + q) * 4, v = (px[p] + px[p + 1] + px[p + 2]) / 3; data[(oh - 1 - y) * ow + q] = Math.max(0, Math.min(255, (190 - v) * 2.2)); }
      yield { data, w: ow, h: oh, canvas: o, sheet: s, quarter: qy * 2 + qx + 1 };
    }
  }
}

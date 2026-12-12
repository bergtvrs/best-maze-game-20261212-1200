// Deterministic seeded random: the same seed always builds the same maze,
// so every run is fair, every screenshot is reproducible, and par times
// mean something. Mulberry32 — tiny, fast, good enough for labyrinths.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngInt(rng, n) {
  return Math.floor(rng() * n);
}

export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

// Stable per-cell hash for stone texture variation. Rendering uses this
// instead of the rng, so drawing a frame never perturbs generation.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

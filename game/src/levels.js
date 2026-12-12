// The five labyrinths of THREADBARE. Each level is a seeded maze that grows
// and gains one new trick: a locked gate, a portal pair, spike floors, and
// finally fog that swallows everything beyond a small circle of light.
// Par moves come from the true shortest route (key detour included); par
// time assumes a brisk walk with a few wrong turns forgiven.

export const LEVELS = [
  {
    n: 1, name: 'First Thread', w: 15, h: 11, seed: 1101,
    keys: 0, portals: false, spikes: 0, relics: 5, fog: 0, braid: 0.10,
    blurb: 'Learn the thread. Map the dark, find the green gate.',
  },
  {
    n: 2, name: 'The Locked Gate', w: 21, h: 15, seed: 2202,
    keys: 1, portals: false, spikes: 0, relics: 7, fog: 0, braid: 0.12,
    blurb: 'A crimson key hides off the true path. The gate needs it.',
  },
  {
    n: 3, name: 'Twin Portals', w: 27, h: 19, seed: 3303,
    keys: 1, portals: true, spikes: 0, relics: 9, fog: 0, braid: 0.13,
    blurb: 'Cyan rings fold the labyrinth in half. Use them or walk.',
  },
  {
    n: 4, name: 'Spike Floors', w: 33, h: 23, seed: 4404,
    keys: 1, portals: true, spikes: 14, relics: 11, fog: 0, braid: 0.14,
    blurb: 'Orange thorns cost five seconds a step. Tread carefully.',
  },
  {
    n: 5, name: 'The Blind Deep', w: 41, h: 27, seed: 5505,
    keys: 1, portals: true, spikes: 18, relics: 13, fog: 7.4, braid: 0.15,
    blurb: 'Fog eats the maze. Only the thread and the map remember.',
  },
];

// Score: a base purse per level, minus time and wasted steps, plus relics
// and map coverage. Finishing fast with a full map is the whole game.
export function computeScore(level, seconds, moves, parMoves, relicsGot, exploredPct) {
  const base = 4000 + level.n * 1500;
  const timePenalty = Math.floor(seconds) * 12;
  const movePenalty = Math.max(0, moves - parMoves) * 6;
  const relicBonus = relicsGot * 350;
  const mapBonus = Math.round(exploredPct) * 8;
  return Math.max(0, base - timePenalty - movePenalty + relicBonus + mapBonus);
}

// Three stars: finish, finish briskly, finish briskly with the hoard.
// Par is the optimal route, so the bands forgive real exploration.
export function starRating(seconds, parSeconds, moves, parMoves, relicsGot, relicsTotal) {
  let stars = 1;
  if (seconds <= parSeconds * 1.7 && moves <= parMoves * 2.3) stars = 2;
  if (seconds <= parSeconds * 1.2 && moves <= parMoves * 1.55 && relicsGot >= Math.ceil(relicsTotal * 0.6)) stars = 3;
  return stars;
}

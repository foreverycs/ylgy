import { BOARD_WIDTH, TILE_WIDTH, defineLevel, isUncovered, startGame, tileNames } from './game.ts';
import type { Kind, Level, Tile } from './game.ts';
import { seededRandom, shuffled } from './random.ts';

const tutorialKinds = ['a', 'c', 'w'] as const;
const tutorialCards: Tile[] = [
  ...[0, 1].flatMap(row => tutorialKinds.map((kind, column) => ({
    id: `0-${row * 3 + column}`,
    kind,
    x: 184 + 82 * column,
    y: 122 + 82 * row,
    layer: 0,
  }))),
  ...tutorialKinds.map((kind, column) => ({
    id: `1-${column}`,
    kind,
    x: 196 + 82 * column,
    y: 103,
    layer: 1,
  })),
];

export const tutorial = defineLevel({ id: 1 }, '初到牧场', tutorialCards, [
  '1-0', '0-0', '0-3', '1-1', '0-1', '0-4', '1-2', '0-2', '0-5',
]);

const layerSizes = [20, 12, 20, 12, 18, 12, 16, 10, 12, 6];
const topShapes = [
  ['0110', '1111', '0000'],
  ['1001', '1001', '0110'],
  ['0011', '0110', '1100'],
  ['1100', '1110', '0100'],
];
const dealPatterns = [
  [0, 1, 2, 0, 1, 3, 0, 4, 2, 2, 3, 1, 4, 3, 4],
  [0, 1, 0, 2, 3, 2, 2, 4, 3, 3, 4, 1, 1, 0, 4],
];
const allKinds = Object.keys(tileNames) as Kind[];

function challengePositions(random: () => number): Tile[] {
  const tiles: Tile[] = [];
  function add(x: number, y: number, layer: number, zone: Pick<Tile, 'reserve' | 'blindPile'> = {}) {
    tiles.push({ id: `t${tiles.length}`, kind: 'a', x, y, layer, ...zone });
  }
  const offset = (distance: number) => Math.round((random() * 2 - 1) * distance);
  const topShape = topShapes[Math.floor(random() * topShapes.length)];
  const mirror = random() < 0.5;
  for (const [layer, size] of layerSizes.entries()) {
    const shifted = layer % 2 === 1;
    const columns = shifted ? 4 : 5;
    const rows = shifted ? 3 : 4;
    const left = (shifted ? 158 : 122) + offset(7);
    const top = (shifted ? 54 : 16) + offset(7);
    const cells = Array.from({ length: columns * rows }, (_, cell) => cell);
    const selected = layer === layerSizes.length - 1
      ? cells.filter(cell => topShape[Math.floor(cell / columns)][cell % columns] === '1')
      : shuffled(cells, random).slice(0, size);
    for (const cell of selected) {
      const x = left + cell % columns * 72;
      add(mirror ? BOARD_WIDTH - TILE_WIDTH - x : x, top + Math.floor(cell / columns) * 77, layer);
    }
  }

  for (const edge of [28, 504]) {
    for (let row = 0; row < 3; row++) {
      const x = edge + offset(6);
      const y = 49 + 92 * row + offset(4);
      add(x, y, 0, { reserve: true });
      add(x + offset(5), y + 4, 1, { reserve: true });
    }
  }

  for (const [pile, depth] of shuffled([7, 7, 8, 8], random).entries()) {
    const x = 124 + 94 * pile + offset(5);
    const y = 337 + offset(3);
    for (let layer = 0; layer < depth; layer++) add(x, y, layer, { blindPile: pile });
  }
  return tiles;
}

export function createChallengeLevel(seed: number, date?: string): Level {
  const random = seededRandom(seed);
  const template = defineLevel(date ? { id: 'daily', date, seed } : { id: 2, seed },
    date ? '每日挑战' : '牧场大挑战', challengePositions(random));
  const remaining = startGame(template);
  const solution: string[] = [];
  while (remaining.board.size) {
    const available = template.tiles.filter(tile => isUncovered(remaining, tile.id));
    const main = available.filter(tile => !tile.reserve && tile.blindPile === undefined);
    const candidates = main.length && random() < 0.8 ? main : available;
    const chosen = candidates[Math.floor(random() * candidates.length)];
    solution.push(chosen.id);
    remaining.board.delete(chosen.id);
  }

  // 每 15 步交错消除五组牌，已知解法也要多次用满六格再凑第三张。
  const kindById = new Map<string, Kind>();
  const groups: Kind[] = [];
  for (let start = 0; start < solution.length; start += 15) {
    if (groups.length < 5) {
      const nextGroups = shuffled(allKinds, random);
      const currentKinds = new Set(groups);
      groups.push(...nextGroups.filter(kind => !currentKinds.has(kind)),
        ...nextGroups.filter(kind => currentKinds.has(kind)));
    }
    const kinds = groups.splice(0, 5);
    const pattern = dealPatterns[Math.floor(random() * dealPatterns.length)];
    pattern.forEach((kind, index) => kindById.set(solution[start + index], kinds[kind]));
  }
  const tiles = template.tiles.map(tile => ({ ...tile, kind: kindById.get(tile.id)! }));
  return { ...template, tiles, solution };
}

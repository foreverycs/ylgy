import { shuffled } from './random.ts';

export const BOARD_WIDTH = 600;
export const BOARD_HEIGHT = 420;
export const TILE_WIDTH = 68;
export const TILE_HEIGHT = 76;
export const TRAY_SIZE = 7;

export const tileNames = {
  a: '苹果', c: '胡萝卜', w: '麦穗', d: '雏菊',
  b: '铃铛', s: '小羊', m: '牛奶罐', y: '毛线球',
  n: '玉米', v: '白菜', r: '刷子', g: '手套',
  p: '水桶', h: '剪刀', l: '铲子', t: '树桩',
} as const;

export type Kind = keyof typeof tileNames;

export interface Tile {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  layer: number;
  reserve?: boolean;
  blindPile?: number;
}

type LevelInfo = { id: 1 } | { id: 2; seed: number } | { id: 'daily'; seed: number; date: string };

export type Level = LevelInfo & {
  title: string;
  tiles: Tile[];
  blockers: Map<string, string[]>;
  solution: string[];
};

export type Tool = 'undo' | 'aside' | 'shuffle' | 'revive';

type Move =
  | { type: 'pick'; tile: Tile; matchedSlots: number[] }
  | { type: 'undo'; tile: Tile }
  | { type: 'tool'; tool: Exclude<Tool, 'undo'> };

export interface Game {
  level: Level;
  board: Set<string>;
  tray: Tile[];
  aside: Tile[];
  status: 'playing' | 'won' | 'lost';
  lastMove: Move | null;
  previousMove: { tile: Tile; fromBoard: boolean; tray: Tile[]; aside: Tile[] } | null;
  usedTools: Set<Tool>;
}

export function defineLevel(info: LevelInfo, title: string, tiles: Tile[], solution: string[] = []): Level {
  const blockers = new Map(tiles.map(tile => [
    tile.id,
    tiles
      .filter(other => other.layer > tile.layer
        && Math.abs(tile.x - other.x) < TILE_WIDTH
        && Math.abs(tile.y - other.y) < TILE_HEIGHT)
      .map(other => other.id),
  ]));
  return { ...info, title, tiles, blockers, solution };
}

export function startGame(level: Level): Game {
  return {
    level,
    board: new Set(level.tiles.map(tile => tile.id)),
    tray: [],
    aside: [],
    status: 'playing',
    lastMove: null,
    previousMove: null,
    usedTools: new Set(),
  };
}

export function isUncovered(game: Game, id: string): boolean {
  return game.board.has(id)
    && !game.level.blockers.get(id)?.some(blocker => game.board.has(blocker));
}

export function canPick(game: Game, id: string): boolean {
  return game.status === 'playing' && (isUncovered(game, id) || game.aside.some(tile => tile.id === id));
}

export function pickTile(game: Game, id: string): Game {
  if (!canPick(game, id)) return game;

  const fromBoard = game.board.has(id);
  const tile = game.level.tiles.find(card => card.id === id)!;
  const board = fromBoard ? new Set(game.board) : game.board;
  const aside = fromBoard ? game.aside : game.aside.filter(card => card.id !== id);
  if (fromBoard) board.delete(id);
  const added = [...game.tray, tile];
  const matches = added.flatMap((card, index) => card.kind === tile.kind ? [index] : []);
  const matchedSlots = matches.length === 3 ? matches : [];
  const tray = matchedSlots.length ? added.filter(card => card.kind !== tile.kind) : added;

  let status: Game['status'] = 'playing';
  if (board.size === 0 && tray.length === 0 && aside.length === 0) status = 'won';
  else if (tray.length === TRAY_SIZE) status = 'lost';
  const previousMove = game.level.id !== 1 && !game.usedTools.has('undo') && status === 'playing'
    ? { tile, fromBoard, tray: game.tray, aside: game.aside }
    : null;
  return {
    ...game, board, tray, aside, status, previousMove,
    lastMove: { type: 'pick', tile, matchedSlots },
  };
}

export function canUseTool(game: Game, tool: Tool): boolean {
  if (game.level.id === 1 || game.usedTools.has(tool)) return false;
  if (tool === 'revive') return game.status === 'lost';
  if (game.status !== 'playing') return false;
  if (tool === 'undo') return game.previousMove !== null;
  if (tool === 'aside') return game.tray.length >= 3;
  const kinds = new Set(game.level.tiles.filter(tile => game.board.has(tile.id)).map(tile => tile.kind));
  return kinds.size > 1;
}

export function useTool(game: Game, tool: Tool, random = Math.random): Game {
  if (!canUseTool(game, tool)) return game;

  const updated = { ...game, usedTools: new Set([...game.usedTools, tool]), previousMove: null };
  if (tool === 'undo') {
    const { tile, fromBoard, tray, aside } = game.previousMove!;
    const board = fromBoard ? new Set(game.board).add(tile.id) : game.board;
    return { ...updated, board, tray, aside, lastMove: { type: 'undo', tile } };
  }
  const lastMove = { type: 'tool', tool } as const;
  if (tool === 'shuffle') {
    const remaining = game.level.tiles.filter(tile => game.board.has(tile.id));
    const kinds = shuffled(remaining.map(tile => tile.kind), random);
    if (remaining.every((tile, index) => tile.kind === kinds[index])) {
      const other = kinds.findIndex(kind => kind !== kinds[0]);
      [kinds[0], kinds[other]] = [kinds[other], kinds[0]];
    }
    const kindById = new Map(remaining.map((tile, index) => [tile.id, kinds[index]]));
    const tiles = game.level.tiles.map(tile => {
      const kind = kindById.get(tile.id);
      return kind ? { ...tile, kind } : tile;
    });
    return { ...updated, level: { ...game.level, tiles, solution: [] }, lastMove };
  }
  return {
    ...updated, lastMove, status: 'playing',
    tray: game.tray.slice(3),
    aside: [...game.aside, ...game.tray.slice(0, 3)],
  };
}

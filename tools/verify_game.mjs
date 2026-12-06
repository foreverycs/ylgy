import assert from 'node:assert/strict';
import { BOARD_HEIGHT, BOARD_WIDTH, TILE_HEIGHT, TILE_WIDTH, TRAY_SIZE, canPick, canUseTool, pickTile, startGame, useTool } from '../src/game.ts';
import { createChallengeLevel, tutorial } from '../src/levels.ts';
import { dailyDateAt } from '../src/daily.ts';
import { seededRandom } from '../src/random.ts';

function replay(game, route) {
  for (const id of route) {
    assert.ok(canPick(game, id), `回放走到了不可选的牌 ${id}`);
    game = pickTile(game, id);
    assert.equal(pickTile(game, id), game, '同一张牌只能入槽一次');
  }
  return game;
}

const tutorialOpening = startGame(tutorial);
assert.equal(tutorial.tiles.length, 9);
assert.equal(new Set(tutorial.tiles.map(card => card.kind)).size, 3);
assert.equal(pickTile(tutorialOpening, '0-0'), tutorialOpening, '遮挡牌不可入槽');
assert.equal(replay(tutorialOpening, tutorial.solution).status, 'won');
assert.equal(canUseTool(tutorialOpening, 'shuffle'), false);

const signatures = new Set();
const layouts = new Set();
const topShapes = new Set();
for (let index = 1; index <= 512; index++) {
  const seed = Math.imul(index, 2654435761) >>> 0;
  const level = createChallengeLevel(seed);
  assert.equal(level.tiles.length, 180);
  assert.equal(level.solution.length, 180);
  assert.equal(new Set(level.tiles.map(tile => tile.kind)).size, 16);
  assert.equal(level.tiles.filter(tile => tile.reserve).length, 12);
  const main = level.tiles.filter(tile => !tile.reserve && tile.blindPile === undefined);
  assert.equal(new Set(main.map(tile => tile.layer)).size, 10);
  const top = main.filter(tile => tile.layer === 9);
  const minX = Math.min(...top.map(tile => tile.x));
  const minY = Math.min(...top.map(tile => tile.y));
  topShapes.add(top.map(tile => `${tile.x - minX},${tile.y - minY}`).sort().join('/'));
  const dealt = startGame(level);
  const openingBlind = level.tiles.filter(tile => tile.blindPile !== undefined && canPick(dealt, tile.id));
  assert.equal(openingBlind.length, 4, '每堆盲牌只能选中顶牌');
  assert.ok(level.tiles.every(tile => tile.x >= 0 && tile.y >= 0
    && tile.x + TILE_WIDTH <= BOARD_WIDTH && tile.y + TILE_HEIGHT <= BOARD_HEIGHT));
  assert.equal(replay(dealt, level.solution).status, 'won', `种子 ${seed} 必须有解`);
  const physicalOrder = [...level.tiles].sort((a, b) => a.layer - b.layer || a.y - b.y || a.x - b.x);
  layouts.add(physicalOrder.map(({ x, y, layer }) => `${x},${y},${layer}`).join('/'));
  signatures.add(physicalOrder.map(tile => tile.kind).join(''));
}
assert.equal(signatures.size, 512, '样本中均出现不同的牌面组合');
assert.equal(layouts.size, 512, '样本中均出现不同的牌位坐标');
assert.ok(topShapes.size >= 4, '新增顶部堆叠轮廓');
console.log('两关回放通过，512 个挑战样本的布局和牌面各不相同，均可通关');

const sample = createChallengeLevel(917);
const opening = startGame(sample);
const sixSlots = replay(opening, sample.solution.slice(0, 6));
assert.equal(sixSlots.tray.length, 6);
const seventhId = sample.solution[6];
const matched = pickTile(sixSlots, seventhId);
assert.equal(matched.lastMove.matchedSlots.length, 3);
assert.equal(matched.tray.length, 4, '第七张如果成组，先消除再判满');
const restored = useTool(matched, 'undo');
assert.deepEqual(restored.board, sixSlots.board);
assert.deepEqual(restored.tray, sixSlots.tray);
assert.equal(useTool(pickTile(restored, seventhId), 'undo').usedTools.size, 1);
assert.equal(canUseTool(pickTile(restored, seventhId), 'undo'), false);

const aside = useTool(sixSlots, 'aside');
assert.deepEqual(aside.aside, sixSlots.tray.slice(0, 3));
assert.deepEqual(aside.tray, sixSlots.tray.slice(3));
assert.deepEqual(aside.board, sixSlots.board);
assert.equal(useTool(aside, 'aside'), aside);
const resumed = replay(aside, aside.aside.map(tile => tile.id));
assert.equal(resumed.aside.length, 0);
assert.equal(replay(resumed, sample.solution.slice(6)).status, 'won');

const badCard = sample.tiles.find(tile => canPick(sixSlots, tile.id)
  && sixSlots.tray.filter(card => card.kind === tile.kind).length < 2);
assert.ok(badCard);
const lost = pickTile(sixSlots, badCard.id);
assert.equal(lost.status, 'lost');
assert.equal(lost.tray.length, TRAY_SIZE);
assert.equal(canUseTool(lost, 'undo'), false);
const revived = useTool(lost, 'revive');
assert.equal(revived.status, 'playing');
assert.deepEqual(revived.board, lost.board);
assert.deepEqual(revived.aside, lost.tray.slice(0, 3));
assert.deepEqual(revived.tray, lost.tray.slice(3));
const doubleAside = useTool(revived, 'aside');
assert.equal(doubleAside.tray.length, 1);
assert.equal(doubleAside.aside.length, 6);

const taken = pickTile(doubleAside, doubleAside.aside[0].id);
const returned = useTool(taken, 'undo');
assert.deepEqual(returned.board, doubleAside.board);
assert.deepEqual(returned.tray, doubleAside.tray);
assert.deepEqual(returned.aside, doubleAside.aside);

const shuffled = useTool(returned, 'shuffle', seededRandom(17));
const kindsOnBoard = game => game.level.tiles.filter(tile => game.board.has(tile.id)).map(tile => tile.kind);
assert.notDeepEqual(kindsOnBoard(shuffled), kindsOnBoard(returned));
assert.deepEqual(kindsOnBoard(shuffled).sort(), kindsOnBoard(returned).sort(), '洗牌只交换剩余牌的图案');
assert.deepEqual(shuffled.board, returned.board);
assert.equal(shuffled.tray, returned.tray);
assert.equal(shuffled.aside, returned.aside);
assert.equal(shuffled.previousMove, null);
assert.equal(useTool(shuffled, 'shuffle'), shuffled);
assert.equal(startGame(createChallengeLevel(918)).usedTools.size, 0);
console.log('遮挡、重复选牌、第七格消除、暂存取回、撤回、洗牌和复活通过');

assert.equal(dailyDateAt(new Date('2026-12-31T15:59:59.999Z')), '2026-12-31');
assert.equal(dailyDateAt(new Date('2026-12-31T16:00:00.000Z')), '2027-01-01');
const daily = createChallengeLevel(917, '2026-12-06');
const retry = createChallengeLevel(918, '2026-12-06');
assert.equal(daily.id, 'daily');
assert.equal(retry.date, daily.date);
assert.notDeepEqual(retry.tiles, daily.tiles, '同一天重新挑战也要更换牌局');
assert.deepEqual(daily, createChallengeLevel(917, daily.date), '同一种子应可回放同一牌局');
assert.equal(replay(startGame(daily), daily.solution).status, 'won');
assert.equal(replay(startGame(retry), retry.solution).status, 'won');
console.log('每日挑战同日换局和北京时间换日通过');

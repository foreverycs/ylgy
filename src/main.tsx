import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BOARD_HEIGHT, BOARD_WIDTH, TILE_HEIGHT, TILE_WIDTH, TRAY_SIZE, canPick, canUseTool, isUncovered, pickTile, startGame, tileNames, useTool } from './game.ts';
import type { Kind, Level, Tile, Tool } from './game.ts';
import { createChallengeLevel, tutorial } from './levels.ts';
import { dailyDateAt } from './daily.ts';
import { seededRandom } from './random.ts';
import apple from './art/apple.png';
import carrot from './art/carrot.png';
import wheat from './art/wheat.png';
import daisy from './art/daisy.png';
import bell from './art/bell.png';
import sheep from './art/sheep.png';
import milk from './art/milk.png';
import yarn from './art/yarn.png';
import corn from './art/corn.png';
import cabbage from './art/cabbage.png';
import brush from './art/brush.png';
import mitten from './art/mitten.png';
import bucket from './art/bucket.png';
import scissors from './art/scissors.png';
import spade from './art/spade.png';
import stump from './art/stump.png';
import asideIcon from './art/tool-aside.png';
import undoIcon from './art/tool-undo.png';
import shuffleIcon from './art/tool-shuffle.png';
import './styles.css';

const art: Record<Kind, string> = {
  a: apple, c: carrot, w: wheat, d: daisy, b: bell, s: sheep, m: milk, y: yarn,
  n: corn, v: cabbage, r: brush, g: mitten, p: bucket, h: scissors, l: spade, t: stump,
};
const challengeKey = 'farm-triples:challenge';
const dailyKey = (date: string) => `farm-triples:daily-won:${date}`;
const toolNames: Record<Tool, string> = { aside: '移出三张', undo: '撤回', shuffle: '洗牌', revive: '复活' };
const toolButtons = ['aside', 'undo', 'shuffle'] as const;
const toolIcons = { aside: asideIcon, undo: undoIcon, shuffle: shuffleIcon };
const toolFeedback = { aside: '已移出三张牌', shuffle: '剩余牌堆已洗牌', revive: '已复活，腾出三格' } as const;
const selectableTile = 'button[data-tile-id]:not(:disabled)';

type Point = { x: number; y: number };

const arrowDirections: Partial<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

function tileCenter(button: HTMLButtonElement): Point {
  const { left, top, width, height } = button.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

function nearestTile(buttons: NodeListOf<HTMLButtonElement>, origin: Point, direction?: Point) {
  let nearest: HTMLButtonElement | undefined;
  let bestDistance = Infinity;
  for (const button of buttons) {
    const { x, y } = tileCenter(button);
    const dx = x - origin.x;
    const dy = y - origin.y;
    let distance = Math.hypot(dx, dy);
    if (direction) {
      const forward = dx * direction.x + dy * direction.y;
      if (forward <= 1) continue;
      const sideways = Math.abs(dx * direction.y + dy * direction.x);
      distance = forward + 2 * sideways;
    }
    if (distance < bestDistance) {
      nearest = button;
      bestDistance = distance;
    }
  }
  return nearest;
}

const favicon = document.createElement('link');
favicon.rel = 'icon';
favicon.href = sheep;
document.head.append(favicon);

function readProgress(key: string) {
  try {
    return localStorage.getItem(key) === 'yes';
  } catch {
    return false;
  }
}

function saveProgress(key: string) {
  try {
    localStorage.setItem(key, 'yes');
  } catch {
    // 浏览器禁用存储时，当前页面仍会保留进度。
  }
}

function TileArt({ kind }: { kind: Kind }) {
  return <img src={art[kind]} alt="" draggable={false} />;
}

function Rules({ challenge }: { challenge: boolean }) {
  return (
    <details className="rules">
      <summary>玩法说明</summary>
      <ol>
        <li>点击没有被遮挡的牌，把它放进卡槽。</li>
        <li>凑齐三张相同的牌就会消除。</li>
        <li>清空牌堆即可过关。消除后仍满七格就失败。</li>
        <li>键盘可用方向键切换可选牌，按 Enter 或空格出牌。</li>
        {challenge && <>
          <li>中央主牌最深。两边的保留牌可以留到后面配对，底部盲堆一次只露出顶牌。</li>
          <li>移出、撤回、洗牌各用一次。满槽时可以复活一次，移出的牌都要取回消除。</li>
        </>}
      </ol>
    </details>
  );
}

function App() {
  const [unlocked, setUnlocked] = useState(() => readProgress(challengeKey));
  const [completedDaily, setCompletedDaily] = useState<string | null>(null);
  const [game, setGame] = useState(() => startGame(tutorial));
  const panelRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDialogElement>(null);
  const resultDialogRef = useRef<HTMLDialogElement>(null);
  const resultRef = useRef<HTMLButtonElement>(null);
  const restoreBoardFocus = useRef<boolean | Point>(false);
  const lastSeed = useRef<number | null>(null);
  const levelId = game.level.id;
  const seed = game.level.id === 1 ? undefined : game.level.seed;
  const dailyDate = game.level.id === 'daily' ? game.level.date : null;
  const dailyCleared = dailyDate !== null && (dailyDate === completedDaily || game.status === 'won');
  const remaining = game.board.size + game.aside.length;
  const total = game.level.tiles.length;
  const collected = total - remaining - game.tray.length;
  const groups = collected / 3;
  const lastPick = game.lastMove?.type === 'pick' ? game.lastMove : null;
  const match = lastPick?.matchedSlots.length ? lastPick : null;
  const restoredTile = game.lastMove?.type === 'undo' ? game.lastMove.tile : null;
  const canRevive = canUseTool(game, 'revive');
  const lastSlot = game.status === 'playing' && game.tray.length === TRAY_SIZE - 1;
  const boardTiles = game.level.tiles.filter(tile => game.board.has(tile.id));
  const blindDepths = [0, 0, 0, 0];
  for (const { blindPile } of boardTiles) {
    if (blindPile !== undefined) blindDepths[blindPile]++;
  }

  useEffect(() => {
    if (game.status !== 'won') return;
    if (levelId === 1) {
      setUnlocked(true);
      saveProgress(challengeKey);
    }
    if (dailyDate) {
      setCompletedDaily(dailyDate);
      saveProgress(dailyKey(dailyDate));
    }
  }, [levelId, dailyDate, game.status]);

  useLayoutEffect(() => {
    const dialog = resultDialogRef.current;
    if (game.status !== 'playing') {
      if (dialog && !dialog.open) dialog.showModal();
      resultRef.current?.focus({ preventScroll: true });
      restoreBoardFocus.current = false;
      return;
    }
    if (dialog?.open) dialog.close();
    const focus = restoreBoardFocus.current;
    restoreBoardFocus.current = false;
    if (!focus || !panelRef.current) return;

    const cards = panelRef.current.querySelectorAll<HTMLButtonElement>(selectableTile);
    const restored = game.lastMove?.type === 'undo'
      ? panelRef.current.querySelector<HTMLButtonElement>(`${selectableTile}[data-tile-id="${game.lastMove.tile.id}"]`)
      : null;
    const nearby = typeof focus === 'object' ? nearestTile(cards, focus) : undefined;
    (restored ?? nearby ?? cards[0])?.focus();
  }, [game]);

  function openLevel(level: Level, focusBoard = false) {
    restoreBoardFocus.current = focusBoard;
    setGame(startGame(level));
  }

  function startChallenge(focusBoard: boolean, date?: string) {
    let seed = Math.floor(Math.random() * 0x100000000);
    if (seed === lastSeed.current) seed = (seed + 1) >>> 0;
    lastSeed.current = seed;
    if (date && readProgress(dailyKey(date))) setCompletedDaily(date);
    openLevel(createChallengeLevel(seed, date), focusBoard);
  }

  function openDaily(event: MouseEvent<HTMLButtonElement>) {
    const date = dailyDateAt();
    if (dailyDate === date) return;
    startChallenge(event.detail === 0, date);
  }

  function restart(event: MouseEvent<HTMLButtonElement>) {
    const focusBoard = event.detail === 0 || game.status !== 'playing';
    if (levelId === 1) openLevel(tutorial, focusBoard);
    else startChallenge(focusBoard, dailyDate ? dailyDateAt() : undefined);
  }

  function selectTile(event: MouseEvent<HTMLButtonElement>, id: string) {
    restoreBoardFocus.current = event.detail === 0 && tileCenter(event.currentTarget);
    setGame(current => current.level === game.level ? pickTile(current, id) : current);
  }

  function moveTileFocus(event: KeyboardEvent<HTMLElement>) {
    const direction = arrowDirections[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = event.target;
    if (!(button instanceof HTMLButtonElement) || !button.matches(selectableTile)) return;

    event.preventDefault();
    const cards = event.currentTarget.querySelectorAll<HTMLButtonElement>(selectableTile);
    nearestTile(cards, tileCenter(button), direction)?.focus();
  }

  function applyTool(event: MouseEvent<HTMLButtonElement>, tool: Tool) {
    restoreBoardFocus.current = event.detail === 0 || tool === 'revive';
    const seed = Math.floor(Math.random() * 0x100000000);
    setGame(current => current.level === game.level ? useTool(current, tool, seededRandom(seed)) : current);
  }

  function renderBoardTile(tile: Tile) {
    const pile = tile.blindPile;
    const blind = pile !== undefined;
    const uncovered = isUncovered(game, tile.id);
    if (blind && !uncovered) return null;
    const classes = ['tile', 'board-tile'];
    if (!uncovered) classes.push('covered');
    if (tile.reserve) classes.push('reserve-tile');
    if (blind) classes.push('blind-tile');
    if (restoredTile?.id === tile.id) classes.push('restored');
    const depth = blind ? blindDepths[pile] : 0;
    return (
      <button type="button" className={classes.join(' ')}
        key={`${seed ?? 'tutorial'}-${tile.id}`} data-tile-id={tile.id}
        aria-label={blind ? `盲牌堆 ${pile + 1}，${tileNames[tile.kind]}，剩余 ${depth} 张` : tileNames[tile.kind]}
        disabled={!uncovered || game.status !== 'playing'}
        onClick={event => selectTile(event, tile.id)}
        style={{
          left: `${100 * tile.x / BOARD_WIDTH}%`,
          top: `${100 * tile.y / BOARD_HEIGHT}%`,
          width: `${100 * TILE_WIDTH / BOARD_WIDTH}%`,
          height: `${100 * TILE_HEIGHT / BOARD_HEIGHT}%`,
          zIndex: blind ? 0 : tile.layer + 1,
        }}>
        {depth > 1 && <span className="blind-backs" aria-hidden="true" style={{ height: Math.min(depth - 1, 6) * 2 }} />}
        <TileArt kind={tile.kind} />
        {blind && <span className="blind-depth" aria-hidden="true">{depth}</span>}
      </button>
    );
  }

  const tutorialHint = groups === 0 ? '点亮色的牌，凑齐三张同图案'
    : '上层牌移走后，就能选下面的牌';

  return (
    <main className={levelId === 1 ? 'game-screen is-tutorial' : 'game-screen'}>
      <header className="game-hud">
        <button type="button" className="menu-button" aria-label="关卡与玩法" aria-haspopup="dialog"
          onClick={() => menuRef.current?.showModal()}>
          <span aria-hidden="true">⚙︎</span>
        </button>
        <div className="level-display">
          <h1 className="level-title">{game.level.title}</h1>
          {dailyDate
            ? <time className="daily-date" dateTime={dailyDate}>{dailyDate}</time>
            : <div className="level-steps" role="img" aria-label={`第 ${levelId} 关，共两关`}>
                <span className={levelId === 1 ? 'current' : 'done'} />
                <span className={levelId === 2 ? 'current' : ''} />
              </div>}
        </div>
        <button type="button" className="restart" onClick={restart}>
          <span aria-hidden="true">↻</span> {levelId === 1 ? '重开' : '换一局'}
        </button>
      </header>

      <section className="game-panel" ref={panelRef} aria-label="游戏" onKeyDown={moveTileFocus}>
        <div className="playfield">
          <div className="board-hud">
            <span className="count">剩余 <strong>{remaining}</strong> 张</span>
            {dailyCleared ? <span className="daily-cleared"><span aria-hidden="true">✓</span> 已通关</span>
              : <span className="cleared-count">已消除 <strong>{groups} / {total / 3}</strong> 组</span>}
          </div>
          <div className="board" data-seed={seed} aria-label="牌堆">
            {boardTiles.map(renderBoardTile)}
          </div>
          {levelId === 1 && game.status === 'playing' && (
            <p className="tutorial-hint"><TileArt kind="s" /> {tutorialHint}</p>
          )}
        </div>

        <section className={game.tray.length >= 6 ? 'tray-area tray-warning' : 'tray-area'} aria-label="收集槽">
          {game.aside.length > 0 && (
            <div className="aside-area" role="group" aria-label="暂存牌">
              <span>暂存</span>
              {game.aside.map(tile => (
                <button type="button" className="tile aside-tile" key={tile.id}
                  data-tile-id={tile.id} aria-label={`取回${tileNames[tile.kind]}`}
                  disabled={!canPick(game, tile.id)} onClick={event => selectTile(event, tile.id)}>
                  <TileArt kind={tile.kind} />
                </button>
              ))}
            </div>
          )}
          <div className="tray-caption">
            <span className="tray-status" aria-live="polite" aria-atomic="true">
              {lastSlot ? <span className="slot-alert">只剩 1 格</span>
                : match ? <span className="match" key={match.tile.id}>✓ 消除三张{tileNames[match.tile.kind]}</span>
                : restoredTile ? '已撤回上一步'
                : game.lastMove?.type === 'tool' ? toolFeedback[game.lastMove.tool] : null}
            </span>
            <span className="tray-count">{game.tray.length} / {TRAY_SIZE}</span>
          </div>
          <div className="wood-tray">
            <ol className="tray">
              {Array.from({ length: TRAY_SIZE }, (_, index) => {
                const tile = game.tray[index];
                const arriving = !match && tile && tile.id === lastPick?.tile.id;
                return <li key={index} className={lastSlot && index === TRAY_SIZE - 1 ? 'last-slot' : undefined}
                  aria-label={tile ? tileNames[tile.kind] : '空位'}>
                  {tile && <span key={tile.id} className={arriving ? 'tile tray-tile arriving' : 'tile tray-tile'}><TileArt kind={tile.kind} /></span>}
                  {match?.matchedSlots.includes(index) && (
                    <span className="tile tray-tile clearing" key={`match-${match.tile.id}`} aria-hidden="true">
                      <TileArt kind={match.tile.kind} />
                    </span>
                  )}
                </li>;
              })}
            </ol>
            <div className="tray-rail" aria-hidden="true">
              {Array.from({ length: TRAY_SIZE + 1 }, (_, index) => <span key={index} />)}
            </div>
          </div>
          <div className="tool-bar" role="group" aria-label="道具">
            {toolButtons.map(tool => {
              const usesLeft = game.usedTools.has(tool) ? 0 : 1;
              return <button type="button" className="tool" key={tool}
                disabled={!canUseTool(game, tool)}
                aria-label={levelId === 1 ? `${toolNames[tool]}，挑战关可用` : `${toolNames[tool]}，剩余 ${usesLeft} 次`}
                onClick={event => applyTool(event, tool)}>
                <img src={toolIcons[tool]} alt="" draggable={false} />
                <span>{toolNames[tool]}</span>
                {levelId !== 1 && <span className="tool-uses" aria-hidden="true">{usesLeft}</span>}
              </button>;
            })}
          </div>
        </section>
      </section>

      <dialog className="game-dialog menu-dialog" ref={menuRef} aria-labelledby="menu-title">
        <div className="menu-heading">
          <TileArt kind="s" />
          <h2 id="menu-title">牧场叠叠乐</h2>
          <button type="button" className="close-menu" aria-label="关闭菜单" onClick={() => menuRef.current?.close()}>×</button>
        </div>
        <nav className="level-switcher" aria-label="选择关卡">
          <button type="button" aria-current={levelId === 1 ? 'step' : undefined}
            onClick={event => {
              menuRef.current?.close();
              if (levelId !== 1) openLevel(tutorial, event.detail === 0);
            }}>
            <span>教学关</span><span className="level-menu-note" aria-hidden="true">第 1 关</span>
          </button>
          <button type="button" aria-current={levelId === 2 ? 'step' : undefined} disabled={!unlocked}
            aria-label={unlocked ? '挑战关' : '挑战关，通关教学关后解锁'}
            onClick={event => {
              menuRef.current?.close();
              if (levelId !== 2) startChallenge(event.detail === 0);
            }}>
            <span>挑战关</span><span className="level-menu-note" aria-hidden="true">{unlocked ? '第 2 关' : '通关教学后解锁'}</span>
          </button>
          <button type="button" aria-current={levelId === 'daily' ? 'step' : undefined}
            onClick={event => {
              menuRef.current?.close();
              openDaily(event);
            }}>
            每日挑战
          </button>
        </nav>
        <Rules challenge={levelId !== 1} />
      </dialog>

      <dialog className="game-dialog result" ref={resultDialogRef} aria-labelledby="result-title"
        onCancel={event => event.preventDefault()}>
        {game.status !== 'playing' && (
          <div className="result-content">
            <TileArt kind={game.status === 'won' ? 's' : 'b'} />
            <h2 id="result-title">{game.status === 'won' ? '过关啦！' : '卡槽满了'}</h2>
            <p>{canRevive ? '复活会暂存三张牌，腾出三个槽位。'
              : game.status === 'lost' ? `已消除 ${groups} / ${total / 3} 组。`
              : levelId === 1 ? '挑战关已解锁。'
              : dailyDate ? `已完成 ${dailyDate} 的每日挑战。` : '你清空了牧场的所有牌。'}</p>
            <div className="result-actions">
              {canRevive && <button type="button" className="primary" ref={resultRef}
                onClick={event => applyTool(event, 'revive')}>复活一次</button>}
              {game.status === 'won' && levelId === 1
                ? <button type="button" className="primary" ref={resultRef}
                    onClick={() => startChallenge(true)}>下一关</button>
                : <button type="button" className={canRevive ? 'secondary' : 'primary'}
                    ref={canRevive ? undefined : resultRef} onClick={restart}>换一局</button>}
              {levelId !== 1 && !canRevive
                && <button type="button" className="secondary" onClick={() => openLevel(tutorial, true)}>回教学关</button>}
              </div>
          </div>
        )}
      </dialog>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

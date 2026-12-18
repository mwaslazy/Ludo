import React from 'react';
import { Crown, Star } from 'lucide-react';
import {
  type GameState,
  getTokenCoord,
  SEAT_META,
  SEAT_ORDER,
  type SeatColor,
  type TokenState,
} from '../game/engine';
import { TeardropPawn } from './TeardropPawn';

interface LudoBoardProps {
  gameState: GameState;
  hoppingTokenKey: string | null;
  capturedTokenKey: string | null;
  onSelectToken: (tokenId: number) => void;
}

const STAR_CELLS = new Set(['8,2', '2,6', '6,12', '12,8']);

function getCellStyling(row: number, col: number): {
  bg: string;
  startSeat?: SeatColor;
  arrowDir?: 'up' | 'right' | 'down' | 'left';
  turnArrowColor?: string;
  isStar?: boolean;
} {
  // Colored Start Squares with Ludo King directional arrows
  if (row === 13 && col === 6) return { bg: 'bg-[#00A651] text-white', startSeat: 'green', arrowDir: 'up' };
  if (row === 6 && col === 1) return { bg: 'bg-[#F6C90E] text-slate-900', startSeat: 'yellow', arrowDir: 'right' };
  if (row === 1 && col === 8) return { bg: 'bg-[#0095E8] text-white', startSeat: 'blue', arrowDir: 'down' };
  if (row === 8 && col === 13) return { bg: 'bg-[#EA2A2B] text-white', startSeat: 'red', arrowDir: 'left' };

  // Home Stretch Lanes
  if (col === 7 && row >= 9 && row <= 13) return { bg: 'bg-[#00A651]' };
  if (row === 7 && col >= 1 && col <= 5) return { bg: 'bg-[#F6C90E]' };
  if (col === 7 && row >= 1 && row <= 5) return { bg: 'bg-[#0095E8]' };
  if (row === 7 && col >= 9 && col <= 13) return { bg: 'bg-[#EA2A2B]' };

  // Outer Home-Entry Turn Arrows (subtle authentic Ludo King arrows)
  if (row === 14 && col === 7) return { bg: 'bg-white', arrowDir: 'up', turnArrowColor: '#00A651' };
  if (row === 7 && col === 0) return { bg: 'bg-white', arrowDir: 'right', turnArrowColor: '#D97706' };
  if (row === 0 && col === 7) return { bg: 'bg-white', arrowDir: 'down', turnArrowColor: '#0095E8' };
  if (row === 7 && col === 14) return { bg: 'bg-white', arrowDir: 'left', turnArrowColor: '#EA2A2B' };

  // Safe Star Cells
  const key = `${row},${col}`;
  if (STAR_CELLS.has(key)) {
    return { bg: 'bg-white', isStar: true };
  }

  return { bg: 'bg-white' };
}

function isInCornerYard(row: number, col: number): SeatColor | null {
  if (row >= 9 && row <= 14 && col >= 0 && col <= 5) return 'green';
  if (row >= 0 && row <= 5 && col >= 0 && col <= 5) return 'yellow';
  if (row >= 0 && row <= 5 && col >= 9 && col <= 14) return 'blue';
  if (row >= 9 && row <= 14 && col >= 9 && col <= 14) return 'red';
  return null;
}

function isInCenterHome(row: number, col: number): boolean {
  return row >= 6 && row <= 8 && col >= 6 && col <= 8;
}

const ARROW_ROTATION: Record<'up' | 'right' | 'down' | 'left', number> = {
  up: 0,
  right: 90,
  down: 180,
  left: 270,
};

export const LudoBoard: React.FC<LudoBoardProps> = ({
  gameState,
  hoppingTokenKey,
  capturedTokenKey,
  onSelectToken,
}) => {
  const legalTokenIds = new Set(gameState.legalMoves.map((m) => m.tokenId));
  const isHumanMoveTurn =
    gameState.phase === 'WAIT_MOVE' &&
    gameState.seats[gameState.activeSeat].controller === 'human';

  const allTokens: TokenState[] = SEAT_ORDER.flatMap((seat) =>
    gameState.seats[seat].controller === 'off' ? [] : gameState.tokens[seat]
  );

  const coordGroups = new Map<string, TokenState[]>();
  for (const token of allTokens) {
    const coord = getTokenCoord(token);
    const key = `${coord.row.toFixed(2)},${coord.col.toFixed(2)}`;
    const group = coordGroups.get(key) || [];
    group.push(token);
    coordGroups.set(key, group);
  }

  const trackCells: React.ReactNode[] = [];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      if (isInCornerYard(row, col) || isInCenterHome(row, col)) continue;
      const cell = getCellStyling(row, col);
      trackCells.push(
        <div
          key={`cell-${row}-${col}`}
          style={{
            gridRowStart: row + 1,
            gridColumnStart: col + 1,
          }}
          className={`relative border-[0.5px] border-slate-400/80 flex items-center justify-center ${cell.bg}`}
        >
          {cell.isStar && gameState.rules.safeStarsEnabled && (
            <Star
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-slate-100 text-slate-500 stroke-[2]"
              aria-hidden="true"
            />
          )}
          {cell.startSeat && cell.arrowDir && (
            <Star
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white/25 text-white stroke-[2]"
              aria-hidden="true"
            />
          )}
          {!cell.startSeat && cell.turnArrowColor && cell.arrowDir && (
            <svg
              viewBox="0 0 24 24"
              style={{
                transform: `rotate(${ARROW_ROTATION[cell.arrowDir]}deg)`,
                color: cell.turnArrowColor,
              }}
              className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current opacity-85"
              aria-hidden="true"
            >
              <path d="M12 4l-6 6h4v10h4V10h4z" />
            </svg>
          )}
        </div>
      );
    }
  }

  const renderYard = (
    seat: SeatColor,
    rowStart: number,
    colStart: number
  ) => {
    const meta = SEAT_META[seat];
    const config = gameState.seats[seat];
    const isActive = gameState.activeSeat === seat && gameState.phase !== 'GAME_OVER';
    const winRank = gameState.winners.indexOf(seat);
    const isOff = config.controller === 'off';

    return (
      <div
        key={`yard-${seat}`}
        style={{
          gridRow: `${rowStart} / span 6`,
          gridColumn: `${colStart} / span 6`,
          backgroundColor: meta.hex,
        }}
        className={`relative border border-slate-700/50 transition-opacity ${
          isOff ? 'opacity-35 grayscale' : ''
        } ${isActive ? 'ring-3 ring-inset ring-white/85' : ''}`}
      >
        {/* Crisp white Ludo King inner courtyard (no heavy inset blur shadow to prevent grid artifacts) */}
        <div className="absolute inset-[11%] bg-white rounded-md border border-slate-400/55 grid grid-cols-2 grid-rows-2 place-items-center">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              style={{
                backgroundColor: meta.hex,
                borderColor: meta.darkHex,
              }}
              className="w-[58%] h-[58%] rounded-full border-2 shadow-inner flex items-center justify-center"
            >
              <span
                style={{ backgroundColor: meta.hex }}
                className="w-[56%] h-[56%] rounded-full border-[2px] border-[#6B1D1D]/70"
              />
            </div>
          ))}
        </div>

        {/* Bold Outlined Corner Label matching Ludo King screenshot */}
        <div
          className={`absolute left-1 right-1 ${
            rowStart === 1 ? 'top-[2px]' : 'bottom-[2px]'
          } flex items-center justify-center gap-1 px-1 pointer-events-none leading-none`}
        >
          <span className="text-[11px] sm:text-xs font-extrabold text-white ludo-text-outline truncate">
            {config.name}
            {config.controller === 'bot' ? ' (Bot)' : ''}
          </span>
          {winRank >= 0 && (
            <span className="text-[10px] font-black text-amber-300 ludo-text-outline">
              #{winRank + 1}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full max-w-[min(99vw,440px)] sm:max-w-[min(94vw,520px)] lg:max-w-[540px] mx-auto aspect-square p-[3px] sm:p-1.5 rounded-xl bg-gradient-to-br from-[#FFE066] via-[#F5B700] to-[#9A5B08] shadow-[0_12px_34px_rgba(2,10,36,0.72)]">
      <div
        data-testid="ludo-board"
        className="relative w-full h-full bg-white rounded-[9px] overflow-hidden border border-slate-700/60 grid grid-cols-15 grid-rows-15"
      >
        {/* 4 Corner Yards */}
        {renderYard('yellow', 1, 1)}
        {renderYard('blue', 1, 10)}
        {renderYard('green', 10, 1)}
        {renderYard('red', 10, 10)}

        {/* 52 Track + 20 Home Stretch Cells */}
        {trackCells}

        {/* Center 3x3 Home Goal */}
        <div
          style={{ gridRow: '7 / span 3', gridColumn: '7 / span 3' }}
          className="relative border border-slate-600 bg-white overflow-hidden flex items-center justify-center"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full block">
            <polygon points="0,0 100,0 50,50" fill="#0095E8" stroke="#1E293B" strokeWidth="1.2" />
            <polygon points="100,0 100,100 50,50" fill="#EA2A2B" stroke="#1E293B" strokeWidth="1.2" />
            <polygon points="0,100 100,100 50,50" fill="#00A651" stroke="#1E293B" strokeWidth="1.2" />
            <polygon points="0,0 0,100 50,50" fill="#F6C90E" stroke="#1E293B" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="18" fill="#FEF3C7" stroke="#92400E" strokeWidth="2.4" />
          </svg>
          <Crown
            className="absolute w-4 h-4 sm:w-5 sm:h-5 text-amber-600 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {/* Tokens Overlay Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {allTokens.map((token) => {
            const coord = getTokenCoord(token);
            const groupKey = `${coord.row.toFixed(2)},${coord.col.toFixed(2)}`;
            const group = coordGroups.get(groupKey) || [token];
            const indexInGroup = group.findIndex(
              (t) => t.seat === token.seat && t.id === token.id
            );
            const stackCount = group.length;

            let offsetX = 0;
            let offsetY = 0;
            if (stackCount === 2) {
              offsetX = indexInGroup === 0 ? -0.18 : 0.18;
            } else if (stackCount >= 3) {
              const angle = (indexInGroup / stackCount) * Math.PI * 2;
              offsetX = Math.cos(angle) * 0.22;
              offsetY = Math.sin(angle) * 0.22;
            }

            const leftPct = ((coord.col + 0.5 + offsetX) / 15) * 100;
            const topPct = ((coord.row + 0.5 + offsetY) / 15) * 100;

            const isLegal =
              isHumanMoveTurn &&
              token.seat === gameState.activeSeat &&
              legalTokenIds.has(token.id);
            const tokenKey = `${token.seat}-${token.id}`;
            const isHopping = hoppingTokenKey === tokenKey;
            const isCaptured = capturedTokenKey === tokenKey;
            const meta = SEAT_META[token.seat];
            const scaleClass = stackCount > 1 ? 'scale-[0.82]' : 'scale-100';

            return (
              <button
                key={tokenKey}
                type="button"
                disabled={!isLegal}
                onClick={() => isLegal && onSelectToken(token.id)}
                aria-label={
                  isLegal
                    ? `Move ${meta.label} token ${token.id + 1}`
                    : `${meta.label} token ${token.id + 1}`
                }
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  transition:
                    'left 140ms cubic-bezier(0.16, 1, 0.3, 1), top 140ms cubic-bezier(0.16, 1, 0.3, 1)',
                  zIndex: isLegal ? 30 : token.seat === gameState.activeSeat ? 20 : 10,
                }}
                className={`absolute -translate-x-1/2 pointer-events-auto flex items-center justify-center focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  token.progress === -1 ? '-translate-y-[66%]' : '-translate-y-[58%]'
                } ${
                  isLegal
                    ? 'w-[7.2%] h-[8.6%] cursor-pointer'
                    : 'w-[6.1%] h-[7.3%] cursor-default'
                }`}
              >
                {/* Rotating Ludo King gear halo beneath legal movable pawns */}
                {isLegal && (
                  <svg
                    viewBox="0 0 40 40"
                    className="absolute -bottom-[14%] w-[105%] h-[88%] text-slate-900/85 animate-spin-slow pointer-events-none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="20"
                      cy="20"
                      r="15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4.5"
                      strokeDasharray="5 3.4"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="15"
                      fill="none"
                      stroke="#FACC15"
                      strokeWidth="1.6"
                    />
                  </svg>
                )}

                <span
                  className={`relative w-full h-full flex items-center justify-center ${scaleClass} ${
                    isLegal ? 'animate-legal-pulse' : ''
                  } ${isHopping ? 'animate-token-hop' : ''} ${
                    isCaptured ? 'animate-capture-shake' : ''
                  }`}
                >
                  <TeardropPawn color={meta.hex} darkColor={meta.darkHex} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Bot } from 'lucide-react';
import { type GameState, SEAT_META, type SeatColor } from '../game/engine';
import { TeardropPawn } from './TeardropPawn';

interface PlayerDiceDockProps {
  seat: SeatColor;
  gameState: GameState;
  isRolling: boolean;
  isAnimatingMove: boolean;
  align: 'left' | 'right';
  onRollDice: () => void;
}

const DICE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Final 3D cube rotation showing face N (1..6) cleanly toward the user */
const FACE_ROTATIONS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(90deg) rotateY(0deg)',
  6: 'rotateX(0deg) rotateY(180deg)',
};

const DiceFacePips: React.FC<{ value: number }> = ({ value }) => {
  const pips = DICE_PIPS[value] || DICE_PIPS[6];
  const isRedPip = value === 1 || value === 6;

  return (
    <div className="w-full h-full grid grid-cols-3 grid-rows-3 p-[3px] sm:p-[4px] gap-[1px] place-items-center">
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`rounded-full ${
            value === 1 ? 'w-1.5 h-1.5 sm:w-2 sm:h-2' : 'w-[4px] h-[4px] sm:w-[5px] sm:h-[5px]'
          } ${
            pips.includes(idx)
              ? isRedPip
                ? 'bg-red-600 shadow-[inset_0_1px_1px_rgba(0,0,0,0.4)]'
                : 'bg-slate-900 shadow-[inset_0_1px_1px_rgba(0,0,0,0.4)]'
              : 'bg-transparent'
          }`}
        />
      ))}
    </div>
  );
};

export const PlayerDiceDock: React.FC<PlayerDiceDockProps> = ({
  seat,
  gameState,
  isRolling,
  isAnimatingMove,
  align,
  onRollDice,
}) => {
  const meta = SEAT_META[seat];
  const seatConfig = gameState.seats[seat];
  const isOff = seatConfig.controller === 'off';
  const isActive =
    gameState.activeSeat === seat && gameState.phase !== 'GAME_OVER' && !isOff;
  const isHuman = seatConfig.controller === 'human';
  const canRoll =
    isActive &&
    isHuman &&
    gameState.phase === 'WAIT_ROLL' &&
    !isRolling &&
    !isAnimatingMove;

  const winRank = gameState.winners.indexOf(seat);
  const homeCount = gameState.tokens[seat].filter((t) => t.progress === 56).length;
  const shownDie = gameState.diceValue ?? 6;
  const cubeSizeHalf = 'var(--cube-half)';

  /* Ludo King socket: ONLY shows the 3D dice for the player whose turn is active; hidden for all others */
  const diceSocket = (
    <button
      type="button"
      disabled={!canRoll}
      onClick={onRollDice}
      data-testid={`dice-btn-${seat}`}
      aria-label={
        canRoll
          ? `Roll dice for ${seatConfig.name}`
          : isActive
          ? `${seatConfig.name} active dice (${shownDie})`
          : `${seatConfig.name} waiting tray`
      }
      className={`relative w-[38px] h-[38px] sm:w-[46px] sm:h-[46px] p-[2px] rounded-lg shrink-0 transition-transform ${
        canRoll
          ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] shadow-[0_0_14px_rgba(250,204,21,0.75)] hover:scale-105 active:scale-95 cursor-pointer'
          : isActive
          ? 'bg-gradient-to-b from-[#FDE68A] to-[#B45309] cursor-default'
          : 'bg-gradient-to-b from-[#E7B55C] to-[#9A6A1E] cursor-default'
      }`}
    >
      <div
        className={`w-full h-full rounded-[6px] flex items-center justify-center relative overflow-visible ${
          isActive
            ? 'bg-gradient-to-b from-[#FCE7E7] to-[#F3C5C5]'
            : 'bg-gradient-to-b from-[#F7D2D2] to-[#E6B3B3] shadow-inner'
        }`}
      >
        {isActive && (
          <>
            {/* Dynamic shadow beneath bouncing 3D die */}
            <span
              className={`absolute bottom-1 w-6 sm:w-7 h-1.5 sm:h-2 rounded-full bg-black/40 blur-[2px] pointer-events-none ${
                isRolling ? 'animate-dice-shadow-bounce' : ''
              }`}
              aria-hidden="true"
            />

            {/* Real 6-faced 3D Ivory Dice Cube */}
            <div className="dice-scene w-[26px] h-[26px] sm:w-[32px] sm:h-[32px] [--cube-half:13px] sm:[--cube-half:16px] flex items-center justify-center">
              <div
                data-testid={`active-dice-cube-${seat}`}
                style={{
                  transform: isRolling ? undefined : FACE_ROTATIONS[shownDie] || FACE_ROTATIONS[6],
                  transition: isRolling ? undefined : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={`dice-cube relative w-[26px] h-[26px] sm:w-[32px] sm:h-[32px] ${
                  isRolling ? 'animate-dice-roll-3d' : ''
                }`}
              >
                {/* Face 1 (Front) */}
                <div
                  style={{ transform: `rotateY(0deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={1} />
                </div>
                {/* Face 6 (Back) */}
                <div
                  style={{ transform: `rotateY(180deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={6} />
                </div>
                {/* Face 3 (Right) */}
                <div
                  style={{ transform: `rotateY(90deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={3} />
                </div>
                {/* Face 4 (Left) */}
                <div
                  style={{ transform: `rotateY(-90deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={4} />
                </div>
                {/* Face 2 (Top) */}
                <div
                  style={{ transform: `rotateX(90deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={2} />
                </div>
                {/* Face 5 (Bottom) */}
                <div
                  style={{ transform: `rotateX(-90deg) translateZ(${cubeSizeHalf})` }}
                  className="absolute inset-0 rounded-[5px] bg-gradient-to-br from-white via-[#FAF8F2] to-[#E6DFD1] border border-slate-400/80 shadow-inner backface-hidden"
                >
                  <DiceFacePips value={5} />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </button>
  );

  /* Royal-blue wing with Ludo King teardrop avatar + name + 4 home dots */
  const avatarWing = (
    <div
      className={`flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 ${
        align === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      }`}
    >
      <div className="w-5 h-6 sm:w-6 sm:h-7 shrink-0 flex items-center justify-center">
        <TeardropPawn color={meta.hex} darkColor={meta.darkHex} />
      </div>

      <div
        className={`min-w-0 flex-1 flex flex-col justify-center ${
          align === 'right' ? 'items-end' : 'items-start'
        }`}
      >
        <div className="flex items-center gap-0.5 max-w-full">
          <span className="text-[10px] sm:text-xs font-extrabold text-white ludo-text-outline truncate">
            {isOff ? 'Off' : seatConfig.name}
          </span>
          {seatConfig.controller === 'bot' && !isOff && (
            <Bot className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300 shrink-0" aria-hidden="true" />
          )}
        </div>

        <div className="mt-0.5 flex items-center gap-1">
          <div className="flex items-center gap-0.5" aria-label={`${homeCount} of 4 home`}>
            {[0, 1, 2, 3].map((pip) => (
              <span
                key={pip}
                style={{
                  backgroundColor: pip < homeCount ? meta.hex : 'rgba(255,255,255,0.2)',
                  borderColor: pip < homeCount ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
                }}
                className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full border"
              />
            ))}
          </div>

          {winRank >= 0 ? (
            <span className="text-[9px] sm:text-[10px] font-black text-amber-300 leading-none">
              #{winRank + 1}
            </span>
          ) : isActive ? (
            <span className="text-[9px] sm:text-[10px] font-black text-amber-300 leading-none">
              {isRolling
                ? 'Rolling...'
                : gameState.phase === 'WAIT_MOVE'
                ? 'Move'
                : isHuman
                ? 'Roll'
                : 'Bot...'}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid={`player-dock-${seat}`}
      className={`h-full rounded-xl p-[2px] transition-all min-w-0 ${
        isOff
          ? 'bg-slate-600/40 opacity-35'
          : isActive
          ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#B45309] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
          : 'bg-gradient-to-b from-[#FDE68A]/90 via-[#EAB308]/85 to-[#92400E]/85 shadow-[0_4px_10px_rgba(0,0,0,0.4)]'
      }`}
    >
      <div
        className={`h-full rounded-[10px] px-1 sm:px-1.5 py-1 flex items-center gap-1 sm:gap-1.5 ${
          isActive
            ? 'bg-gradient-to-b from-[#1D5FD4] to-[#0E368A]'
            : 'bg-gradient-to-b from-[#1447A6] to-[#0A296D]'
        }`}
      >
        {align === 'left' ? (
          <>
            {diceSocket}
            {avatarWing}
          </>
        ) : (
          <>
            {avatarWing}
            {diceSocket}
          </>
        )}
      </div>
    </div>
  );
};

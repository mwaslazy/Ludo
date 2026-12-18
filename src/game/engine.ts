export type SeatColor = 'green' | 'yellow' | 'blue' | 'red';
export type SeatController = 'human' | 'bot' | 'off';

export interface SeatConfig {
  color: SeatColor;
  name: string;
  controller: SeatController;
}

export interface HouseRules {
  extraTurnOnSix: boolean;
  captureBonusTurn: boolean;
  safeStarsEnabled: boolean;
  autoMoveSingleOption: boolean;
  threeSixesForfeit: boolean;
  oneTokenOut: boolean;
}

export interface TokenState {
  id: number; // 0..3
  seat: SeatColor;
  /** -1 = yard, 0..50 = outer track progress, 51..55 = home stretch, 56 = completed home */
  progress: number;
}

export type TurnPhase = 'WAIT_ROLL' | 'WAIT_MOVE' | 'GAME_OVER';

export interface MoveOption {
  tokenId: number;
  fromProgress: number;
  toProgress: number;
  exitsYard: boolean;
  entersHome: boolean;
  capturedTokens: { seat: SeatColor; tokenId: number }[];
  landsOnSafe: boolean;
}

export interface MoveResolution {
  nextState: GameState;
  move: MoveOption;
  stepPath: number[]; // progress values stepped through for hop animation
  winnerJustFinished: SeatColor | null;
}

export interface GameState {
  seats: Record<SeatColor, SeatConfig>;
  seatOrder: SeatColor[];
  tokens: Record<SeatColor, TokenState[]>;
  activeSeat: SeatColor;
  phase: TurnPhase;
  diceValue: number | null;
  consecutiveSixes: number;
  legalMoves: MoveOption[];
  winners: SeatColor[];
  rules: HouseRules;
  turnCount: number;
  lastEventText: string;
}

export interface BoardCoord {
  row: number;
  col: number;
}

export const SEAT_ORDER: SeatColor[] = ['green', 'yellow', 'blue', 'red'];

export const SEAT_META: Record<
  SeatColor,
  {
    label: string;
    defaultName: string;
    hex: string;
    lightHex: string;
    darkHex: string;
    startTrackIndex: number;
    homeStretchCoords: BoardCoord[];
    homeTriangleCenter: BoardCoord;
    yardTokenCoords: BoardCoord[];
  }
> = {
  green: {
    label: 'Green',
    defaultName: 'Player 1',
    hex: '#00A651',
    lightHex: '#DCFCE7',
    darkHex: '#04783B',
    startTrackIndex: 0,
    homeStretchCoords: [
      { row: 13, col: 7 },
      { row: 12, col: 7 },
      { row: 11, col: 7 },
      { row: 10, col: 7 },
      { row: 9, col: 7 },
    ],
    homeTriangleCenter: { row: 8.15, col: 7 },
    yardTokenCoords: [
      { row: 10.3, col: 1.3 },
      { row: 10.3, col: 3.7 },
      { row: 12.7, col: 1.3 },
      { row: 12.7, col: 3.7 },
    ],
  },
  yellow: {
    label: 'Yellow',
    defaultName: 'Player 2',
    hex: '#F6C90E',
    lightHex: '#FEF9C3',
    darkHex: '#C29200',
    startTrackIndex: 13,
    homeStretchCoords: [
      { row: 7, col: 1 },
      { row: 7, col: 2 },
      { row: 7, col: 3 },
      { row: 7, col: 4 },
      { row: 7, col: 5 },
    ],
    homeTriangleCenter: { row: 7, col: 5.85 },
    yardTokenCoords: [
      { row: 1.3, col: 1.3 },
      { row: 1.3, col: 3.7 },
      { row: 3.7, col: 1.3 },
      { row: 3.7, col: 3.7 },
    ],
  },
  blue: {
    label: 'Blue',
    defaultName: 'Player 3',
    hex: '#0095E8',
    lightHex: '#DBEAFE',
    darkHex: '#0369A1',
    startTrackIndex: 26,
    homeStretchCoords: [
      { row: 1, col: 7 },
      { row: 2, col: 7 },
      { row: 3, col: 7 },
      { row: 4, col: 7 },
      { row: 5, col: 7 },
    ],
    homeTriangleCenter: { row: 5.85, col: 7 },
    yardTokenCoords: [
      { row: 1.3, col: 10.3 },
      { row: 1.3, col: 12.7 },
      { row: 3.7, col: 10.3 },
      { row: 3.7, col: 12.7 },
    ],
  },
  red: {
    label: 'Red',
    defaultName: 'Bot Red',
    hex: '#EA2A2B',
    lightHex: '#FEE2E2',
    darkHex: '#B91C1C',
    startTrackIndex: 39,
    homeStretchCoords: [
      { row: 7, col: 13 },
      { row: 7, col: 12 },
      { row: 7, col: 11 },
      { row: 7, col: 10 },
      { row: 7, col: 9 },
    ],
    homeTriangleCenter: { row: 7, col: 8.15 },
    yardTokenCoords: [
      { row: 10.3, col: 10.3 },
      { row: 10.3, col: 12.7 },
      { row: 12.7, col: 10.3 },
      { row: 12.7, col: 12.7 },
    ],
  },
};

export const OUTER_TRACK_COORDS: BoardCoord[] = [
  // 0..4: Green start upward
  { row: 13, col: 6 },
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // 5..10: Left arm bottom edge
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 },
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // 11: Left edge turn
  { row: 7, col: 0 },
  // 12..17: Left arm top edge (13 = Yellow start)
  { row: 6, col: 0 },
  { row: 6, col: 1 },
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // 18..23: Top arm left edge (21 = Star)
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 },
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // 24: Top edge turn
  { row: 0, col: 7 },
  // 25..30: Top arm right edge (26 = Blue start)
  { row: 0, col: 8 },
  { row: 1, col: 8 },
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // 31..36: Right arm top edge (34 = Star)
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 },
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // 37: Right edge turn
  { row: 7, col: 14 },
  // 38..43: Right arm bottom edge (39 = Red start)
  { row: 8, col: 14 },
  { row: 8, col: 13 },
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // 44..49: Bottom arm right edge (47 = Star)
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 },
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // 50..51: Bottom edge turn
  { row: 14, col: 7 },
  { row: 14, col: 6 },
];

export const START_TRACK_INDICES = new Set([0, 13, 26, 39]);
export const STAR_TRACK_INDICES = new Set([8, 21, 34, 47]);
export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const DEFAULT_HOUSE_RULES: HouseRules = {
  extraTurnOnSix: true,
  captureBonusTurn: true,
  safeStarsEnabled: true,
  autoMoveSingleOption: true,
  threeSixesForfeit: true,
  oneTokenOut: false,
};

export type MatchPresetId = '2p' | '3p' | '3p1b' | '1p3b' | '2p2b' | '4p';

export function createPresetSeats(
  preset: MatchPresetId
): Record<SeatColor, SeatConfig> {
  switch (preset) {
    case '2p':
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Player 2', controller: 'off' },
        blue: { color: 'blue', name: 'Player 3', controller: 'human' },
        red: { color: 'red', name: 'Player 4', controller: 'off' },
      };
    case '3p':
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Player 2', controller: 'human' },
        blue: { color: 'blue', name: 'Player 3', controller: 'human' },
        red: { color: 'red', name: 'Player 4', controller: 'off' },
      };
    case '1p3b':
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Bot Yellow', controller: 'bot' },
        blue: { color: 'blue', name: 'Bot Blue', controller: 'bot' },
        red: { color: 'red', name: 'Bot Red', controller: 'bot' },
      };
    case '2p2b':
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Player 2', controller: 'human' },
        blue: { color: 'blue', name: 'Bot Blue', controller: 'bot' },
        red: { color: 'red', name: 'Bot Red', controller: 'bot' },
      };
    case '4p':
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Player 2', controller: 'human' },
        blue: { color: 'blue', name: 'Player 3', controller: 'human' },
        red: { color: 'red', name: 'Player 4', controller: 'human' },
      };
    case '3p1b':
    default:
      return {
        green: { color: 'green', name: 'Player 1', controller: 'human' },
        yellow: { color: 'yellow', name: 'Player 2', controller: 'human' },
        blue: { color: 'blue', name: 'Player 3', controller: 'human' },
        red: { color: 'red', name: 'Bot Red', controller: 'bot' },
      };
  }
}

export function createInitialGameState(
  seats: Record<SeatColor, SeatConfig> = createPresetSeats('3p1b'),
  rules: HouseRules = DEFAULT_HOUSE_RULES
): GameState {
  const activeSeats = SEAT_ORDER.filter((c) => seats[c].controller !== 'off');
  const seatOrder = activeSeats.length >= 2 ? activeSeats : (['green', 'red'] as SeatColor[]);

  const oneOut = !!rules.oneTokenOut;
  const tokens: Record<SeatColor, TokenState[]> = {
    green: createSeatTokens('green', oneOut),
    yellow: createSeatTokens('yellow', oneOut),
    blue: createSeatTokens('blue', oneOut),
    red: createSeatTokens('red', oneOut),
  };

  return {
    seats,
    seatOrder,
    tokens,
    activeSeat: seatOrder[0],
    phase: 'WAIT_ROLL',
    diceValue: null,
    consecutiveSixes: 0,
    legalMoves: [],
    winners: [],
    rules: { ...rules },
    turnCount: 1,
    lastEventText: `${seats[seatOrder[0]].name}'s turn — Roll the dice!`,
  };
}

function createSeatTokens(seat: SeatColor, oneTokenOut = false): TokenState[] {
  return [0, 1, 2, 3].map((id) => ({
    id,
    seat,
    progress: oneTokenOut && id === 0 ? 0 : -1,
  }));
}

export function getOuterTrackIndex(seat: SeatColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (SEAT_META[seat].startTrackIndex + progress) % 52;
}

export function getTokenCoord(token: TokenState): BoardCoord {
  const meta = SEAT_META[token.seat];
  if (token.progress === -1) {
    return meta.yardTokenCoords[token.id];
  }
  if (token.progress >= 0 && token.progress <= 50) {
    const idx = getOuterTrackIndex(token.seat, token.progress)!;
    return OUTER_TRACK_COORDS[idx];
  }
  if (token.progress >= 51 && token.progress <= 55) {
    return meta.homeStretchCoords[token.progress - 51];
  }
  return meta.homeTriangleCenter;
}

export function isTrackIndexSafe(trackIndex: number, rules: HouseRules): boolean {
  if (START_TRACK_INDICES.has(trackIndex)) return true;
  if (rules.safeStarsEnabled && STAR_TRACK_INDICES.has(trackIndex)) return true;
  return false;
}

export function getLegalMoves(
  state: GameState,
  seat: SeatColor,
  diceValue: number
): MoveOption[] {
  const seatTokens = state.tokens[seat];
  const moves: MoveOption[] = [];

  for (const token of seatTokens) {
    if (token.progress === 56) continue; // Already home

    if (token.progress === -1) {
      if (diceValue === 6) {
        const startTrack = SEAT_META[seat].startTrackIndex;
        moves.push({
          tokenId: token.id,
          fromProgress: -1,
          toProgress: 0,
          exitsYard: true,
          entersHome: false,
          capturedTokens: [], // Start tile is always safe
          landsOnSafe: isTrackIndexSafe(startTrack, state.rules),
        });
      }
      continue;
    }

    const toProgress = token.progress + diceValue;
    if (toProgress > 56) continue; // Needs exact roll to enter home

    const entersHome = toProgress === 56;
    let capturedTokens: { seat: SeatColor; tokenId: number }[] = [];
    let landsOnSafe = entersHome || toProgress >= 51;

    if (toProgress <= 50) {
      const targetTrackIdx = getOuterTrackIndex(seat, toProgress)!;
      landsOnSafe = isTrackIndexSafe(targetTrackIdx, state.rules);
      if (!landsOnSafe) {
        for (const otherSeat of state.seatOrder) {
          if (otherSeat === seat) continue;
          for (const otherToken of state.tokens[otherSeat]) {
            const otherIdx = getOuterTrackIndex(otherSeat, otherToken.progress);
            if (otherIdx !== null && otherIdx === targetTrackIdx) {
              capturedTokens.push({ seat: otherSeat, tokenId: otherToken.id });
            }
          }
        }
      }
    }

    moves.push({
      tokenId: token.id,
      fromProgress: token.progress,
      toProgress,
      exitsYard: false,
      entersHome,
      capturedTokens,
      landsOnSafe,
    });
  }

  return moves;
}

export function getNextActiveSeat(state: GameState, currentSeat: SeatColor): SeatColor {
  const idx = state.seatOrder.indexOf(currentSeat);
  for (let offset = 1; offset <= state.seatOrder.length; offset++) {
    const candidate = state.seatOrder[(idx + offset) % state.seatOrder.length];
    if (!state.winners.includes(candidate)) {
      return candidate;
    }
  }
  return currentSeat;
}

const CRYPTO_UINT32_MAX_UNBIASED = 0x1_0000_0000 - (0x1_0000_0000 % 6);
const CRYPTO_ROLL_BUF = new Uint32Array(1);

export function rollDiceValue(rng?: () => number): number {
  if (!rng && typeof globalThis.crypto?.getRandomValues === 'function') {
    while (true) {
      globalThis.crypto.getRandomValues(CRYPTO_ROLL_BUF);
      const sample = CRYPTO_ROLL_BUF[0];
      if (sample < CRYPTO_UINT32_MAX_UNBIASED) {
        return (sample % 6) + 1;
      }
    }
  }
  const value = (rng ?? Math.random)();
  return Math.min(6, Math.max(1, Math.floor(value * 6) + 1));
}

export function applyDiceRoll(state: GameState, diceValue: number): GameState {
  if (state.phase !== 'WAIT_ROLL') return state;

  const nextConsecutiveSixes = diceValue === 6 ? state.consecutiveSixes + 1 : 0;

  if (state.rules.threeSixesForfeit && nextConsecutiveSixes >= 3) {
    const nextSeat = getNextActiveSeat(state, state.activeSeat);
    return {
      ...state,
      diceValue,
      consecutiveSixes: 0,
      legalMoves: [],
      activeSeat: nextSeat,
      phase: 'WAIT_ROLL',
      turnCount: state.turnCount + 1,
      lastEventText: `${state.seats[state.activeSeat].name} rolled three 6s — turn forfeited!`,
    };
  }

  const legalMoves = getLegalMoves(state, state.activeSeat, diceValue);
  if (legalMoves.length === 0) {
    const nextSeat = getNextActiveSeat(state, state.activeSeat);
    return {
      ...state,
      diceValue,
      consecutiveSixes: 0,
      legalMoves: [],
      activeSeat: nextSeat,
      phase: 'WAIT_ROLL',
      turnCount: state.turnCount + 1,
      lastEventText: `${state.seats[state.activeSeat].name} rolled ${diceValue} — no legal moves.`,
    };
  }

  return {
    ...state,
    diceValue,
    consecutiveSixes: nextConsecutiveSixes,
    legalMoves,
    phase: 'WAIT_MOVE',
    lastEventText: `${state.seats[state.activeSeat].name} rolled ${diceValue}! Choose a token.`,
  };
}

export function applyMove(state: GameState, tokenId: number): MoveResolution | null {
  if (state.phase !== 'WAIT_MOVE') return null;
  const move = state.legalMoves.find((m) => m.tokenId === tokenId);
  if (!move) return null;

  const seat = state.activeSeat;
  const nextTokens: Record<SeatColor, TokenState[]> = {
    green: state.tokens.green.map((t) => ({ ...t })),
    yellow: state.tokens.yellow.map((t) => ({ ...t })),
    blue: state.tokens.blue.map((t) => ({ ...t })),
    red: state.tokens.red.map((t) => ({ ...t })),
  };

  // Move active token
  const movingToken = nextTokens[seat].find((t) => t.id === tokenId)!;
  movingToken.progress = move.toProgress;

  // Send captured opponent tokens back to yard
  for (const cap of move.capturedTokens) {
    const capToken = nextTokens[cap.seat].find((t) => t.id === cap.tokenId);
    if (capToken) {
      capToken.progress = -1;
    }
  }

  // Step path for smooth hop animation
  const stepPath: number[] = [];
  if (move.exitsYard) {
    stepPath.push(0);
  } else {
    for (let p = move.fromProgress + 1; p <= move.toProgress; p++) {
      stepPath.push(p);
    }
  }

  // Check if active seat just finished all 4 tokens
  const allHome = nextTokens[seat].every((t) => t.progress === 56);
  const nextWinners = allHome && !state.winners.includes(seat)
    ? [...state.winners, seat]
    : state.winners;
  const winnerJustFinished = allHome && !state.winners.includes(seat) ? seat : null;

  // Determine if match is over (when all but 1 active seat finished, or first winner in 4-seat? Standard Ludo King continues until 1 player remains OR finishes when N-1 finish; let's end when N-1 finish or all finish, and celebrate 1st place!)
  const remainingSeats = state.seatOrder.filter((s) => !nextWinners.includes(s));
  const isGameOver = remainingSeats.length <= 1;
  const finalWinners = isGameOver && remainingSeats.length === 1
    ? [...nextWinners, remainingSeats[0]]
    : nextWinners;

  // Determine bonus turn (rolled 6, captured opponent, or completed token into home)
  const earnedBonusTurn =
    !allHome &&
    ((state.rules.extraTurnOnSix && state.diceValue === 6) ||
      (state.rules.captureBonusTurn && move.capturedTokens.length > 0) ||
      move.entersHome);

  let nextSeat = seat;
  let nextConsecutiveSixes = state.consecutiveSixes;

  if (!earnedBonusTurn || allHome) {
    nextSeat = getNextActiveSeat(
      { ...state, winners: finalWinners },
      seat
    );
    nextConsecutiveSixes = 0;
  }

  let eventMsg = `${state.seats[seat].name} moved token ${tokenId + 1}.`;
  if (move.capturedTokens.length > 0) {
    const capNames = move.capturedTokens.map((c) => state.seats[c.seat].name).join(', ');
    eventMsg = `${state.seats[seat].name} captured ${capNames}! Bonus roll!`;
  } else if (move.entersHome) {
    eventMsg = `${state.seats[seat].name} got a token HOME!`;
  } else if (move.exitsYard) {
    eventMsg = `${state.seats[seat].name} entered the board!`;
  }
  if (winnerJustFinished) {
    eventMsg = `${state.seats[seat].name} finished in #${finalWinners.indexOf(seat) + 1} place!`;
  }

  const nextState: GameState = {
    ...state,
    tokens: nextTokens,
    activeSeat: isGameOver ? seat : nextSeat,
    phase: isGameOver ? 'GAME_OVER' : 'WAIT_ROLL',
    diceValue: state.diceValue,
    consecutiveSixes: nextConsecutiveSixes,
    legalMoves: [],
    winners: finalWinners,
    turnCount: state.turnCount + 1,
    lastEventText: eventMsg,
  };

  return {
    nextState,
    move,
    stepPath,
    winnerJustFinished,
  };
}

/**
 * Smart-enough Bot AI scoring heuristic:
 * 1. Capture opponent (+120)
 * 2. Enter home center (+100)
 * 3. Exit yard on 6 (+75)
 * 4. Enter safe star/home stretch (+45)
 * 5. Advance furthest token / escape danger behind (+progress)
 */
export function chooseBotMove(state: GameState): MoveOption | null {
  if (state.legalMoves.length === 0) return null;
  if (state.legalMoves.length === 1) return state.legalMoves[0];

  const seat = state.activeSeat;
  let bestMove = state.legalMoves[0];
  let bestScore = -Infinity;

  for (const move of state.legalMoves) {
    let score = 0;

    if (move.capturedTokens.length > 0) {
      score += 120 * move.capturedTokens.length;
    }
    if (move.entersHome) {
      score += 100;
    }
    if (move.exitsYard) {
      score += 75;
    }
    if (move.toProgress >= 51 && move.fromProgress < 51) {
      score += 55;
    }
    if (move.landsOnSafe && !move.exitsYard) {
      score += 35;
    }

    // Check if leaving a safe tile while an opponent is within 6 steps ahead of target
    if (move.fromProgress >= 0 && move.fromProgress <= 50) {
      const fromTrack = getOuterTrackIndex(seat, move.fromProgress)!;
      if (isTrackIndexSafe(fromTrack, state.rules) && !move.landsOnSafe) {
        score -= 12;
      }
    }

    // Danger check at destination
    if (move.toProgress <= 50 && !move.landsOnSafe) {
      const destTrack = getOuterTrackIndex(seat, move.toProgress)!;
      for (const otherSeat of state.seatOrder) {
        if (otherSeat === seat) continue;
        for (const opp of state.tokens[otherSeat]) {
          const oppTrack = getOuterTrackIndex(otherSeat, opp.progress);
          if (oppTrack !== null) {
            const distBehind = (destTrack - oppTrack + 52) % 52;
            if (distBehind >= 1 && distBehind <= 6) {
              score -= 22;
            }
          }
        }
      }
    }

    // Slightly favor advancing lead token
    score += move.toProgress * 0.4;

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

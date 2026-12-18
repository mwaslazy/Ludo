import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDiceRoll,
  applyMove,
  chooseBotMove,
  createInitialGameState,
  createPresetSeats,
  DEFAULT_HOUSE_RULES,
  getLegalMoves,
  getOuterTrackIndex,
  getTokenCoord,
  OUTER_TRACK_COORDS,
  rollDiceValue,
  SAFE_TRACK_INDICES,
} from './engine';

test('default preset creates 3 humans and 1 bot with green active first', () => {
  const state = createInitialGameState();
  assert.equal(state.seats.green.controller, 'human');
  assert.equal(state.seats.yellow.controller, 'human');
  assert.equal(state.seats.blue.controller, 'human');
  assert.equal(state.seats.red.controller, 'bot');
  assert.equal(state.activeSeat, 'green');
  assert.equal(state.phase, 'WAIT_ROLL');
  assert.equal(OUTER_TRACK_COORDS.length, 52);
});

test('rolling <6 with all tokens in yard advances turn clockwise', () => {
  const state = createInitialGameState();
  const afterRoll = applyDiceRoll(state, 4);
  assert.equal(afterRoll.phase, 'WAIT_ROLL');
  assert.equal(afterRoll.activeSeat, 'yellow');
});

test('rolling 6 lets token exit yard to start square and grants bonus turn', () => {
  const state = createInitialGameState();
  const afterRoll = applyDiceRoll(state, 6);
  assert.equal(afterRoll.phase, 'WAIT_MOVE');
  assert.equal(afterRoll.legalMoves.length, 4);

  const res = applyMove(afterRoll, 0);
  assert.ok(res);
  assert.equal(res.move.exitsYard, true);
  assert.equal(res.nextState.tokens.green[0].progress, 0);
  assert.equal(res.nextState.activeSeat, 'green'); // Extra turn on 6
  assert.equal(res.nextState.phase, 'WAIT_ROLL');
});

test('capture sends opponent token back to yard unless on safe star tile', () => {
  const state = createInitialGameState();
  // Put green token at progress 9 -> track index 9 (unsafe)
  // Yellow start is 13; progress 10 for green is track 10. Let's test track 14 (Yellow progress 1) vs Green progress 14
  state.tokens.green[0].progress = 10; // track 10
  state.tokens.yellow[0].progress = 49; // (13 + 49) % 52 = 10!Wait: 13+49=62 -> 10!
  assert.equal(getOuterTrackIndex('green', 10), 10);
  assert.equal(getOuterTrackIndex('yellow', 49), 10);

  // Move green from 6 -> 10 on roll 4
  state.tokens.green[0].progress = 6;
  const rolled = applyDiceRoll(state, 4);
  const res = applyMove(rolled, 0)!;
  assert.equal(res.move.capturedTokens.length, 1);
  assert.equal(res.move.capturedTokens[0].seat, 'yellow');
  assert.equal(res.nextState.tokens.yellow[0].progress, -1); // Back to yard!
  assert.equal(res.nextState.activeSeat, 'green'); // Capture bonus turn!

  // Now verify safe star square protects opponent (track 8 = green progress 8)
  const safeState = createInitialGameState();
  safeState.tokens.green[0].progress = 4;
  safeState.tokens.yellow[0].progress = 47; // (13 + 47) % 52 = 8 (star square!)
  assert.equal(SAFE_TRACK_INDICES.has(8), true);
  const safeRoll = applyDiceRoll(safeState, 4);
  const safeRes = applyMove(safeRoll, 0)!;
  assert.equal(safeRes.move.capturedTokens.length, 0);
  assert.equal(safeRes.nextState.tokens.yellow[0].progress, 47);
});

test('exact roll required for home completion and 4 tokens home wins', () => {
  const state = createInitialGameState(createPresetSeats('1p3b'));
  state.tokens.green[0].progress = 56;
  state.tokens.green[1].progress = 56;
  state.tokens.green[2].progress = 56;
  state.tokens.green[3].progress = 54;

  // Rolling 3 overshoots 56 -> illegal
  const overMoves = getLegalMoves(state, 'green', 3);
  assert.equal(overMoves.length, 0);

  // Rolling 2 enters home (54 + 2 = 56)
  const rolled = applyDiceRoll(state, 2);
  assert.equal(rolled.legalMoves.length, 1);
  const res = applyMove(rolled, 3)!;
  assert.equal(res.move.entersHome, true);
  assert.equal(res.winnerJustFinished, 'green');
  assert.equal(res.nextState.winners[0], 'green');
});

test('bot AI prioritizes capture move over plain advance', () => {
  const state = createInitialGameState(createPresetSeats('1p3b'));
  state.activeSeat = 'yellow';
  state.tokens.yellow[0].progress = 10; // track 23
  state.tokens.yellow[1].progress = 20; // track 33
  state.tokens.green[0].progress = 27; // track 27 -> yellow progress 14 = track 27!
  const rolled = applyDiceRoll(state, 4);
  const chosen = chooseBotMove(rolled);
  assert.ok(chosen);
  assert.equal(chosen.tokenId, 0);
  assert.equal(chosen.capturedTokens.length, 1);
});

test('token coordinate mapping covers yard, track, home stretch, and center', () => {
  const yardCoord = getTokenCoord({ id: 0, seat: 'green', progress: -1 });
  assert.ok(yardCoord.row >= 9 && yardCoord.col <= 5);
  const startCoord = getTokenCoord({ id: 0, seat: 'green', progress: 0 });
  assert.deepEqual(startCoord, { row: 13, col: 6 });
  const stretchCoord = getTokenCoord({ id: 0, seat: 'green', progress: 51 });
  assert.deepEqual(stretchCoord, { row: 13, col: 7 });
});

test('2P/3P presets and oneTokenOut mode configure active seats and starting tokens', () => {
  const twoPlayer = createInitialGameState(createPresetSeats('2p'), {
    ...DEFAULT_HOUSE_RULES,
    oneTokenOut: true,
  });
  assert.deepEqual(twoPlayer.seatOrder, ['green', 'blue']);
  assert.equal(twoPlayer.tokens.green[0].progress, 0);
  assert.equal(twoPlayer.tokens.green[1].progress, -1);

  const threePlayer = createInitialGameState(createPresetSeats('3p'));
  assert.deepEqual(threePlayer.seatOrder, ['green', 'yellow', 'blue']);
});

test('rollDiceValue produces unbiased uniform distribution across faces 1 to 6', () => {
  assert.equal(rollDiceValue(() => 0), 1);
  assert.equal(rollDiceValue(() => 0.999999), 6);

  const counts = [0, 0, 0, 0, 0, 0];
  const totalRolls = 12000;
  for (let i = 0; i < totalRolls; i++) {
    const face = rollDiceValue();
    assert.ok(Number.isInteger(face) && face >= 1 && face <= 6);
    counts[face - 1]++;
  }
  for (const count of counts) {
    assert.ok(
      count >= 1750 && count <= 2250,
      `Expected natural uniform ~2000 count per face, got ${count}`
    );
  }
});

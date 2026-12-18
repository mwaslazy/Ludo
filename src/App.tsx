import { useCallback, useEffect, useRef, useState } from 'react';
import { Crown, Maximize2, RotateCcw, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { audioCacheStore, type SoundClipMeta } from './audio/cacheStore';
import { naturalLudoAudio, resumeSharedAudioContext } from './audio/naturalLudoAudio';
import {
  incrementUsageCount,
  loadSoundboardConfig,
  saveSoundboardConfig,
  type SoundboardConfig,
  soundboardEngine,
  type SoundPadBinding,
} from './audio/soundboardEngine';
import { BottomControlBar } from './components/BottomControlBar';
import { LudoBoard } from './components/LudoBoard';
import { MatchSetupModal } from './components/MatchSetupModal';
import { PlayerDiceDock } from './components/PlayerDiceDock';
import { SoundManagerModal } from './components/SoundManagerModal';
import { TopSoundboard } from './components/TopSoundboard';
import {
  applyDiceRoll,
  applyMove,
  chooseBotMove,
  createInitialGameState,
  type GameState,
  type HouseRules,
  rollDiceValue,
  SEAT_META,
  type SeatColor,
  type SeatConfig,
} from './game/engine';
import { useFullscreen } from './hooks/useFullscreen';
import { useOnlineStatus } from './hooks/usePWAInstall';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const isOnline = useOnlineStatus();
  const { isFullscreen, fullscreenError, clearFullscreenError, enterFullscreen } =
    useFullscreen();

  useEffect(() => {
    if (!fullscreenError) return;
    const t = setTimeout(clearFullscreenError, 4000);
    return () => clearTimeout(t);
  }, [fullscreenError, clearFullscreenError]);

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState()
  );
  const [isRolling, setIsRolling] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [hoppingTokenKey, setHoppingTokenKey] = useState<string | null>(null);
  const [capturedTokenKey, setCapturedTokenKey] = useState<string | null>(null);

  const [soundConfig, setSoundConfig] = useState<SoundboardConfig>(() =>
    loadSoundboardConfig()
  );
  const [clips, setClips] = useState<SoundClipMeta[]>([]);
  const [totalCachedBytes, setTotalCachedBytes] = useState(0);
  const [activePadIndex, setActivePadIndex] = useState<number | null>(null);

  const [showSoundManager, setShowSoundManager] = useState(false);
  const [showMatchSetup, setShowMatchSetup] = useState(false);

  const gameRef = useRef(gameState);
  gameRef.current = gameState;
  const soundConfigRef = useRef(soundConfig);
  soundConfigRef.current = soundConfig;
  const busyRef = useRef(false);

  useEffect(() => {
    document.body.dataset.state =
      gameState.phase === 'GAME_OVER' ? 'gameover' : 'playing';
  }, [gameState.phase]);

  const refreshClips = useCallback(async () => {
    const list = await audioCacheStore.listClips();
    const bytes = await audioCacheStore.getTotalCachedBytes();
    setClips(list);
    setTotalCachedBytes(bytes);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await audioCacheStore.ensureStarterClips();
      if (mounted) {
        await refreshClips();
      }
    })();
    naturalLudoAudio.setVolume(soundConfig.masterVolume);
    const unlock = () => resumeSharedAudioContext();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      mounted = false;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [refreshClips, soundConfig.masterVolume]);

  const handleUpdateSoundConfig = useCallback((next: SoundboardConfig) => {
    setSoundConfig(next);
    saveSoundboardConfig(next);
    naturalLudoAudio.setVolume(next.masterVolume);
  }, []);

  const handleTriggerPad = useCallback(
    async (pad: SoundPadBinding) => {
      setActivePadIndex(pad.padIndex);
      const res = await soundboardEngine.triggerPad(pad, soundConfigRef.current);
      if (res.played && pad.clipId) {
        const nextCfg = incrementUsageCount(soundConfigRef.current, pad.clipId);
        setSoundConfig(nextCfg);
        saveSoundboardConfig(nextCfg);
      }
      setTimeout(() => {
        setActivePadIndex((curr) => (curr === pad.padIndex ? null : curr));
      }, 260);
    },
    []
  );

  const executeTokenMove = useCallback(async (tokenId: number) => {
    const current = gameRef.current;
    if (current.phase !== 'WAIT_MOVE') return;

    const resolution = applyMove(current, tokenId);
    if (!resolution) return;

    busyRef.current = true;
    setIsAnimatingMove(true);

    const movingSeat = current.activeSeat;
    const isBotTurn = current.seats[movingSeat].controller === 'bot';
    const cfg = soundConfigRef.current;
    const tokenKey = `${movingSeat}-${tokenId}`;

    if (resolution.move.exitsYard) {
      if (cfg.useNaturalBaseSounds && !(isBotTurn && cfg.muteBotSfx)) {
        naturalLudoAudio.playTokenOut();
      }
      setHoppingTokenKey(tokenKey);
      setGameState((prev) => {
        const cloned = structuredClone(prev);
        const t = cloned.tokens[movingSeat].find((tok) => tok.id === tokenId);
        if (t) t.progress = 0;
        return cloned;
      });
      await sleep(220);
      setHoppingTokenKey(null);
    } else {
      for (let i = 0; i < resolution.stepPath.length; i++) {
        const nextProg = resolution.stepPath[i];
        setHoppingTokenKey(tokenKey);
        if (cfg.useNaturalBaseSounds && !(isBotTurn && cfg.muteBotSfx)) {
          naturalLudoAudio.playStepTick(i);
        }
        setGameState((prev) => {
          const cloned = structuredClone(prev);
          const t = cloned.tokens[movingSeat].find((tok) => tok.id === tokenId);
          if (t) t.progress = nextProg;
          return cloned;
        });
        await sleep(145);
      }
      setHoppingTokenKey(null);
    }

    setGameState(resolution.nextState);

    if (resolution.move.capturedTokens.length > 0) {
      const cap = resolution.move.capturedTokens[0];
      setCapturedTokenKey(`${cap.seat}-${cap.tokenId}`);
      const playedId = await soundboardEngine.triggerGameEvent('kill', cfg, isBotTurn);
      if (playedId) {
        const nextCfg = incrementUsageCount(soundConfigRef.current, playedId);
        setSoundConfig(nextCfg);
        saveSoundboardConfig(nextCfg);
      }
      await sleep(360);
      setCapturedTokenKey(null);
    } else if (resolution.move.entersHome) {
      const playedId = await soundboardEngine.triggerGameEvent('complete', cfg, isBotTurn);
      if (playedId) {
        const nextCfg = incrementUsageCount(soundConfigRef.current, playedId);
        setSoundConfig(nextCfg);
        saveSoundboardConfig(nextCfg);
      }
    }

    if (resolution.winnerJustFinished && cfg.useNaturalBaseSounds) {
      naturalLudoAudio.playVictoryFanfare();
    }

    setIsAnimatingMove(false);
    busyRef.current = false;
  }, []);

  const executeRoll = useCallback(async () => {
    const current = gameRef.current;
    if (current.phase !== 'WAIT_ROLL' || busyRef.current) return;

    busyRef.current = true;
    setIsRolling(true);

    const cfg = soundConfigRef.current;
    const isBotTurn = current.seats[current.activeSeat].controller === 'bot';
    if (cfg.useNaturalBaseSounds && !(isBotTurn && cfg.muteBotSfx)) {
      naturalLudoAudio.playDiceRoll();
    }

    await sleep(620);
    const rolled = rollDiceValue();
    const afterRoll = applyDiceRoll(gameRef.current, rolled);
    setGameState(afterRoll);
    setIsRolling(false);
    busyRef.current = false;

    if (
      afterRoll.phase === 'WAIT_MOVE' &&
      afterRoll.seats[afterRoll.activeSeat].controller === 'human' &&
      afterRoll.rules.autoMoveSingleOption &&
      afterRoll.legalMoves.length === 1
    ) {
      await sleep(220);
      await executeTokenMove(afterRoll.legalMoves[0].tokenId);
    }
  }, [executeTokenMove]);

  useEffect(() => {
    const activeController = gameState.seats[gameState.activeSeat]?.controller;
    if (activeController !== 'bot' || gameState.phase === 'GAME_OVER') return;
    if (isRolling || isAnimatingMove) return;

    const timer = setTimeout(() => {
      if (gameRef.current.phase === 'WAIT_ROLL') {
        void executeRoll();
      } else if (gameRef.current.phase === 'WAIT_MOVE') {
        const chosen = chooseBotMove(gameRef.current);
        if (chosen) {
          void executeTokenMove(chosen.tokenId);
        }
      }
    }, 520);

    return () => clearTimeout(timer);
  }, [
    gameState.activeSeat,
    gameState.phase,
    gameState.turnCount,
    gameState.seats,
    isRolling,
    isAnimatingMove,
    executeRoll,
    executeTokenMove,
  ]);

  const handleStartMatch = (
    seats: Record<SeatColor, SeatConfig>,
    rules: HouseRules
  ) => {
    busyRef.current = false;
    setIsRolling(false);
    setIsAnimatingMove(false);
    setGameState(createInitialGameState(seats, rules));
    setShowMatchSetup(false);
  };

  const handleToggleMute = () => {
    const nextVol = soundConfig.masterVolume > 0.01 ? 0 : 0.85;
    handleUpdateSoundConfig({ ...soundConfig, masterVolume: nextVol });
  };

  const isMuted = soundConfig.masterVolume <= 0.01;

  const humanCount = gameState.seatOrder.filter(
    (s) => gameState.seats[s].controller === 'human'
  ).length;
  const botCount = gameState.seatOrder.filter(
    (s) => gameState.seats[s].controller === 'bot'
  ).length;

  return (
    <div className="min-h-[100dvh] w-full ludo-king-bg text-white flex flex-col">
      {!isOnline && (
        <div
          role="status"
          className="fixed top-3 right-3 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-lg"
        >
          <WifiOff className="w-4 h-4" aria-hidden="true" />
          Offline Mode — Local sound cache active
        </div>
      )}

      {fullscreenError && (
        <div
          role="status"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#0B2E73] border border-amber-400/70 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-xl"
        >
          <span>{fullscreenError}</span>
        </div>
      )}

      {!isFullscreen && (
        <button
          type="button"
          onClick={() => void enterFullscreen()}
          data-testid="side-fullscreen-btn"
          aria-label="Enter Full Screen"
          className="hidden sm:flex fixed right-0 top-1/2 -translate-y-1/2 z-40 rounded-l-xl p-[2px] pr-0 bg-gradient-to-b from-[#FDE047] via-[#EAB308] to-[#92400E] shadow-[0_6px_18px_rgba(2,10,36,0.6)] hover:brightness-110 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="rounded-l-[10px] bg-gradient-to-b from-[#1A54C4] to-[#0B2B73] px-2 py-3 flex flex-col items-center gap-2">
            <Maximize2 className="w-4 h-4 text-amber-300" aria-hidden="true" />
            <span className="text-[11px] font-extrabold tracking-wide text-white [writing-mode:vertical-rl] rotate-180 whitespace-nowrap">
              Full Screen
            </span>
          </span>
        </button>
      )}

      {/* Main Responsive Arena */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-1 sm:px-5 py-1 sm:py-4 pt-safe flex flex-col justify-between lg:justify-start lg:grid lg:grid-cols-[1fr_390px] gap-1 sm:gap-4 items-center lg:items-start">
        {/* Top Soundboard Strip on Mobile, Right Rail on Desktop */}
        <div className="w-full lg:col-start-2 lg:row-start-1 space-y-1 sm:space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" aria-hidden="true" />
              <h1 className="text-sm sm:text-lg font-extrabold tracking-tight ludo-text-outline truncate">
                Ludo Soundboard Arena
              </h1>
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-amber-200 whitespace-nowrap shrink-0 tabular-nums ludo-text-outline">
              {humanCount}P + {botCount}B · Turn {gameState.turnCount}
            </div>
          </div>

          <TopSoundboard
            config={soundConfig}
            clips={clips}
            activePadIndex={activePadIndex}
            onTriggerPad={handleTriggerPad}
            onUpdateConfig={handleUpdateSoundConfig}
            onClipsChanged={refreshClips}
            onOpenManager={() => setShowSoundManager(true)}
          />

          <div className="hidden lg:block rounded-xl bg-[#0B2E73]/90 border border-white/20 p-3.5 text-xs space-y-2 shadow-lg">
            <div className="flex items-center justify-between text-blue-100">
              <span className="font-semibold">Kill / Capture Pool</span>
              <span className="font-mono tabular-nums text-amber-300">
                {soundConfig.killPoolIds.length} clips (No-Repeat)
              </span>
            </div>
            <div className="flex items-center justify-between text-blue-100">
              <span className="font-semibold">Piece Home Pool</span>
              <span className="font-mono tabular-nums text-emerald-300">
                {soundConfig.completePoolIds.length} clips (No-Repeat)
              </span>
            </div>
            <div className="flex items-center justify-between text-blue-200/80 pt-1 border-t border-white/10">
              <span>Natural Ludo Base SFX</span>
              <span>{soundConfig.useNaturalBaseSounds ? 'Enabled' : 'Off'}</span>
            </div>
          </div>
        </div>

        {/* Center Ludo King Arena: Top Houses Dice Docks -> 15x15 Board -> Bottom Houses Dice Docks -> Bottom Action Bar */}
        <div className="w-full lg:col-start-1 lg:row-start-1 flex flex-col items-center gap-1 sm:gap-2">
          {/* Top-Left (Yellow) & Top-Right (Blue) Dice Docks matching exact 6fr house widths */}
          <div className="w-full max-w-[min(99vw,440px)] sm:max-w-[min(94vw,520px)] lg:max-w-[540px] px-[3px] sm:px-1.5 grid grid-cols-[6fr_3fr_6fr] items-stretch">
            <PlayerDiceDock
              seat="yellow"
              gameState={gameState}
              isRolling={isRolling}
              isAnimatingMove={isAnimatingMove}
              align="left"
              onRollDice={() => void executeRoll()}
            />
            <div className="flex items-center justify-center px-1">
              <button
                type="button"
                onClick={handleToggleMute}
                data-testid="top-mute-btn"
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                aria-pressed={isMuted}
                className={`w-[44px] h-[44px] sm:w-[50px] sm:h-[50px] rounded-xl p-[2px] shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-transform active:scale-95 hover:brightness-110 cursor-pointer ${
                  isMuted
                    ? 'bg-gradient-to-b from-[#FCA5A5] via-[#DC2626] to-[#7F1D1D]'
                    : 'bg-gradient-to-b from-[#FEF08A] via-[#EAB308] to-[#92400E]'
                }`}
              >
                <span
                  className={`w-full h-full rounded-[10px] flex items-center justify-center ${
                    isMuted
                      ? 'bg-gradient-to-b from-[#991B1B] to-[#450A0A]'
                      : 'bg-gradient-to-b from-[#1E59C9] to-[#0B2E73]'
                  }`}
                >
                  {isMuted ? (
                    <VolumeX className="w-5 h-5 sm:w-6 sm:h-6 text-red-100" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-amber-300" aria-hidden="true" />
                  )}
                </span>
              </button>
            </div>
            <PlayerDiceDock
              seat="blue"
              gameState={gameState}
              isRolling={isRolling}
              isAnimatingMove={isAnimatingMove}
              align="right"
              onRollDice={() => void executeRoll()}
            />
          </div>

          {/* 15x15 Ludo Board */}
          <LudoBoard
            gameState={gameState}
            hoppingTokenKey={hoppingTokenKey}
            capturedTokenKey={capturedTokenKey}
            onSelectToken={(tokenId) => void executeTokenMove(tokenId)}
          />

          {/* Bottom-Left (Green) & Bottom-Right (Red) Dice Docks matching exact 6fr house widths */}
          <div className="w-full max-w-[min(99vw,440px)] sm:max-w-[min(94vw,520px)] lg:max-w-[540px] px-[3px] sm:px-1.5 grid grid-cols-[6fr_3fr_6fr] items-stretch">
            <PlayerDiceDock
              seat="green"
              gameState={gameState}
              isRolling={isRolling}
              isAnimatingMove={isAnimatingMove}
              align="left"
              onRollDice={() => void executeRoll()}
            />
            <div aria-hidden="true" />
            <PlayerDiceDock
              seat="red"
              gameState={gameState}
              isRolling={isRolling}
              isAnimatingMove={isAnimatingMove}
              align="right"
              onRollDice={() => void executeRoll()}
            />
          </div>

          {/* Controls */}
          <div className="w-full max-w-[min(99vw,440px)] sm:max-w-[min(94vw,520px)] lg:max-w-[540px]">
            <BottomControlBar
              gameState={gameState}
              isFullscreen={isFullscreen}
              onEnterFullscreen={() => void enterFullscreen()}
              onOpenSoundManager={() => setShowSoundManager(true)}
              onOpenMatchSetup={() => setShowMatchSetup(true)}
            />
          </div>
        </div>
      </main>

      {showSoundManager && (
        <SoundManagerModal
          config={soundConfig}
          clips={clips}
          totalCachedBytes={totalCachedBytes}
          onUpdateConfig={handleUpdateSoundConfig}
          onClipsChanged={refreshClips}
          onClose={() => setShowSoundManager(false)}
        />
      )}

      {showMatchSetup && (
        <MatchSetupModal
          initialSeats={gameState.seats}
          initialRules={gameState.rules}
          onClose={() => setShowMatchSetup(false)}
          onStartMatch={handleStartMatch}
        />
      )}

      {gameState.phase === 'GAME_OVER' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match Complete"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#0B2E73] border-2 border-amber-400/60 p-6 text-center text-white shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
              <Crown className="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-2xl font-extrabold">Match Complete!</h2>
            <p className="text-xs text-blue-200 mt-1 tabular-nums">
              Finished in {gameState.turnCount} turns
            </p>

            <div className="mt-4 space-y-2 text-left">
              {gameState.winners.map((seat, idx) => (
                <div
                  key={seat}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#071E4F] border border-white/10"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-extrabold text-amber-300 tabular-nums">
                      #{idx + 1}
                    </span>
                    <span
                      style={{ backgroundColor: SEAT_META[seat].hex }}
                      className="w-4 h-4 rounded-full border border-white"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold">
                      {gameState.seats[seat].name}
                    </span>
                  </div>
                  <span className="text-xs text-blue-200">
                    {idx === 0 ? 'Winner' : 'Finished'}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowMatchSetup(true)}
                className="flex-1 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold cursor-pointer"
              >
                Settings
              </button>
              <button
                type="button"
                data-start="true"
                onClick={() =>
                  handleStartMatch(gameState.seats, gameState.rules)
                }
                className="flex-1 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

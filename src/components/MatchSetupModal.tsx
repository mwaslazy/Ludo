import React, { useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Play, SlidersHorizontal, User, UserX, X } from 'lucide-react';
import {
  createPresetSeats,
  type HouseRules,
  type MatchPresetId,
  SEAT_META,
  SEAT_ORDER,
  type SeatColor,
  type SeatConfig,
  type SeatController,
} from '../game/engine';
import { TeardropPawn } from './TeardropPawn';

interface MatchSetupModalProps {
  initialSeats: Record<SeatColor, SeatConfig>;
  initialRules: HouseRules;
  onClose: () => void;
  onStartMatch: (seats: Record<SeatColor, SeatConfig>, rules: HouseRules) => void;
}

function detectActivePreset(seats: Record<SeatColor, SeatConfig>): MatchPresetId | null {
  const presets: MatchPresetId[] = ['2p', '3p', '3p1b', '4p', '2p2b', '1p3b'];
  for (const preset of presets) {
    const template = createPresetSeats(preset);
    const matches = SEAT_ORDER.every(
      (c) => seats[c].controller === template[c].controller
    );
    if (matches) return preset;
  }
  return null;
}

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  initialSeats,
  initialRules,
  onClose,
  onStartMatch,
}) => {
  const [seats, setSeats] = useState<Record<SeatColor, SeatConfig>>(() =>
    structuredClone(initialSeats)
  );
  const [rules, setRules] = useState<HouseRules>(() => ({ ...initialRules }));
  const [showRules, setShowRules] = useState(false);

  const activeCount = SEAT_ORDER.filter((c) => seats[c].controller !== 'off').length;
  const botCount = SEAT_ORDER.filter((c) => seats[c].controller === 'bot').length;
  const activePreset = detectActivePreset(seats);

  const applyPreset = (preset: MatchPresetId) => {
    setSeats(createPresetSeats(preset));
  };

  const setController = (color: SeatColor, controller: SeatController) => {
    setSeats((prev) => ({
      ...prev,
      [color]: {
        ...prev[color],
        controller,
        name:
          controller === 'bot' && !prev[color].name.toLowerCase().includes('bot')
            ? `Bot ${SEAT_META[color].label}`
            : controller === 'human' && prev[color].name.toLowerCase().startsWith('bot ')
            ? SEAT_META[color].defaultName
            : prev[color].name,
      },
    }));
  };

  const handleStart = (oneTokenOut: boolean) => {
    if (activeCount < 2) return;
    onStartMatch(seats, { ...rules, oneTokenOut });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings and Mode Setup"
      className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-[2px] bg-gradient-to-b from-[#FFE066] via-[#F5B700] to-[#9A5B08] shadow-2xl">
        <div className="rounded-t-[22px] sm:rounded-[14px] bg-gradient-to-b from-[#1346A8] to-[#08225D] text-white p-3.5 sm:p-5">
          {/* Ludo King Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/15">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl font-black tracking-wide text-amber-300 ludo-text-outline">
                  CHOOSE MODE &amp; PLAYERS
                </h2>
                <span className="text-xs font-bold text-white/90 tabular-nums flex items-center gap-1">
                  <Bot className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  {botCount}/3
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-blue-100/85 mt-0.5">
                Switch 2P, 3P, 3P + 1 Bot, or 4P and customize seats
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="min-h-[38px] min-w-[38px] sm:min-h-[42px] sm:min-w-[42px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Ludo King Gold Mode Buttons (2P, 3P, 3P+1B, 4P, 2P+2B, 1P+3B) */}
          <div className="mt-2.5 sm:mt-3.5">
            <p className="text-[11px] sm:text-xs font-bold text-amber-200 mb-1.5">Game Mode</p>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {(
                [
                  { id: '2p', label: '2P' },
                  { id: '3p', label: '3P' },
                  { id: '3p1b', label: '3P + 1 Bot' },
                  { id: '4p', label: '4P (4s)' },
                  { id: '2p2b', label: '2P + 2 Bots' },
                  { id: '1p3b', label: '1P + 3 Bots' },
                ] as const
              ).map((p) => {
                const selected = activePreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className={`min-h-[38px] sm:min-h-[42px] px-2 rounded-xl border-2 text-xs sm:text-sm font-black whitespace-nowrap transition-transform active:scale-95 cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-b from-[#1E63E9] to-[#0C368A] border-[#FACC15] text-white shadow-[0_0_14px_rgba(250,204,21,0.55)]'
                        : 'bg-[#071E4F]/85 hover:bg-[#10388C] border-amber-400/35 text-blue-100'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-Seat Teardrop + White Input Rows matching Ludo King screenshot */}
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] sm:text-xs font-bold text-amber-200">Players &amp; Colors</p>
            {SEAT_ORDER.map((color) => {
              const meta = SEAT_META[color];
              const seat = seats[color];
              const isOff = seat.controller === 'off';
              return (
                <div
                  key={color}
                  className={`flex items-center justify-between gap-1.5 p-1.5 rounded-xl bg-[#071E4F]/90 border border-white/15 transition-opacity ${
                    isOff ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <div className="w-6 h-7 sm:w-7 sm:h-8 shrink-0 flex items-center justify-center">
                      <TeardropPawn color={meta.hex} darkColor={meta.darkHex} />
                    </div>
                    <input
                      type="text"
                      value={seat.name}
                      disabled={isOff}
                      aria-label={`${meta.label} player name`}
                      maxLength={18}
                      onChange={(e) =>
                        setSeats((prev) => ({
                          ...prev,
                          [color]: { ...prev[color], name: e.target.value },
                        }))
                      }
                      className="w-full min-w-0 min-h-[34px] px-2 rounded-lg bg-white border-2 border-dashed border-slate-400 text-xs sm:text-sm font-bold text-slate-900 disabled:bg-slate-200 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {(
                      [
                        { id: 'human', label: 'Human', icon: User },
                        { id: 'bot', label: 'Bot', icon: Bot },
                        { id: 'off', label: 'Off', icon: UserX },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = seat.controller === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setController(color, opt.id)}
                          className={`min-h-[34px] px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                            active
                              ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950'
                              : 'bg-white/10 text-blue-100 hover:bg-white/20'
                          }`}
                        >
                          <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {activeCount < 2 && (
              <p className="text-xs text-red-300 font-semibold">
                Enable at least 2 players to start a match.
              </p>
            )}
          </div>

          {/* Collapsible House Rules so Play buttons stay above the fold on mobile */}
          <div className="mt-2.5">
            <button
              type="button"
              aria-expanded={showRules}
              onClick={() => setShowRules((v) => !v)}
              className="w-full min-h-[36px] px-3 rounded-xl bg-[#071E4F]/90 hover:bg-[#0A2968] border border-white/15 flex items-center justify-between text-xs font-bold text-amber-200 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                House Rules
              </span>
              <span className="flex items-center gap-1 text-[11px] text-blue-100/85 font-semibold">
                {[
                  rules.extraTurnOnSix,
                  rules.captureBonusTurn,
                  rules.safeStarsEnabled,
                  rules.autoMoveSingleOption,
                  rules.threeSixesForfeit,
                ].filter(Boolean).length}
                /5 active
                {showRules ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </button>

            {showRules && (
              <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'extraTurnOnSix', label: 'Extra turn on rolling 6' },
                    { key: 'captureBonusTurn', label: 'Bonus roll on capture' },
                    { key: 'safeStarsEnabled', label: 'Safe star squares' },
                    { key: 'autoMoveSingleOption', label: 'Auto-move single legal token' },
                    { key: 'threeSixesForfeit', label: 'Three 6s forfeit turn' },
                  ] as const
                ).map((rule) => (
                  <label
                    key={rule.key}
                    className="flex items-center gap-2 min-h-[36px] px-2.5 py-1 rounded-xl bg-[#071E4F]/90 border border-white/10 text-xs font-medium cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={rules[rule.key]}
                      onChange={(e) =>
                        setRules((prev) => ({ ...prev, [rule.key]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-amber-400 rounded"
                    />
                    <span>{rule.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Dual Play Buttons matching Ludo King screenshot */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={activeCount < 2}
              onClick={() => handleStart(false)}
              className="min-h-[46px] px-3 rounded-xl bg-gradient-to-b from-[#1E63E9] to-[#0D368E] hover:brightness-110 disabled:opacity-50 border-2 border-[#FACC15] text-white text-sm font-black shadow-[0_0_16px_rgba(250,204,21,0.45)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-amber-300" aria-hidden="true" />
              Play
            </button>
            <button
              type="button"
              disabled={activeCount < 2}
              onClick={() => handleStart(true)}
              className="min-h-[46px] px-3 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] hover:brightness-105 disabled:opacity-50 border-2 border-amber-200 text-slate-950 text-sm font-black shadow-[0_0_16px_rgba(250,204,21,0.45)] flex flex-col items-center justify-center leading-tight cursor-pointer"
            >
              <span>Play</span>
              <span className="text-[10px] font-bold opacity-85">- One Token Out -</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

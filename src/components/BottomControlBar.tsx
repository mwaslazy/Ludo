import React from 'react';
import {
  Download,
  Music2,
  Settings2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type GameState } from '../game/engine';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface BottomControlBarProps {
  gameState: GameState;
  currentMode: '3p1b' | '4p' | 'custom';
  isMuted: boolean;
  onSelectQuickMode: (mode: '3p1b' | '4p') => void;
  onToggleMute: () => void;
  onOpenSoundManager: () => void;
  onOpenMatchSetup: () => void;
}

export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  gameState,
  currentMode,
  isMuted,
  onSelectQuickMode,
  onToggleMute,
  onOpenSoundManager,
  onOpenMatchSetup,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSPrompt, setShowIOSPrompt] = React.useState(false);

  return (
    <div className="w-full rounded-xl p-[2px] bg-gradient-to-b from-[#FDE047]/85 via-[#EAB308]/80 to-[#92400E]/90 shadow-[0_8px_22px_rgba(2,10,36,0.55)]">
      <div className="rounded-[10px] bg-gradient-to-b from-[#1346A8] to-[#092464] p-1.5 sm:p-2.5">
        {/* Live Status + 1-Tap Mode Switcher (4s vs 3+1 Bot) */}
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/15">
          <p
            data-testid="turn-status"
            className="text-[11px] sm:text-xs font-semibold text-blue-50 truncate min-w-0 flex-1"
          >
            {gameState.lastEventText}
          </p>

          <div
            role="group"
            aria-label="Quick game mode"
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#061A47] border border-white/15 shrink-0"
          >
            <button
              type="button"
              onClick={() => onSelectQuickMode('3p1b')}
              className={`min-h-[28px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-md text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                currentMode === '3p1b'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950 shadow-xs'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              3P + 1 Bot
            </button>
            <button
              type="button"
              onClick={() => onSelectQuickMode('4p')}
              className={`min-h-[28px] sm:min-h-[34px] px-2 sm:px-2.5 rounded-md text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                currentMode === '4p'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-slate-950 shadow-xs'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Users className="w-3 h-3" aria-hidden="true" />
              4P (4s)
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-1 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSoundManager}
              className="min-h-[34px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-lg bg-gradient-to-b from-[#1E59C9] to-[#113B93] hover:brightness-110 border border-white/25 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              <Music2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Sound Manager
            </button>

            <button
              type="button"
              onClick={onOpenMatchSetup}
              aria-label="Game Settings and Mode Setup"
              className="min-h-[34px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-lg bg-gradient-to-b from-[#1E59C9] to-[#113B93] hover:brightness-110 border border-white/25 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              Settings
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="min-h-[34px] sm:min-h-[42px] px-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] sm:text-xs font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Install
              </button>
            )}

            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSPrompt(true)}
                className="min-h-[34px] sm:min-h-[42px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Install iOS
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[34px] min-w-[34px] sm:min-h-[42px] sm:min-w-[42px] rounded-lg bg-gradient-to-b from-[#1E59C9] to-[#113B93] hover:brightness-110 border border-white/25 text-white flex items-center justify-center shadow-xs cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-red-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-300" />
              )}
            </button>
          </div>
        </div>

        {showIOSPrompt && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0B2E73] border border-white/20 p-5 text-white shadow-2xl">
              <h3 className="text-lg font-bold">Install on iPhone / iPad</h3>
              <p className="mt-2 text-sm text-blue-100 leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong> for full-screen offline play.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSPrompt(false)}
                className="mt-4 w-full min-h-[44px] rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import {
  Download,
  Maximize2,
  Music2,
  Settings2,
} from 'lucide-react';
import { type GameState } from '../game/engine';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface BottomControlBarProps {
  gameState: GameState;
  isFullscreen: boolean;
  onEnterFullscreen: () => void;
  onOpenSoundManager: () => void;
  onOpenMatchSetup: () => void;
}

export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  gameState,
  isFullscreen,
  onEnterFullscreen,
  onOpenSoundManager,
  onOpenMatchSetup,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSPrompt, setShowIOSPrompt] = React.useState(false);

  return (
    <div className="w-full rounded-xl p-[2px] bg-gradient-to-b from-[#FDE047]/85 via-[#EAB308]/80 to-[#92400E]/90 shadow-[0_8px_22px_rgba(2,10,36,0.55)]">
      <div className="rounded-[10px] bg-gradient-to-b from-[#1346A8] to-[#092464] p-1.5 sm:p-2.5">
        {/* Live Turn Status */}
        <div className="flex items-center justify-center pb-1 border-b border-white/15">
          <p
            data-testid="turn-status"
            className="text-[11px] sm:text-xs font-semibold text-blue-50 truncate text-center"
          >
            {gameState.lastEventText}
          </p>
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

            {!isFullscreen && (
              <button
                type="button"
                onClick={onEnterFullscreen}
                aria-label="Enter Full Screen"
                className="flex sm:hidden min-h-[34px] px-2.5 rounded-lg bg-gradient-to-b from-[#1E59C9] to-[#113B93] hover:brightness-110 border border-amber-300/60 text-white text-[11px] font-bold items-center gap-1 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                Full
              </button>
            )}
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

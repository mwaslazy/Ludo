import { useCallback, useEffect, useState } from 'react';

export interface FullscreenEnv {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  isDisplayFullscreen?: boolean;
  isDisplayStandalone?: boolean;
  navigatorStandalone?: boolean;
}

export function isRunningInFullscreen(env: FullscreenEnv): boolean {
  return Boolean(
    env.fullscreenElement ||
      env.webkitFullscreenElement ||
      env.isDisplayFullscreen ||
      env.isDisplayStandalone ||
      env.navigatorStandalone
  );
}

function readBrowserFullscreenEnv(): FullscreenEnv {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {};
  }
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  const nav = window.navigator as Navigator & { standalone?: boolean };

  return {
    fullscreenElement: doc.fullscreenElement,
    webkitFullscreenElement: doc.webkitFullscreenElement,
    isDisplayFullscreen: window.matchMedia?.('(display-mode: fullscreen)').matches ?? false,
    isDisplayStandalone: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
    navigatorStandalone: nav.standalone === true,
  };
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    isRunningInFullscreen(readBrowserFullscreenEnv())
  );
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setIsFullscreen(isRunningInFullscreen(readBrowserFullscreenEnv()));
    };

    sync();

    const fsMq = window.matchMedia?.('(display-mode: fullscreen)');
    const standaloneMq = window.matchMedia?.('(display-mode: standalone)');

    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    fsMq?.addEventListener?.('change', sync);
    standaloneMq?.addEventListener?.('change', sync);

    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      fsMq?.removeEventListener?.('change', sync);
      standaloneMq?.removeEventListener?.('change', sync);
    };
  }, []);

  const enterFullscreen = useCallback(async () => {
    setFullscreenError(null);
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
      } else {
        setFullscreenError('Use Add to Home Screen or browser menu for full screen.');
        return false;
      }
      const active = isRunningInFullscreen(readBrowserFullscreenEnv());
      setIsFullscreen(active);
      return active;
    } catch {
      setFullscreenError('Full screen blocked by browser — try F11 or Add to Home Screen.');
      return false;
    }
  }, []);

  return {
    isFullscreen,
    fullscreenError,
    clearFullscreenError: () => setFullscreenError(null),
    enterFullscreen,
  };
}

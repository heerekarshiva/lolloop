export type FullscreenPref = 'always' | 'never' | 'ask';

const PREF_KEY = 'lolloop.fullscreen';
const PSEUDO_CLASS = '__lolloop_pseudo_fs';
const BODY_FS_CLASS = 'lolloop-fullscreen';

interface WebkitHTMLElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitDocument extends Document {
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenElement?: Element | null;
}

interface LockableScreenOrientation extends ScreenOrientation {
  lock?: (orientation: string) => Promise<void>;
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);
}

function requestFS(el: HTMLElement): Promise<void> {
  if (el.requestFullscreen) return el.requestFullscreen();
  const webkitEl = el as WebkitHTMLElement;
  if (webkitEl.webkitRequestFullscreen) {
    return Promise.resolve(webkitEl.webkitRequestFullscreen());
  }
  return Promise.reject(new Error('Fullscreen API not supported'));
}

function exitFS(): Promise<void> {
  if (document.exitFullscreen) return document.exitFullscreen();
  const d = document as WebkitDocument;
  if (d.webkitExitFullscreen) {
    return Promise.resolve(d.webkitExitFullscreen());
  }
  return Promise.reject(new Error('Fullscreen API not supported'));
}

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const d = document as WebkitDocument;
  return document.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

export interface FullscreenManager {
  isFullscreen: boolean;
  isSupported: boolean;
  isPseudoFullscreen: boolean;
  request(element: HTMLElement): Promise<void>;
  exit(): Promise<void>;
  toggle(element: HTMLElement): Promise<void>;
  getPreference(): FullscreenPref;
  setPreference(p: FullscreenPref): void;
  onChange(cb: (isFS: boolean) => void): () => void;
  dispose(): void;
}

export function createFullscreenManager(): FullscreenManager {
  const ios = isIOS();
  const supported =
    !ios &&
    typeof document !== 'undefined' &&
    (document.documentElement.requestFullscreen != null ||
      (document.documentElement as WebkitHTMLElement).webkitRequestFullscreen != null);

  let pseudoActive = false;
  let pseudoElement: HTMLElement | null = null;
  const changeListeners = new Set<(isFS: boolean) => void>();

  if (typeof document !== 'undefined') {
    const id = '__lolloop_pseudo_fs_style';
    if (!document.getElementById(id)) {
      const style = document.createElement('style');
      style.id = id;
      style.textContent = `.${PSEUDO_CLASS}{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;z-index:9999!important;margin:0!important;border-radius:0!important;}`;
      document.head.appendChild(style);
    }
  }

  function syncBodyClass(active: boolean) {
    if (typeof document === 'undefined') return;
    if (active) {
      document.body.classList.add(BODY_FS_CLASS);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove(BODY_FS_CLASS);
      document.body.style.overflow = '';
    }
  }

  function notifyListeners(isFS: boolean) {
    syncBodyClass(isFS);
    changeListeners.forEach((cb) => cb(isFS));
  }

  const onFSChange = () => {
    const isFS = getFullscreenElement() !== null || pseudoActive;
    notifyListeners(isFS);
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', onFSChange);
    document.addEventListener('webkitfullscreenchange', onFSChange);
  }

  function loadPref(): FullscreenPref {
    try {
      const v = localStorage.getItem(PREF_KEY);
      if (v === 'always' || v === 'never' || v === 'ask') return v;
    } catch {
      /* ignore storage access errors */
    }
    return 'ask';
  }

  function savePref(p: FullscreenPref) {
    try {
      localStorage.setItem(PREF_KEY, p);
    } catch {
      /* ignore storage access errors */
    }
  }

  function enterPseudo(el: HTMLElement) {
    pseudoElement = el;
    pseudoActive = true;
    el.classList.add(PSEUDO_CLASS);
    notifyListeners(true);
  }

  function exitPseudo() {
    if (pseudoElement) {
      pseudoElement.classList.remove(PSEUDO_CLASS);
      pseudoElement = null;
    }
    pseudoActive = false;
    notifyListeners(false);
  }

  async function tryLockOrientation() {
    try {
      const orientation = screen.orientation as LockableScreenOrientation | undefined;
      await orientation?.lock?.('landscape');
    } catch {
      /* orientation lock optional */
    }
  }

  function tryUnlockOrientation() {
    try {
      const orientation = screen.orientation as LockableScreenOrientation | undefined;
      orientation?.unlock?.();
    } catch {
      /* ignore */
    }
  }

  const mgr: FullscreenManager = {
    get isFullscreen() {
      return pseudoActive || getFullscreenElement() !== null;
    },
    get isSupported() {
      return supported;
    },
    get isPseudoFullscreen() {
      return pseudoActive;
    },

    async request(element: HTMLElement): Promise<void> {
      if (ios || !supported) {
        enterPseudo(element);
        await tryLockOrientation();
        return;
      }
      try {
        await requestFS(element);
        syncBodyClass(true);
        await tryLockOrientation();
      } catch {
        enterPseudo(element);
      }
    },

    async exit(): Promise<void> {
      tryUnlockOrientation();
      if (pseudoActive) {
        exitPseudo();
        return;
      }
      if (getFullscreenElement()) {
        await exitFS();
      }
      syncBodyClass(false);
    },

    async toggle(element: HTMLElement): Promise<void> {
      if (mgr.isFullscreen) await mgr.exit();
      else await mgr.request(element);
    },

    getPreference(): FullscreenPref {
      return loadPref();
    },

    setPreference(p: FullscreenPref) {
      savePref(p);
    },

    onChange(cb: (isFS: boolean) => void): () => void {
      changeListeners.add(cb);
      return () => changeListeners.delete(cb);
    },

    dispose(): void {
      if (pseudoActive) exitPseudo();
      syncBodyClass(false);
      changeListeners.clear();
      if (typeof document !== 'undefined') {
        document.removeEventListener('fullscreenchange', onFSChange);
        document.removeEventListener('webkitfullscreenchange', onFSChange);
      }
    },
  };

  return mgr;
}

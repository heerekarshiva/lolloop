import * as THREE from 'three';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualitySettings {
  pixelRatio: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
  ssaoEnabled: boolean;
  particleCount: number;
  fogEnabled: boolean;
}

const getDpr = () => (typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1);

export const QUALITY_PRESETS: Record<QualityLevel, QualitySettings> = {
  low: {
    pixelRatio: 1,
    shadowMapSize: 512,
    shadowsEnabled: false,
    bloomEnabled: false,
    ssaoEnabled: false,
    particleCount: 50,
    fogEnabled: true,
  },
  medium: {
    pixelRatio: Math.min(getDpr(), 1.5),
    shadowMapSize: 1024,
    shadowsEnabled: true,
    bloomEnabled: true,
    ssaoEnabled: false,
    particleCount: 200,
    fogEnabled: true,
  },
  high: {
    pixelRatio: Math.min(getDpr(), 2),
    shadowMapSize: 2048,
    shadowsEnabled: true,
    bloomEnabled: true,
    ssaoEnabled: true,
    particleCount: 500,
    fogEnabled: true,
  },
};

const STORAGE_KEY = 'lolloop.quality';

export interface QualityManager {
  level: QualityLevel;
  settings: QualitySettings;
  setLevel(l: QualityLevel): void;
  applyToRenderer(renderer: THREE.WebGLRenderer): void;
  autoDetect(renderer: THREE.WebGLRenderer): Promise<QualityLevel>;
  checkFPS(currentFPS: number): void;
  subscribe(cb: (settings: QualitySettings) => void): () => void;
  dispose(): void;
}

export function createQualityManager(): QualityManager {
  function readSavedLevel(): QualityLevel | null {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === 'low' || v === 'medium' || v === 'high') return v;
    } catch {
      /* ignore storage access errors */
    }
    return null;
  }

  const initialSaved = readSavedLevel();
  let currentLevel: QualityLevel = initialSaved ?? 'medium';
  let currentSettings: QualitySettings = { ...QUALITY_PRESETS[currentLevel] };
  let userLockedChoice = initialSaved !== null;

  const subscribers = new Set<(settings: QualitySettings) => void>();
  let lowFPSStartMs: number | null = null;
  let disposed = false;

  function notifySubscribers() {
    subscribers.forEach((cb) => cb({ ...currentSettings }));
  }

  const mgr: QualityManager = {
    get level() {
      return currentLevel;
    },
    get settings() {
      return currentSettings;
    },

    setLevel(l: QualityLevel) {
      currentLevel = l;
      currentSettings = { ...QUALITY_PRESETS[l] };
      userLockedChoice = true;
      try {
        localStorage.setItem(STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
      notifySubscribers();
    },

    applyToRenderer(renderer: THREE.WebGLRenderer) {
      renderer.setPixelRatio(Math.min(currentSettings.pixelRatio, 2));
      renderer.shadowMap.enabled = currentSettings.shadowsEnabled;
    },

    async autoDetect(renderer: THREE.WebGLRenderer): Promise<QualityLevel> {
      const saved = readSavedLevel();
      if (saved) {
        currentLevel = saved;
        currentSettings = { ...QUALITY_PRESETS[saved] };
        mgr.applyToRenderer(renderer);
        return saved;
      }

      return new Promise<QualityLevel>((resolve) => {
        const FRAMES = 24;
        let count = 0;
        let lastTs = 0;
        const samples: number[] = [];
        const tmpScene = new THREE.Scene();
        const tmpCam = new THREE.PerspectiveCamera();

        function frame(ts: number) {
          if (disposed) {
            resolve(currentLevel);
            return;
          }
          if (lastTs !== 0) {
            const dt = ts - lastTs;
            if (dt > 0) samples.push(1000 / dt);
          }
          lastTs = ts;
          count++;

          renderer.render(tmpScene, tmpCam);

          if (count < FRAMES) {
            requestAnimationFrame(frame);
          } else {
            const avgFPS =
              samples.length > 0
                ? samples.reduce((a, b) => a + b, 0) / samples.length
                : 60;
            const detected: QualityLevel =
              avgFPS >= 50 ? 'high' : avgFPS >= 35 ? 'medium' : 'low';
            if (!userLockedChoice) {
              currentLevel = detected;
              currentSettings = { ...QUALITY_PRESETS[detected] };
              mgr.applyToRenderer(renderer);
              notifySubscribers();
            }
            resolve(currentLevel);
          }
        }

        requestAnimationFrame(frame);
      });
    },

    checkFPS(currentFPS: number) {
      if (currentLevel === 'low' || currentFPS <= 0) return;
      const now = performance.now();
      if (currentFPS < 45) {
        if (lowFPSStartMs === null) {
          lowFPSStartMs = now;
        } else if (now - lowFPSStartMs >= 2000) {
          lowFPSStartMs = null;
          const nextLevel: QualityLevel = currentLevel === 'high' ? 'medium' : 'low';
          currentLevel = nextLevel;
          currentSettings = { ...QUALITY_PRESETS[nextLevel] };
          try {
            localStorage.setItem(STORAGE_KEY, nextLevel);
          } catch {
            /* ignore */
          }
          notifySubscribers();
        }
      } else {
        lowFPSStartMs = null;
      }
    },

    subscribe(cb: (settings: QualitySettings) => void): () => void {
      subscribers.add(cb);
      return () => subscribers.delete(cb);
    },

    dispose() {
      disposed = true;
      subscribers.clear();
    },
  };

  return mgr;
}

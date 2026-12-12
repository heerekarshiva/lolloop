/**
 * Safe browser Fullscreen & mobile landscape helper.
 * Preserves gameplay state on enter/exit and handles iOS Safari gracefully.
 */
class FullscreenManager {
  isSupported() {
    const el = document.documentElement;
    return Boolean(
      document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        el.requestFullscreen ||
        el.webkitRequestFullscreen
    );
  }

  isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  async enter(targetEl = document.documentElement) {
    if (this.isFullscreen()) return { ok: true, active: true };
    if (!this.isSupported()) {
      return {
        ok: false,
        reason: 'iOS Safari requires "Add to Home Screen" for full-screen mode.'
      };
    }

    try {
      if (targetEl.requestFullscreen) {
        await targetEl.requestFullscreen();
      } else if (targetEl.webkitRequestFullscreen) {
        await targetEl.webkitRequestFullscreen();
      }
      // Orientation lock is only honoured by Android Chrome while fullscreen; others ignore it.
      try {
        await window.screen?.orientation?.lock?.('landscape');
      } catch {}
      window.dispatchEvent(new Event('resize'));
      return { ok: true, active: true };
    } catch {
      return {
        ok: false,
        reason: 'Fullscreen requires tapping the Enter Fullscreen button directly.'
      };
    }
  }

  async exit() {
    if (!this.isFullscreen()) return { ok: true, active: false };
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      if (window.screen?.orientation?.unlock) {
        try {
          window.screen.orientation.unlock();
        } catch {}
      }
      window.dispatchEvent(new Event('resize'));
      return { ok: true, active: false };
    } catch {
      return { ok: false };
    }
  }

  async toggle() {
    if (this.isFullscreen()) return this.exit();
    return this.enter();
  }
}

export const fullscreenManager = new FullscreenManager();
export default fullscreenManager;

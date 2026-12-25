/* Minuteur de repos automatique basé sur `endTime` (Date.now() + ms).
 * Résiste aux pauses / mises en veille de Safari iOS et persiste dans localStorage.
 */

const STORAGE_KEY = 'ironpace_active_timer_v1';

class RestTimer {
  constructor() {
    this.state = {
      active: false,
      paused: false,
      label: '',
      totalSec: 0,
      endTime: null,
      remainingMs: 0,
      finished: false
    };
    this.tickId = null;
    this.listeners = new Set();
    this.audioCtx = null;
    this.options = {
      soundEnabled: true,
      vibrationEnabled: true
    };
    this.restore();
  }

  configure(opts = {}) {
    this.options = { ...this.options, ...opts };
  }

  /**
   * Doit être appelé dans un gestionnaire de clic/tap utilisateur (requis par iOS Safari
   * pour débloquer la lecture audio Web Audio API).
   */
  unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch {
      // Silencieux si bloqué
    }
  }

  playBeep() {
    if (!this.options.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }

      const now = this.audioCtx.currentTime;
      const notes = [880, 1046.5, 1318.5];
      notes.forEach((freq, i) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.24, now + i * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.14);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.15);
      });
    } catch {
      // Web Audio indisponible
    }
  }

  triggerVibration() {
    if (!this.options.vibrationEnabled) return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([180, 80, 180, 80, 260]);
      } catch {
        // Non supporté sur iOS Safari
      }
    }
  }

  start(durationSec, label = 'Repos') {
    const sec = Math.max(5, Math.round(Number(durationSec) || 0));
    if (!sec) return;
    this.unlockAudio();

    const ms = sec * 1000;
    this.state = {
      active: true,
      paused: false,
      label,
      totalSec: sec,
      endTime: Date.now() + ms,
      remainingMs: ms,
      finished: false
    };
    this.persist();
    this.ensureTicking();
    this.emit();
  }

  adjust(deltaSec) {
    if (!this.state.active) return;
    const deltaMs = deltaSec * 1000;

    if (this.state.finished) {
      if (deltaSec > 0) {
        this.start(deltaSec, this.state.label);
      }
      return;
    }

    if (this.state.paused) {
      const nextRemaining = Math.max(0, this.state.remainingMs + deltaMs);
      this.state.remainingMs = nextRemaining;
      this.state.totalSec = Math.max(this.state.totalSec, Math.ceil(nextRemaining / 1000));
    } else {
      const remaining = Math.max(0, this.state.endTime - Date.now() + deltaMs);
      if (remaining === 0) {
        this.finish();
        return;
      }
      this.state.endTime = Date.now() + remaining;
      this.state.remainingMs = remaining;
      this.state.totalSec = Math.max(this.state.totalSec, Math.ceil(remaining / 1000));
    }

    this.persist();
    this.emit();
  }

  togglePause() {
    if (!this.state.active || this.state.finished) return;
    this.unlockAudio();

    if (this.state.paused) {
      this.state.paused = false;
      this.state.endTime = Date.now() + this.state.remainingMs;
      this.ensureTicking();
    } else {
      this.state.paused = true;
      this.state.remainingMs = Math.max(0, this.state.endTime - Date.now());
      this.state.endTime = null;
      this.stopTicking();
    }

    this.persist();
    this.emit();
  }

  skip() {
    this.stopTicking();
    this.state = {
      active: false,
      paused: false,
      label: '',
      totalSec: 0,
      endTime: null,
      remainingMs: 0,
      finished: false
    };
    this.persist();
    this.updateDocumentTitle();
    this.emit();
  }

  finish() {
    this.stopTicking();
    this.state.remainingMs = 0;
    this.state.endTime = null;
    this.state.paused = false;
    this.state.finished = true;
    this.persist();
    this.playBeep();
    this.triggerVibration();
    this.updateDocumentTitle();
    this.emit();
  }

  /**
   * Resynchronise immédiatement l'état (appelé au retour sur l'onglet ou déverrouillage iPhone).
   */
  sync() {
    if (!this.state.active || this.state.paused || this.state.finished) return;
    const remaining = Math.max(0, this.state.endTime - Date.now());
    this.state.remainingMs = remaining;
    if (remaining <= 0) {
      this.finish();
    } else {
      this.ensureTicking();
      this.updateDocumentTitle();
      this.emit();
    }
  }

  ensureTicking() {
    if (this.tickId !== null) return;
    this.tickId = window.setInterval(() => {
      if (!this.state.active || this.state.paused || this.state.finished) {
        this.stopTicking();
        return;
      }
      const remaining = Math.max(0, this.state.endTime - Date.now());
      this.state.remainingMs = remaining;
      if (remaining <= 0) {
        this.finish();
      } else {
        this.updateDocumentTitle();
        this.emit();
      }
    }, 250);
  }

  stopTicking() {
    if (this.tickId !== null) {
      clearInterval(this.tickId);
      this.tickId = null;
    }
  }

  updateDocumentTitle() {
    if (!this.state.active) {
      document.title = 'IronPace — Muscu & Course';
      return;
    }
    if (this.state.finished) {
      document.title = '✅ Repos terminé ! — IronPace';
      return;
    }
    const sec = Math.ceil(this.state.remainingMs / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    document.title = `${m}:${s.toString().padStart(2, '0')} — IronPace`;
  }

  getSnapshot() {
    const remainingSec = this.state.finished
      ? 0
      : Math.ceil((this.state.remainingMs || 0) / 1000);
    const totalMs = Math.max(1000, this.state.totalSec * 1000);
    const progress = this.state.active
      ? Math.min(1, Math.max(0, 1 - (this.state.remainingMs || 0) / totalMs))
      : 0;
    return {
      ...this.state,
      remainingSec,
      progress
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues
    }
  }

  restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || !saved.active) return;

      this.state = saved;
      if (!saved.paused && !saved.finished && saved.endTime) {
        const remaining = saved.endTime - Date.now();
        if (remaining <= 0) {
          // Ne pas rejouer le son si la fin est vieille de plus de 2 min
          this.state.remainingMs = 0;
          this.state.endTime = null;
          this.state.finished = true;
        } else {
          this.state.remainingMs = remaining;
          this.ensureTicking();
        }
      }
      this.updateDocumentTitle();
    } catch {
      // Ignore corrupted state
    }
  }
}

export const restTimer = new RestTimer();

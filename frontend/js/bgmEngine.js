/**
 * bgmEngine.js — 寧靜書房鋼琴／豎琴環境音樂播放器（v0.9.0）
 * 播放預先編曲並經高質混響母帶處理之兩首無縫循環 .m4a 音軌：
 * - off：關閉
 * - library：星夜圖書館 · 溫潤鋼琴（Felt Piano in Night Library）
 * - study：微光書房 · 豎琴晨露（Acoustic Harp & Twinkle Piano）
 */

export const BGM_MODES = ['off', 'library', 'study'];

const TRACK_URLS = {
  library: './audio/night_library_piano.m4a',
  study: './audio/twilight_study.m4a',
};

class BgmEngine {
  constructor() {
    this.audio = null;
    this.mode = 'off';
    this.volume = 0.45;
    this.fadeTimer = null;
  }

  _clearFade() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  _fadeTo(targetVol, onDone = null) {
    this._clearFade();
    if (!this.audio) {
      if (onDone) onDone();
      return;
    }
    const startVol = this.audio.volume;
    const steps = 12;
    let step = 0;
    this.fadeTimer = setInterval(() => {
      step += 1;
      const ratio = step / steps;
      const next = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * ratio));
      if (this.audio) this.audio.volume = next;
      if (step >= steps) {
        this._clearFade();
        if (onDone) onDone();
      }
    }, 28);
  }

  setVolume(val) {
    const v = Math.max(0, Math.min(1, Number(val) || 0));
    this.volume = v;
    if (this.audio && this.mode !== 'off') {
      this._clearFade();
      this.audio.volume = v;
    }
  }

  getMode() {
    return this.mode;
  }

  getVolume() {
    return this.volume;
  }

  setMode(mode) {
    const next = BGM_MODES.includes(mode) ? mode : 'off';
    this.mode = next;

    if (next === 'off') {
      if (this.audio && !this.audio.paused) {
        const ref = this.audio;
        this._fadeTo(0, () => {
          if (this.mode === 'off') ref.pause();
        });
      }
      return;
    }

    const url = TRACK_URLS[next];
    if (!url) return;

    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = true;
      this.audio.preload = 'auto';
    }

    const currentSrc = this.audio.getAttribute('data-track') || '';
    if (currentSrc !== next) {
      this.audio.src = url;
      this.audio.setAttribute('data-track', next);
      this.audio.currentTime = 0;
    }

    this.audio.volume = 0;
    this.audio
      .play()
      .then(() => {
        if (this.mode === next) {
          this._fadeTo(this.volume);
        }
      })
      .catch(() => {
        // Ignore browser autoplay guard until user interacts
      });
  }
}

export const bgmEngine = new BgmEngine();

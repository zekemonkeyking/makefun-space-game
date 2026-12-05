// audio.js — one job: every sound the game makes, synthesized live.
// No audio files: a WebAudio oscillator and a noise buffer make the scan
// ping, the discovery chime, the dock clunk, and the thrust hum. The
// context only starts after a user gesture, and M mutes everything.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    thrustNodes: null,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  audio.unlock = () => { ensure(); };
  audio.setMuted = (muted) => {
    audio.muted = muted;
    if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
    if (muted) audio.stopThrust();
  };
  audio.scanPing = () => {
    tone(880, 0.5, 'sine', 0.22, 1320);
    tone(440, 0.7, 'sine', 0.1, 660);
  };
  audio.discoveryChime = () => {
    tone(523.25, 0.35, 'triangle', 0.25);
    setTimeout(() => tone(659.25, 0.35, 'triangle', 0.25), 110);
    setTimeout(() => tone(783.99, 0.6, 'triangle', 0.28), 220);
  };
  audio.dockClunk = () => {
    tone(160, 0.18, 'square', 0.14, 90);
    tone(120, 0.25, 'sine', 0.2, 70);
  };
  audio.thud = () => { tone(90, 0.2, 'sine', 0.3, 45); };
  audio.startThrust = () => {
    if (!ensure() || audio.muted || audio.thrustNodes) return;
    const ctx = audio.ctx;
    const len = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start();
    audio.thrustNodes = { src, gain };
  };
  audio.stopThrust = () => {
    if (!audio.thrustNodes) return;
    try { audio.thrustNodes.src.stop(); } catch { /* already stopped */ }
    audio.thrustNodes = null;
  };

  return audio;
}

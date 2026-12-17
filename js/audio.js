/**
 * Audio Engine:
 * - Procedural Web Audio API Engine Synth (RPM + throttle + gear-shift dynamics)
 * - Procedural Tire Screech (bandpass filtered noise scaled by slip intensity)
 * - Horizon Festival Radio featuring curated SnipSound daytime tracks
 *   (with live Web Audio synth playback so radio works offline/without CORS issues)
 */

export const RADIO_STATIONS = [
  {
    station: 'HORIZON PULSE',
    track: 'Voltgarden — Skyline (Happy)',
    snipsoundUrl: 'https://snipsound.com/free-music/track/skyline-happy-148/',
    bpm: 124,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0]   // G6
    ],
    style: 'pulse'
  },
  {
    station: 'HORIZON ROCKS',
    track: 'Wildfront — Open Road (Uplifting)',
    snipsoundUrl: 'https://snipsound.com/free-music/track/open-road-uplifting-301/',
    bpm: 134,
    chords: [
      [196.0, 246.94, 293.66, 392.0],  // G
      [146.83, 220.0, 293.66, 369.99], // D
      [164.81, 246.94, 329.63, 392.0], // Em
      [130.81, 196.0, 261.63, 329.63]  // C
    ],
    style: 'rocks'
  },
  {
    station: 'HORIZON PULSE',
    track: 'Voltgarden — Cloud Nine (Happy)',
    snipsoundUrl: 'https://snipsound.com/free-music/track/cloud-nine-happy-149/',
    bpm: 128,
    chords: [
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 440.0]   // A
    ],
    style: 'pulse'
  }
];

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.radioPlaying = false;
    this.stationIndex = 0;
    this._radioTimer = null;
    this._step = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(this.ctx.destination);

    // Engine Synth (Sawtooth + Triangle + Sub Sine through dynamic lowpass)
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.08;

    this.oscMain = this.ctx.createOscillator();
    this.oscMain.type = 'sawtooth';
    this.oscMain.frequency.value = 65;

    this.oscHarm = this.ctx.createOscillator();
    this.oscHarm.type = 'triangle';
    this.oscHarm.frequency.value = 130;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = 'sine';
    this.oscSub.frequency.value = 32.5;

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.45;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    this.oscMain.connect(this.engineFilter);
    this.oscHarm.connect(harmGain).connect(this.engineFilter);
    this.oscSub.connect(subGain).connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.masterGain);

    this.oscMain.start();
    this.oscHarm.start();
    this.oscSub.start();

    // Tire Screech (filtered white noise)
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseSource = this.ctx.createBufferSource();
    this.noiseSource.buffer = noiseBuffer;
    this.noiseSource.loop = true;

    this.tireFilter = this.ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1350;
    this.tireFilter.Q.value = 5.5;

    this.tireGain = this.ctx.createGain();
    this.tireGain.gain.value = 0.0;

    this.noiseSource.connect(this.tireFilter).connect(this.tireGain).connect(this.masterGain);
    this.noiseSource.start();

    // Radio Bus
    this.radioGain = this.ctx.createGain();
    this.radioGain.gain.value = 0.22;
    this.radioGain.connect(this.masterGain);

    this.initialized = true;
  }

  update(rpm, throttle, slipIntensity, speedKmh) {
    if (!this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    const rpmNorm = Math.max(0, Math.min((rpm - 900) / 7600, 1));
    const baseFreq = 46 + rpmNorm * 168;

    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.oscHarm.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const cutoff = 240 + rpmNorm * 1450 + (throttle ? 420 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.065 + rpmNorm * 0.08 + (throttle ? 0.035 : 0), now, 0.05);

    const screechVol = speedKmh > 18 ? Math.min(slipIntensity * 0.14, 0.14) : 0;
    this.tireGain.gain.setTargetAtTime(screechVol, now, 0.05);
    this.tireFilter.frequency.setTargetAtTime(1150 + slipIntensity * 450, now, 0.06);
  }

  getCurrentStation() {
    return RADIO_STATIONS[this.stationIndex];
  }

  toggleRadio() {
    this.init();
    this.radioPlaying = !this.radioPlaying;
    if (this.radioPlaying) {
      this._startRadioLoop();
    } else {
      this._stopRadioLoop();
    }
    return this.radioPlaying;
  }

  nextStation() {
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    if (this.radioPlaying) {
      this._stopRadioLoop();
      this._startRadioLoop();
    }
    return this.getCurrentStation();
  }

  _stopRadioLoop() {
    if (this._radioTimer) {
      clearInterval(this._radioTimer);
      this._radioTimer = null;
    }
  }

  _startRadioLoop() {
    this._stopRadioLoop();
    this._step = 0;
    const station = this.getCurrentStation();
    const stepMs = (60000 / station.bpm) / 2; // eighth notes

    this._radioTimer = setInterval(() => {
      if (!this.ctx || !this.radioPlaying) return;
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this._step / 8) % station.chords.length;
      const chord = station.chords[chordIdx];

      // Kick drum on quarter notes
      if (this._step % 2 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(128, now);
        kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kickGain.gain.setValueAtTime(0.45, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kickOsc.connect(kickGain).connect(this.radioGain);
        kickOsc.start(now);
        kickOsc.stop(now + 0.15);
      }

      // Bright chord pad / guitar strum on bar start and upbeat
      if (this._step % 4 === 0 || (station.style === 'rocks' && this._step % 2 === 1)) {
        chord.forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = station.style === 'pulse' ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);

          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(station.style === 'pulse' ? 1600 : 1200, now);

          g.gain.setValueAtTime(0.06, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

          osc.connect(filter).connect(g).connect(this.radioGain);
          osc.start(now);
          osc.stop(now + 0.36);
        });
      }

      // Uplifting bassline
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(chord[0] * 0.5, now);
      bassGain.gain.setValueAtTime(0.18, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      bassOsc.connect(bassGain).connect(this.radioGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.19);

      // Lead arpeggio pluck
      const arpNote = chord[this._step % chord.length] * 2;
      const leadOsc = this.ctx.createOscillator();
      const leadGain = this.ctx.createGain();
      leadOsc.type = 'sine';
      leadOsc.frequency.setValueAtTime(arpNote, now);
      leadGain.gain.setValueAtTime(0.08, now);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      leadOsc.connect(leadGain).connect(this.radioGain);
      leadOsc.start(now);
      leadOsc.stop(now + 0.17);

      this._step = (this._step + 1) % 32;
    }, stepMs);
  }
}

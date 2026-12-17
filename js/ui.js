/**
 * Forza Horizon Style HUD Controller:
 * - Arc SVG Tachometer + Speedometer + Gear indicator
 * - Circular Minimap Radar (track + dirt shortcut + player heading arrow)
 * - Dynamic Skill Chain (Drift / Air / High Speed)
 * - Multi-touch mobile controls
 */

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export class GameUI {
  constructor(world, audio, input, callbacks) {
    this.world = world;
    this.audio = audio;
    this.input = input;
    this.callbacks = callbacks;

    this.speedEl = document.getElementById('speed-value');
    this.gearEl = document.getElementById('gear-badge');
    this.surfaceEl = document.getElementById('surface-tag');
    this.totalScoreEl = document.getElementById('total-score');
    this.lapEl = document.getElementById('lap-counter');
    this.lapTimerEl = document.getElementById('lap-timer');

    this.tachoActive = document.getElementById('tacho-active-arc');
    this.skillChainEl = document.getElementById('skill-chain');
    this.skillNameEl = document.getElementById('skill-name');
    this.skillMultEl = document.getElementById('skill-mult');
    this.skillPointsEl = document.getElementById('skill-points');
    this.skillProgressEl = document.getElementById('skill-progress-fill');

    this.radioStationEl = document.getElementById('radio-station');
    this.radioTrackEl = document.getElementById('radio-track');
    this.btnRadioToggle = document.getElementById('btn-radio-toggle');
    this.btnRadioNext = document.getElementById('btn-radio-next');
    this.btnCamera = document.getElementById('btn-camera');
    this.btnReset = document.getElementById('btn-reset');
    this.btnTouchToggle = document.getElementById('btn-touch-toggle');
    this.touchControlsEl = document.getElementById('touch-controls');

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    // Skill Chain state
    this.totalScore = 0;
    this.chainPoints = 0;
    this.chainMultiplier = 1.0;
    this.chainTimeout = 0;
    this.chainLabel = '';

    this._initTachometerSVG();
    this._bindButtons();
    this._bindTouchControls();
    this._autoDetectTouch();
  }

  _initTachometerSVG() {
    const cx = 110;
    const cy = 110;
    const r = 92;
    const startA = -130;
    const endA = 130;
    const redStart = 84;

    document.getElementById('tacho-bg-arc').setAttribute('d', describeArc(cx, cy, r, startA, endA));
    document.getElementById('tacho-redline-arc').setAttribute('d', describeArc(cx, cy, r, redStart, endA));

    const ticksGroup = document.getElementById('tacho-ticks');
    for (let i = 0; i <= 8; i++) {
      const ang = startA + (i / 8) * (endA - startA);
      const p1 = polarToCartesian(cx, cy, r - 9, ang);
      const p2 = polarToCartesian(cx, cy, r - 2, ang);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', p1.x);
      line.setAttribute('y1', p1.y);
      line.setAttribute('x2', p2.x);
      line.setAttribute('y2', p2.y);
      line.setAttribute('stroke', i >= 7 ? '#e53935' : 'rgba(255,255,255,0.65)');
      line.setAttribute('stroke-width', '2');
      ticksGroup.appendChild(line);
    }
  }

  _bindButtons() {
    const refreshRadioText = () => {
      const st = this.audio.getCurrentStation();
      this.radioStationEl.textContent = st.station;
      this.radioTrackEl.textContent = st.track;
      this.btnRadioToggle.textContent = this.audio.radioPlaying ? '⏸' : '▶';
    };
    refreshRadioText();

    this.btnRadioToggle.addEventListener('click', () => {
      this.audio.toggleRadio();
      refreshRadioText();
    });

    this.btnRadioNext.addEventListener('click', () => {
      this.audio.nextStation();
      refreshRadioText();
    });

    this.btnCamera.addEventListener('click', () => {
      const mode = this.callbacks.onToggleCamera();
      this.btnCamera.textContent = mode === 'chase' ? 'КАМЕРА: ПОГОНЯ' : 'КАМЕРА: КАПОТ';
    });

    this.btnReset.addEventListener('click', () => {
      this.callbacks.onResetCar();
    });

    this.btnTouchToggle.addEventListener('click', () => {
      this.touchControlsEl.classList.toggle('hidden');
    });
  }

  _autoDetectTouch() {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) {
      this.touchControlsEl.classList.remove('hidden');
    }
  }

  _bindTouchControls() {
    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const activePointers = new Set();

      const updateState = () => {
        const down = activePointers.size > 0;
        this.input[key] = down;
        el.classList.toggle('pressed', down);
      };

      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        activePointers.add(e.pointerId);
        updateState();
      });

      const release = (e) => {
        activePointers.delete(e.pointerId);
        updateState();
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    bindHold('touch-left-btn', 'left');
    bindHold('touch-right-btn', 'right');
    bindHold('touch-gas-btn', 'throttle');
    bindHold('touch-brake-btn', 'brake');
    bindHold('touch-handbrake-btn', 'handbrake');
  }

  update(dt, physics) {
    // Speedometer & Gear
    this.speedEl.textContent = Math.round(physics.speedKmh);
    this.gearEl.textContent = physics.gear === -1 ? 'R' : physics.gear === 0 ? 'N' : String(physics.gear);

    const surfaceLabels = {
      asphalt: 'АСФАЛЬТ',
      dirt: 'ГРУНТ',
      grass: 'БЕЗДОРОЖЬЕ',
      ramp: 'ТРАМПЛИН'
    };
    this.surfaceEl.textContent = surfaceLabels[physics.surface] || 'АСФАЛЬТ';

    // Tachometer Arc
    const rpmFrac = Math.max(0.02, Math.min(physics.rpm / physics.maxRpm, 1));
    const endAng = -130 + rpmFrac * 260;
    this.tachoActive.setAttribute('d', describeArc(110, 110, 92, -130, endAng));
    this.tachoActive.classList.toggle('redline', rpmFrac > 0.84);

    // Lap & Timer
    this.lapEl.textContent = String(physics.lap);
    const mins = Math.floor(physics.lapTime / 60);
    const secs = (physics.lapTime % 60).toFixed(1).padStart(4, '0');
    this.lapTimerEl.textContent = `${String(mins).padStart(2, '0')}:${secs}`;

    // Skill Chain Logic
    this._updateSkillChain(dt, physics);

    // Minimap Radar
    this._drawMinimap(physics);
  }

  _updateSkillChain(dt, physics) {
    let earned = 0;
    let label = '';

    if (!physics.isGrounded && physics.airTime > 0.22) {
      earned = 520 * dt;
      label = 'ПОЛЁТ';
    } else if (physics.isDrifting) {
      earned = (260 + physics.speedKmh * 2.2) * dt;
      label = physics.speedKmh > 120 ? 'УЛЁТНЫЙ ДРИФТ' : 'ДРИФТ';
    } else if (physics.speedKmh > 195 && physics.isGrounded) {
      earned = 210 * dt;
      label = 'СКОРОСТЬ';
    }

    if (earned > 0) {
      this.chainPoints += earned;
      this.chainMultiplier = Math.min(5.0, 1.0 + Math.floor(this.chainPoints / 600) * 0.5);
      this.chainTimeout = 2.4;
      this.chainLabel = label;
    } else if (this.chainTimeout > 0) {
      this.chainTimeout -= dt;
      if (this.chainTimeout <= 0 && this.chainPoints > 0) {
        this.totalScore += Math.round(this.chainPoints * this.chainMultiplier);
        this.totalScoreEl.textContent = this.totalScore.toLocaleString('ru-RU');
        this.chainPoints = 0;
        this.chainMultiplier = 1.0;
      }
    }

    const active = this.chainPoints > 10;
    this.skillChainEl.classList.toggle('active', active);
    if (active) {
      this.skillNameEl.textContent = this.chainLabel;
      this.skillMultEl.textContent = `x${this.chainMultiplier.toFixed(1)}`;
      this.skillPointsEl.textContent = Math.round(this.chainPoints).toLocaleString('ru-RU');
      this.skillProgressEl.style.transform = `scaleX(${Math.max(0, this.chainTimeout / 2.4)})`;
    }
  }

  _drawMinimap(physics) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.23;

    ctx.clearRect(0, 0, w, h);

    // Subtle radar rings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();

    const toMap = (wx, wz) => ({
      x: cx + (wx - physics.position.x) * scale,
      y: cy + (wz - physics.position.z) * scale
    });

    // Dirt shortcut
    ctx.strokeStyle = 'rgba(218, 178, 120, 0.65)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    this.world.dirtSamples.forEach((p, i) => {
      const m = toMap(p.x, p.z);
      if (i === 0) ctx.moveTo(m.x, m.y);
      else ctx.lineTo(m.x, m.y);
    });
    ctx.stroke();

    // Main asphalt circuit
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 5.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.world.trackSamples.forEach((p, i) => {
      const m = toMap(p.x, p.z);
      if (i === 0) ctx.moveTo(m.x, m.y);
      else ctx.lineTo(m.x, m.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Start/Finish marker
    const sf = toMap(0, -22);
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.arc(sf.x, sf.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Player Arrow (fixed center, rotated by heading)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-physics.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

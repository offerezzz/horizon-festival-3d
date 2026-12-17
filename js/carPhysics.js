import * as THREE from 'three';

/**
 * Arcade-Sim 3D Car Physics (Forza Horizon feel)
 * - 6-speed gearbox with torque curve & RPM calculation
 * - Velocity vector decomposition (forward + lateral grip & controllable handbrake drift)
 * - Body roll (lateral G), pitch (acceleration/braking), and airborne ramp jump physics
 * - Tire skid decals + rear-wheel drift smoke particle pool
 */

const GEAR_RATIOS = [0, 3.45, 2.25, 1.62, 1.22, 0.96, 0.78]; // Index 1..6
const GEAR_MAX_SPEEDS = [0, 58, 102, 148, 194, 240, 295]; // km/h

export class CarPhysics {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.position = world.startPosition.clone();
    this.velocity = new THREE.Vector3();
    this.heading = world.startHeading; // 0 => facing -Z
    this.angularVelocity = 0;

    this.steerAngle = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0; // m/s
    this.lateralSpeed = 0; // m/s
    this.gear = 1; // 1..6, 0 = N, -1 = R
    this.rpm = 1000;
    this.maxRpm = 8500;
    this.shiftCooldown = 0;

    this.isGrounded = true;
    this.airTime = 0;
    this.surface = 'asphalt';
    this.driftAngle = 0;
    this.isDrifting = false;
    this.slipIntensity = 0;

    // Visual body roll / pitch
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.wheelSpin = 0;

    // Lap tracking
    this.lap = 1;
    this.lapTime = 0;
    this._passedCheckpoint = false;

    this._initSkidMarks();
    this._initSmokeParticles();
  }

  reset() {
    this.position.copy(this.world.startPosition);
    this.velocity.set(0, 0, 0);
    this.heading = this.world.startHeading;
    this.angularVelocity = 0;
    this.steerAngle = 0;
    this.gear = 1;
    this.rpm = 1000;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.isGrounded = true;
    this.airTime = 0;
  }

  _initSkidMarks() {
    this.maxSkids = 360;
    this.skidIndex = 0;
    this.skidTimer = 0;

    const geo = new THREE.PlaneGeometry(0.42, 1.35);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x16171a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, this.maxSkids);
    this.skidMesh.frustumCulled = false;

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, zeroMatrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidMesh);
    this._skidDummy = new THREE.Object3D();
  }

  _spawnSkidPair(forward, right, yGround) {
    const rearOffset = -1.32;
    const trackHalf = 0.88;

    for (const side of [-1, 1]) {
      this._skidDummy.position.set(
        this.position.x + forward.x * rearOffset + right.x * (trackHalf * side),
        yGround + 0.025,
        this.position.z + forward.z * rearOffset + right.z * (trackHalf * side)
      );
      this._skidDummy.rotation.set(0, this.heading, 0);
      this._skidDummy.scale.set(1, 1, 1);
      this._skidDummy.updateMatrix();
      this.skidMesh.setMatrixAt(this.skidIndex, this._skidDummy.matrix);
      this.skidIndex = (this.skidIndex + 1) % this.maxSkids;
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  _initSmokeParticles() {
    this.smokePool = [];
    const count = 70;
    const geo = new THREE.DodecahedronGeometry(0.45, 0);
    const mat = new THREE.MeshLambertMaterial({
      color: 0xdce0e5,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });

    this.smokeInstanced = new THREE.InstancedMesh(geo, mat, count);
    this.smokeInstanced.frustumCulled = false;
    this._smokeDummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      this.smokePool.push({
        active: false,
        life: 0,
        maxLife: 0.85,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0.4
      });
      this._smokeDummy.scale.setScalar(0);
      this._smokeDummy.updateMatrix();
      this.smokeInstanced.setMatrixAt(i, this._smokeDummy.matrix);
    }
    this.smokeInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.smokeInstanced);
    this.smokeCursor = 0;
    this.smokeTimer = 0;
  }

  _spawnSmoke(forward, right) {
    for (const side of [-1, 1]) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.65 + Math.random() * 0.35;
      p.pos.set(
        this.position.x - forward.x * 1.45 + right.x * (0.86 * side) + (Math.random() - 0.5) * 0.2,
        this.position.y + 0.18,
        this.position.z - forward.z * 1.45 + right.z * (0.86 * side) + (Math.random() - 0.5) * 0.2
      );
      p.vel.set((Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4);
      p.scale = 0.45 + Math.random() * 0.25;
    }
  }

  _updateSmoke(dt) {
    let anyChanged = false;
    for (let i = 0; i < this.smokePool.length; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this._smokeDummy.scale.setScalar(0);
        this._smokeDummy.updateMatrix();
        this.smokeInstanced.setMatrixAt(i, this._smokeDummy.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(0.95);
      const t = p.life / p.maxLife;
      const s = p.scale * (1 + t * 2.5) * (1 - t * 0.55);
      this._smokeDummy.position.copy(p.pos);
      this._smokeDummy.rotation.set(t * 2, t * 1.5, 0);
      this._smokeDummy.scale.setScalar(Math.max(0.01, s));
      this._smokeDummy.updateMatrix();
      this.smokeInstanced.setMatrixAt(i, this._smokeDummy.matrix);
    }
    if (anyChanged) {
      this.smokeInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  update(dt, input) {
    const safeDt = Math.min(dt, 0.05);
    this.lapTime += safeDt;

    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = input.handbrake ? 1 : 0;
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);

    // Local basis vectors (heading = 0 -> forward = (0, 0, -1), right = (1, 0, 0))
    const forward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    this.forwardSpeed = this.velocity.x * forward.x + this.velocity.z * forward.z;
    this.lateralSpeed = this.velocity.x * right.x + this.velocity.z * right.z;
    const planarSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = planarSpeed * 3.6;

    // Smooth steering reduced gracefully at high speed
    const maxSteer = THREE.MathUtils.lerp(0.54, 0.24, Math.min(this.speedKmh / 240, 1));
    const targetSteer = steerInput * maxSteer;
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer, Math.min(1, safeDt * 10));

    // Surface parameters
    const groundInfo = this.world.sampleGround(this.position.x, this.position.z);
    this.surface = groundInfo.surface;

    const surfaceGrip =
      this.surface === 'asphalt' || this.surface === 'ramp'
        ? 1.0
        : this.surface === 'dirt'
        ? 0.68
        : 0.56;
    const rollingDrag =
      this.surface === 'asphalt' || this.surface === 'ramp'
        ? 0.22
        : this.surface === 'dirt'
        ? 0.45
        : 0.72;

    let longAccel = 0;

    if (this.isGrounded) {
      // Automatic 6-speed gearbox + reverse
      if (this.shiftCooldown > 0) this.shiftCooldown -= safeDt;

      if (brake && this.forwardSpeed <= 0.6) {
        this.gear = -1;
      } else if (throttle && this.gear <= 0) {
        this.gear = 1;
      } else if (this.gear >= 1) {
        if (this.shiftCooldown <= 0) {
          if (this.gear < 6 && this.speedKmh > GEAR_MAX_SPEEDS[this.gear] * 0.92) {
            this.gear++;
            this.shiftCooldown = 0.28;
          } else if (this.gear > 1 && this.speedKmh < GEAR_MAX_SPEEDS[this.gear - 1] * 0.72) {
            this.gear--;
            this.shiftCooldown = 0.22;
          }
        }
      }

      // Engine torque curve
      const maxSpeedMs = 288 / 3.6;
      if (this.gear === -1 && brake) {
        longAccel = -16;
      } else if (throttle && this.gear >= 1) {
        const gearFactor = GEAR_RATIOS[this.gear] || 1.0;
        const speedRatio = Math.min(Math.abs(this.forwardSpeed) / maxSpeedMs, 1);
        const torque = (11.5 + gearFactor * 5.2) * (1 - speedRatio * 0.42);
        longAccel = torque * (this.shiftCooldown > 0.14 ? 0.55 : 1.0);
      } else if (brake && this.forwardSpeed > 0.6) {
        longAccel = -34;
      }

      if (handbrake && Math.abs(this.forwardSpeed) > 1.5) {
        longAccel -= Math.sign(this.forwardSpeed) * 10.5;
      }

      // Aero + rolling resistance
      const drag = rollingDrag * this.forwardSpeed + 0.0028 * this.forwardSpeed * Math.abs(this.forwardSpeed);
      this.forwardSpeed += (longAccel - drag) * safeDt;
      this.forwardSpeed = THREE.MathUtils.clamp(this.forwardSpeed, -18, maxSpeedMs);

      // Steering & Yaw dynamics
      const speedFactor = Math.min(planarSpeed / 7.5, 1.0);
      const reverseDir = this.forwardSpeed >= -0.2 ? 1 : -1;
      const driftTurnBoost = handbrake ? 1.48 : 1.0;
      const targetYawRate = this.steerAngle * 3.15 * speedFactor * reverseDir * driftTurnBoost;
      this.angularVelocity = THREE.MathUtils.lerp(this.angularVelocity, targetYawRate, Math.min(1, safeDt * 9));
      this.heading += this.angularVelocity * safeDt;

      // Recompute basis after yaw update
      forward.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
      right.set(Math.cos(this.heading), 0, -Math.sin(this.heading));

      // Lateral tire friction (lowers cleanly during handbrake or high slip for Forza drift)
      const lateralGrip = (handbrake ? 1.75 : 6.8) * surfaceGrip;
      this.lateralSpeed = THREE.MathUtils.lerp(this.lateralSpeed, 0, Math.min(1, lateralGrip * safeDt));

      // Recombine planar velocity
      this.velocity.x = forward.x * this.forwardSpeed + right.x * this.lateralSpeed;
      this.velocity.z = forward.z * this.forwardSpeed + right.z * this.lateralSpeed;

      // RPM calculation
      if (this.gear === -1) {
        this.rpm = 1400 + Math.min(Math.abs(this.forwardSpeed) * 260, 5800);
      } else {
        const gMax = GEAR_MAX_SPEEDS[this.gear] || 60;
        const gMin = this.gear === 1 ? 0 : GEAR_MAX_SPEEDS[this.gear - 1] * 0.56;
        const frac = THREE.MathUtils.clamp((this.speedKmh - gMin) / Math.max(gMax - gMin, 10), 0, 1);
        const targetRpm = 1050 + frac * 7350 + (throttle && this.speedKmh < 20 ? 1200 : 0);
        this.rpm = THREE.MathUtils.lerp(this.rpm, targetRpm, Math.min(1, safeDt * 12));
      }
    } else {
      // Airborne gravity & slight air drag
      this.airTime += safeDt;
      this.rpm = THREE.MathUtils.lerp(this.rpm, throttle ? 7400 : 2200, safeDt * 4);
    }

    // Vertical physics & ramp launch
    const prevY = this.position.y;
    this.position.x += this.velocity.x * safeDt;
    this.position.z += this.velocity.z * safeDt;

    // Keep car inside world bounds
    const maxDist = 520;
    if (Math.abs(this.position.x - 110) > maxDist) {
      this.position.x = 110 + Math.sign(this.position.x - 110) * maxDist;
      this.velocity.x *= -0.35;
    }
    if (Math.abs(this.position.z - 10) > maxDist) {
      this.position.z = 10 + Math.sign(this.position.z - 10) * maxDist;
      this.velocity.z *= -0.35;
    }

    const nextGround = this.world.sampleGround(this.position.x, this.position.z);
    if (this.isGrounded) {
      const groundDelta = nextGround.height - prevY;
      if (groundDelta < -0.35 && planarSpeed > 12) {
        // Launched off ramp crest!
        this.isGrounded = false;
        this.airTime = 0;
        this.velocity.y = Math.max(this.velocity.y, planarSpeed * 0.24);
      } else {
        const climbRate = (nextGround.height - prevY) / Math.max(safeDt, 0.008);
        this.velocity.y = nextGround.surface === 'ramp' ? Math.max(0, climbRate) : 0;
        this.position.y = nextGround.height;
      }
    } else {
      this.velocity.y -= 24.5 * safeDt;
      this.position.y += this.velocity.y * safeDt;
      if (this.position.y <= nextGround.height) {
        this.position.y = nextGround.height;
        this.velocity.y = 0;
        this.isGrounded = true;
      }
    }

    // Drift detection & visual weight transfer
    this.driftAngle = planarSpeed > 6 ? Math.atan2(Math.abs(this.lateralSpeed), Math.max(Math.abs(this.forwardSpeed), 1)) : 0;
    this.isDrifting = this.isGrounded && planarSpeed > 10 && (this.driftAngle > 0.2 || (handbrake && planarSpeed > 12));
    this.slipIntensity = this.isGrounded
      ? THREE.MathUtils.clamp((this.driftAngle - 0.12) * 2.2 + (handbrake && planarSpeed > 6 ? 0.65 : 0), 0, 1)
      : 0;

    // Body roll & pitch
    const targetRoll = THREE.MathUtils.clamp(-this.angularVelocity * planarSpeed * 0.0028, -0.11, 0.11);
    const targetPitch = this.isGrounded
      ? THREE.MathUtils.clamp(-longAccel * 0.0022, -0.075, 0.06)
      : THREE.MathUtils.clamp(this.velocity.y * 0.028, -0.25, 0.3);

    this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, targetRoll, Math.min(1, safeDt * 8));
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetPitch, Math.min(1, safeDt * 8));

    // Wheel spin
    this.wheelSpin += (this.forwardSpeed / 0.34) * safeDt;

    // Spawn skid marks & drift smoke
    if (this.slipIntensity > 0.22 && this.isGrounded) {
      this.skidTimer += safeDt;
      if (this.skidTimer >= 0.035) {
        this.skidTimer = 0;
        this._spawnSkidPair(forward, right, nextGround.height);
      }
      this.smokeTimer += safeDt;
      if (this.smokeTimer >= 0.045) {
        this.smokeTimer = 0;
        this._spawnSmoke(forward, right);
      }
    }
    this._updateSmoke(safeDt);

    // Simple lap checkpoint detection
    if (this.position.x > 250 && this.position.z < -80) {
      this._passedCheckpoint = true;
    }
    if (this._passedCheckpoint && Math.abs(this.position.x) < 16 && Math.abs(this.position.z + 22) < 10) {
      this._passedCheckpoint = false;
      this.lap++;
      this.lapTime = 0;
    }
  }
}

import { getLevel, LEVELS, RECORD_STATES } from "./levels.js";

export const STATES = {
  TITLE: "title",
  LEVEL_1_INTRO: "level_1_intro",
  PLAYING_L1: "playing_L1",
  LEVEL_2_INTRO: "level_2_intro",
  PLAYING_L2: "playing_L2",
  PAUSED: "paused",
  WIN: "win",
  LOSE: "lose",
};

/** Bounding-circle collision check */
export function circlesOverlap(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rSum = a.radius + b.radius;
  return dx * dx + dy * dy <= rSum * rSum;
}

/** Bounding-circle vs axis-aligned box (centered at rect.x, rect.y) collision check */
export function circleRectOverlap(circle, rect) {
  const halfW = rect.width / 2;
  const halfH = rect.height / 2;
  const closestX = Math.max(rect.x - halfW, Math.min(circle.x, rect.x + halfW));
  const closestY = Math.max(rect.y - halfH, Math.min(circle.y, rect.y + halfH));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

/** Axis-aligned box collision check */
export function rectsOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2
  );
}

export class GameEngine {
  constructor({ width, height, audio, onHudUpdate, onStateChange }) {
    this.width = width;
    this.height = height;
    this.audio = audio;
    this.onHudUpdate = onHudUpdate ?? (() => {});
    this.onStateChange = onStateChange ?? (() => {});

    this.keys = new Set();
    this.state = STATES.TITLE;
    this.previousPlayingState = STATES.PLAYING_L1;
    this.levelIndex = 0;
    this.score = 0;
    this.combo = 0;
    this.lives = 3;
    this.systemIntegrity = 100;
    this.levelDuration = 60;
    this.timeLeft = 60;
    this.lastHudSecond = 60;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.flashColor = "#ff3b6b";
    this.shakeTimer = 0;
    this.feedbackText = "";
    this.feedbackTimer = 0;

    this.player = { x: 80, y: 80, size: 28, speed: 240 };
    this.records = [];
    this.firewalls = [];
    this.packets = [];
    this.particles = [];
    this.popups = [];
    this.fxRings = [];
    this.time = 0;
    this.typingBuffer = "";
    this.targetRecordId = null;
    this.loadLevel(0);
  }

  isPlaying() {
    return this.state === STATES.PLAYING_L1 || this.state === STATES.PLAYING_L2;
  }

  start() {
    this.score = 0;
    this.combo = 0;
    this.lives = 3;
    this.systemIntegrity = 100;
    this.levelIndex = 0;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.shakeTimer = 0;
    this.feedbackText = "";
    this.feedbackTimer = 0;
    this.loadLevel(0);
    this.setState(STATES.LEVEL_1_INTRO);
    this.emitHud();
    this.audio?.playTone(520, 0.08, "triangle");
  }

  confirmIntro() {
    if (this.state === STATES.LEVEL_1_INTRO) {
      this.setState(STATES.PLAYING_L1);
      this.audio?.playTone(620, 0.08, "triangle");
    } else if (this.state === STATES.LEVEL_2_INTRO) {
      this.setState(STATES.PLAYING_L2);
      this.audio?.playTone(620, 0.08, "triangle");
    }
  }

  togglePause() {
    if (this.isPlaying()) {
      this.previousPlayingState = this.state;
      this.setState(STATES.PAUSED);
    } else if (this.state === STATES.PAUSED) {
      this.setState(this.previousPlayingState);
    }
  }

  setBounds(width, height) {
    this.width = width;
    this.height = height;
    const half = this.player.size / 2;
    this.player.x = Math.max(half, Math.min(this.width - half, this.player.x));
    this.player.y = Math.max(half, Math.min(this.height - half, this.player.y));
  }

  setState(nextState) {
    this.state = nextState;
    this.onStateChange(nextState);
  }

  setKey(code, pressed) {
    if (pressed) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  loadLevel(index) {
    const level = getLevel(index);
    this.player.x = Math.max(40, Math.min(this.width - 40, level.spawn.x));
    this.player.y = Math.max(96, Math.min(this.height - 60, level.spawn.y));
    this.records = level.records.map((record) => ({
      ...record,
      x: Math.max(record.radius + 20, Math.min(this.width - record.radius - 20, record.x)),
      y: Math.max(record.radius + 110, Math.min(this.height - record.radius - 70, record.y)),
    }));
    this.firewalls = (level.firewalls ?? []).map((fw) => ({
      ...fw,
      x: Math.max(fw.width / 2 + 12, Math.min(this.width - fw.width / 2 - 12, fw.x)),
      y: Math.max(fw.height / 2 + 96, Math.min(this.height - fw.height / 2 - 64, fw.y)),
    }));
    this.levelDuration = level.duration ?? (index === 0 ? 75 : 75);
    this.timeLeft = this.levelDuration;
    this.lastHudSecond = Math.ceil(this.timeLeft);
    this.packets = [];
    this.particles = [];
    this.popups = [];
    this.fxRings = [];
    this.clearTypingBuffer();
  }

  spawnSparks(x, y, { count = 8, color = "#00e5ff", speed = 130, life = 0.35, size = 2.5 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        color,
        size: size * (0.7 + Math.random() * 0.6),
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life * 1.2,
      });
    }
  }

  spawnGlitchBurst(x, y, { count = 14, color = "#ff3b6b", altColor = "#ff99b3" } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        kind: "glitch",
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.65,
        w: 6 + Math.random() * 14,
        h: 2 + Math.random() * 4,
        color: i % 3 === 0 ? altColor : color,
        life,
        maxLife: life,
      });
    }
    this.spawnRing(x, y, { radius: 14, maxRadius: 58, color, life: 0.36 });
  }

  spawnRing(x, y, { radius = 12, maxRadius = 48, color = "#00ff9d", life = 0.32 } = {}) {
    this.fxRings.push({ x, y, radius, maxRadius, color, life, maxLife: life });
  }

  spawnPopup(x, y, text, color = "#00ff9d") {
    this.popups.push({
      x,
      y,
      vy: -48,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  firePacket() {
    if (!this.isPlaying()) return;
    const active = this.records.filter(
      (r) => r.state !== RECORD_STATES.RESCUED && r.state !== RECORD_STATES.DESTROYED
    );
    const target =
      active.find((r) => r.id === this.targetRecordId) ??
      active.sort(
        (a, b) =>
          Math.hypot(a.x - this.player.x, a.y - this.player.y) -
          Math.hypot(b.x - this.player.x, b.y - this.player.y)
      )[0];

    const speed = 480;
    let vx = speed;
    let vy = 0;
    if (target) {
      const dist = Math.hypot(target.x - this.player.x, target.y - this.player.y) || 1;
      vx = ((target.x - this.player.x) / dist) * speed;
      vy = ((target.y - this.player.y) / dist) * speed;
    }

    this.packets.push({
      x: this.player.x,
      y: this.player.y,
      vx,
      vy,
      radius: 6,
    });
    this.audio?.playTone(980, 0.04, "sine");
  }

  clearTypingBuffer() {
    this.typingBuffer = "";
    this.targetRecordId = null;
    this.emitHud();
  }

  getComboMultiplier() {
    return 1 + Math.floor(this.combo / 3);
  }

  getActiveTargetInfo() {
    if (!this.targetRecordId) return null;
    const record = this.records.find(
      (r) =>
        r.id === this.targetRecordId &&
        r.state !== RECORD_STATES.RESCUED &&
        r.state !== RECORD_STATES.DESTROYED
    );
    if (!record) return null;
    const base = record.prompt || record.label;
    return {
      id: record.id,
      label: record.isCorrupted ? `!${base}` : base,
      isCorrupted: record.isCorrupted,
    };
  }

  handleTypingKey(key) {
    if (!this.isPlaying()) return false;

    if (key === "Escape") {
      if (this.typingBuffer.length > 0) {
        this.clearTypingBuffer();
        return true;
      }
      return false;
    }

    if (key === "Backspace") {
      if (this.typingBuffer.length > 0) {
        this.typingBuffer = this.typingBuffer.slice(0, -1);
        this.updateTargetRecord();
        this.emitHud();
        return true;
      }
      return false;
    }

    // Shortcut key to purge currently targeted corrupted record
    if (key === "Tab") {
      const target = this.records.find((r) => r.id === this.targetRecordId);
      if (target && target.isCorrupted && target.state === RECORD_STATES.CORRUPTED) {
        this.purgeRecord(target);
        return true;
      }
      return false;
    }

    if (key.length !== 1) return false;

    const normalized = key.toUpperCase();
    const candidate = this.typingBuffer + normalized;
    const { record: match, isPurge } = this.findActionMatch(candidate);

    if (match) {
      this.typingBuffer = candidate;
      this.targetRecordId = match.id;
      this.audio?.playTone(isPurge ? 520 : 760, 0.03, "square");
      this.spawnSparks(match.x, match.y, {
        count: 6,
        color: isPurge ? "#ffb020" : "#00e5ff",
        speed: 110,
        life: 0.28,
        size: 2.5,
      });
      this.emitHud();

      const expectedPrompt = isPurge
        ? this.getPurgeCommand(match, candidate)
        : match.prompt.toUpperCase();

      if (candidate === expectedPrompt) {
        if (match.isCorrupted) {
          if (isPurge) {
            this.purgeRecord(match);
          } else {
            // Penalty for attempting to restore a corrupted record
            const pen = getLevel(this.levelIndex).penalties?.corruptRestore ?? { score: 50, integrity: 20 };
            this.spawnGlitchBurst(match.x, match.y, { count: 16, color: "#ff3b6b" });
            this.spawnPopup(match.x, match.y - 20, `-${pen.score} / -${pen.integrity}% INT`, "#ff3b6b");
            this.applyPenalty({
              scoreLoss: pen.score,
              integrityLoss: pen.integrity,
              message: `CORRUPT RESTORE! -${pen.score} PTS / -${pen.integrity}% INT`,
            });
            this.clearTypingBuffer();
          }
        } else {
          this.restoreRecord(match);
        }
      }
      return true;
    }

    // Wrong keystroke penalty
    const pen = getLevel(this.levelIndex).penalties?.wrongKey ?? { score: 10, integrity: 4 };
    const anchor = this.records.find((r) => r.id === this.targetRecordId) ?? this.player;
    this.spawnGlitchBurst(anchor.x, anchor.y, { count: 8, color: "#ff3b6b" });
    this.spawnPopup(anchor.x, anchor.y - 22, `-${pen.score} / -${pen.integrity}% INT`, "#ff99b3");
    this.applyPenalty({
      scoreLoss: pen.score,
      integrityLoss: pen.integrity,
      message: `WRONG KEY! -${pen.score} PTS / -${pen.integrity}% INT`,
    });
    return false;
  }

  applyPenalty({ scoreLoss = 0, integrityLoss = 0, message = "PENALTY" }) {
    this.score = Math.max(0, this.score - scoreLoss);
    this.combo = 0;
    this.systemIntegrity = Math.max(0, this.systemIntegrity - integrityLoss);
    this.flashTimer = 0.28;
    this.flashColor = "#ff3b6b";
    this.shakeTimer = 0.2;
    this.feedbackText = message;
    this.feedbackTimer = 1.1;
    this.audio?.playTone(170, 0.14, "sawtooth");
    this.emitHud();

    if (this.systemIntegrity <= 0) {
      this.setState(STATES.LOSE);
    }
  }

  getPurgeCommand(record, candidate) {
    const label = record.prompt.toUpperCase();
    if (candidate.startsWith("!")) return `!${label}`;
    if (candidate.startsWith("?")) return `?${label}`;
    if (candidate.startsWith("PURGE ")) return `PURGE ${label}`;
    return `!${label}`;
  }

  restoreRecord(record) {
    record.state = RECORD_STATES.RESCUED;
    record.integrity = 100;
    this.combo += 1;
    const mult = this.getComboMultiplier();
    const gain = 100 * mult;
    this.score += gain;
    this.spawnSparks(record.x, record.y, {
      count: 16,
      color: "#00ff9d",
      speed: 170,
      life: 0.45,
      size: 3,
    });
    this.spawnRing(record.x, record.y, {
      radius: record.radius,
      maxRadius: record.radius + 42,
      color: "#00ff9d",
      life: 0.35,
    });
    this.spawnPopup(
      record.x,
      record.y - 18,
      mult > 1 ? `+${gain} x${mult} RESTORED` : `+${gain} RESTORED`,
      "#00ff9d"
    );
    this.audio?.playTone(880, 0.1, "triangle");
    this.clearTypingBuffer();
    this.emitHud();
  }

  purgeRecord(record) {
    record.state = RECORD_STATES.DESTROYED;
    record.integrity = 0;
    this.combo += 1;
    const mult = this.getComboMultiplier();
    const gain = 75 * mult;
    this.score += gain;
    this.spawnGlitchBurst(record.x, record.y, {
      count: 18,
      color: "#ff3b6b",
      altColor: "#ffb020",
    });
    this.spawnPopup(
      record.x,
      record.y - 18,
      mult > 1 ? `+${gain} x${mult} PURGED` : `+${gain} PURGED`,
      "#ffb020"
    );
    this.audio?.playTone(420, 0.11, "sawtooth");
    this.clearTypingBuffer();
    this.emitHud();
  }

  findActionMatch(prefix) {
    if (!prefix) return { record: null, isPurge: false };
    const upper = prefix.toUpperCase();

    const isPurgePrefix =
      upper.startsWith("!") || upper.startsWith("?") || "PURGE ".startsWith(upper) || upper.startsWith("PURGE ");

    const active = this.records.filter(
      (r) => r.state !== RECORD_STATES.RESCUED && r.state !== RECORD_STATES.DESTROYED
    );

    if (isPurgePrefix) {
      const stripped = upper.startsWith("PURGE ")
        ? upper.slice(6)
        : upper.startsWith("!") || upper.startsWith("?")
          ? upper.slice(1)
          : "";
      const corrupted = active.filter((r) => r.isCorrupted);
      const match = stripped
        ? corrupted.find((r) => r.prompt.toUpperCase().startsWith(stripped))
        : corrupted[0];
      return { record: match ?? null, isPurge: true };
    }

    const match = active.find((r) => !r.isCorrupted && r.prompt.toUpperCase().startsWith(upper));
    return { record: match ?? null, isPurge: false };
  }

  findMatchingRecord(prefix) {
    return this.findActionMatch(prefix).record;
  }

  updateTargetRecord() {
    const match = this.findMatchingRecord(this.typingBuffer);
    this.targetRecordId = match ? match.id : null;
  }

  update(dt) {
    if (!this.isPlaying()) {
      return;
    }

    this.time += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const currentSecond = Math.ceil(this.timeLeft);
    if (currentSecond !== this.lastHudSecond) {
      this.lastHudSecond = currentSecond;
      this.emitHud();
    }
    if (this.timeLeft <= 0) {
      this.feedbackText = "TIME EXPIRED!";
      this.feedbackTimer = 1.4;
      this.audio?.playTone(150, 0.25, "sawtooth");
      this.emitHud();
      this.setState(STATES.LOSE);
      return;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === "spark") {
        pt.vx *= 0.94;
        pt.vy *= 0.94;
      } else {
        pt.x += (Math.random() - 0.5) * 2.5;
      }
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update expanding telegraph rings
    for (let i = this.fxRings.length - 1; i >= 0; i--) {
      const ring = this.fxRings[i];
      ring.life -= dt;
      const progress = 1 - Math.max(0, ring.life) / ring.maxLife;
      ring.radius = ring.maxRadius * progress;
      if (ring.life <= 0) this.fxRings.splice(i, 1);
    }

    // Update floating delta popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer === 0) this.feedbackText = "";
    }

    let dx = 0;
    let dy = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) dx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) dx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) dy -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const length = Math.hypot(dx, dy);
      this.player.x += (dx / length) * this.player.speed * dt;
      this.player.y += (dy / length) * this.player.speed * dt;
    }

    const half = this.player.size / 2;
    this.player.x = Math.max(half, Math.min(this.width - half, this.player.x));
    this.player.y = Math.max(half, Math.min(this.height - half, this.player.y));

    // Move records by their velocity and bounce inside viewport bounds
    for (const record of this.records) {
      if (record.state === RECORD_STATES.RESCUED || record.state === RECORD_STATES.DESTROYED) {
        continue;
      }
      record.x += record.vx * dt;
      record.y += record.vy * dt;

      // Valid records slowly decay; expiring triggers a hard-difficulty penalty
      if (!record.isCorrupted) {
        const levelCfg = getLevel(this.levelIndex);
        const decayRate = levelCfg.decayRate ?? (this.state === STATES.PLAYING_L2 ? 5.5 : 3.5);
        record.integrity = Math.max(0, record.integrity - decayRate * dt);
        if (record.integrity <= 0) {
          record.state = RECORD_STATES.DESTROYED;
          if (this.targetRecordId === record.id) {
            this.clearTypingBuffer();
          }
          const pen = levelCfg.penalties?.expire ?? { score: 40, integrity: 15 };
          this.spawnGlitchBurst(record.x, record.y, { count: 16, color: "#ff3b6b" });
          this.spawnPopup(record.x, record.y - 18, `-${pen.score} EXPIRED`, "#ff3b6b");
          this.applyPenalty({
            scoreLoss: pen.score,
            integrityLoss: pen.integrity,
            message: `${record.label} EXPIRED! -${pen.score} PTS / -${pen.integrity}% INT`,
          });
          if (this.state === STATES.LOSE) return;
          continue;
        }
      }

      if (record.x - record.radius < 0 || record.x + record.radius > this.width) {
        record.vx *= -1;
        record.x = Math.max(record.radius, Math.min(this.width - record.radius, record.x));
      }
      if (record.y - record.radius < 0 || record.y + record.radius > this.height) {
        record.vy *= -1;
        record.y = Math.max(record.radius, Math.min(this.height - record.radius, record.y));
      }

      // Record vs. firewall box bounce
      for (const fw of this.firewalls) {
        if (circleRectOverlap(record, fw)) {
          const dxFw = record.x - fw.x;
          const dyFw = record.y - fw.y;
          const overlapX = fw.width / 2 + record.radius - Math.abs(dxFw);
          const overlapY = fw.height / 2 + record.radius - Math.abs(dyFw);
          if (overlapX < overlapY) {
            record.x += dxFw >= 0 ? overlapX : -overlapX;
            record.vx *= -1;
          } else {
            record.y += dyFw >= 0 ? overlapY : -overlapY;
            record.vy *= -1;
          }
        }
      }

      const dist = Math.hypot(this.player.x - record.x, this.player.y - record.y);
      if (dist < half + record.radius) {
        if (record.isCorrupted) {
          if (this.invulnTimer <= 0) {
            this.lives -= 1;
            this.combo = 0;
            this.invulnTimer = 1.2;
            this.spawnGlitchBurst(this.player.x, this.player.y, { count: 18, color: "#ff3b6b" });
            this.spawnPopup(this.player.x, this.player.y - 24, "-1 LIFE", "#ff3b6b");
            this.flashTimer = 0.25;
            this.flashColor = "#ff3b6b";
            this.shakeTimer = 0.22;
            this.audio?.playTone(180, 0.16, "sawtooth");
            this.emitHud();

            if (this.lives <= 0) {
              this.setState(STATES.LOSE);
              return;
            }
            const level = getLevel(this.levelIndex);
            this.player.x = level.spawn.x;
            this.player.y = level.spawn.y;
          }
        } else {
          this.restoreRecord(record);
        }
      }
    }

    // Record vs. record bounding-circle elastic bounce
    for (let i = 0; i < this.records.length; i++) {
      const a = this.records[i];
      if (a.state === RECORD_STATES.RESCUED || a.state === RECORD_STATES.DESTROYED) continue;
      for (let j = i + 1; j < this.records.length; j++) {
        const b = this.records[j];
        if (b.state === RECORD_STATES.RESCUED || b.state === RECORD_STATES.DESTROYED) continue;
        if (!circlesOverlap(a, b)) continue;

        const dxR = b.x - a.x;
        const dyR = b.y - a.y;
        const distR = Math.hypot(dxR, dyR) || 1;
        const overlap = (a.radius + b.radius - distR) / 2;
        const nx = dxR / distR;
        const ny = dyR / distR;

        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const tempVx = a.vx;
        const tempVy = a.vy;
        a.vx = b.vx;
        a.vy = b.vy;
        b.vx = tempVx;
        b.vy = tempVy;
      }
    }

    // Update packet projectiles and resolve collisions
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < 0 || p.x > this.width || p.y < 0 || p.y > this.height) {
        this.packets.splice(i, 1);
        continue;
      }

      if (this.firewalls.some((fw) => circleRectOverlap(p, fw))) {
        this.spawnSparks(p.x, p.y, { count: 7, color: "#ffb020", speed: 120, life: 0.25, size: 2 });
        this.packets.splice(i, 1);
        this.audio?.playTone(260, 0.05, "square");
        continue;
      }

      const hitRecord = this.records.find(
        (r) =>
          r.state !== RECORD_STATES.RESCUED &&
          r.state !== RECORD_STATES.DESTROYED &&
          circlesOverlap(p, r)
      );
      if (hitRecord) {
        this.packets.splice(i, 1);
        if (hitRecord.isCorrupted) {
          this.purgeRecord(hitRecord);
        } else {
          this.restoreRecord(hitRecord);
        }
      }
    }

    const validRecords = this.records.filter((r) => !r.isCorrupted);
    if (validRecords.length > 0 && validRecords.every((r) => r.state === RECORD_STATES.RESCUED)) {
      if (this.state === STATES.PLAYING_L1 && LEVELS.length > 1) {
        this.levelIndex = 1;
        this.loadLevel(1);
        this.setState(STATES.LEVEL_2_INTRO);
        this.audio?.playTone(880, 0.12, "triangle");
        this.emitHud();
      } else {
        this.setState(STATES.WIN);
        this.audio?.playTone(1040, 0.18, "triangle");
      }
    }
  }

  emitHud() {
    const level = getLevel(this.levelIndex);
    this.onHudUpdate({
      level: this.levelIndex + 1,
      totalLevels: LEVELS.length,
      levelName: level.name,
      score: this.score,
      combo: this.combo,
      multiplier: this.getComboMultiplier(),
      integrity: Math.round(this.systemIntegrity),
      lives: this.lives,
      timeLeft: Math.ceil(this.timeLeft),
      activeTarget: this.getActiveTargetInfo(),
    });
  }

  getSnapshot() {
    const level = getLevel(this.levelIndex);
    return {
      width: this.width,
      height: this.height,
      state: this.state,
      level: this.levelIndex + 1,
      levelName: level.name,
      calibration: Boolean(level.calibration),
      combo: this.combo,
      timeLeft: this.timeLeft,
      systemIntegrity: this.systemIntegrity,
      flashTimer: this.flashTimer,
      flashColor: this.flashColor,
      shakeTimer: this.shakeTimer,
      feedbackText: this.feedbackText,
      feedbackTimer: this.feedbackTimer,
      player: this.player,
      records: this.records,
      firewalls: this.firewalls,
      packets: this.packets,
      particles: this.particles,
      popups: this.popups,
      fxRings: this.fxRings,
      time: this.time,
      typingBuffer: this.typingBuffer,
      targetRecordId: this.targetRecordId,
    };
  }
}

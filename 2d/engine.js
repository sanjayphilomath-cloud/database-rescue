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
    this.lives = 3;
    this.systemIntegrity = 100;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.flashColor = "#ff3b6b";
    this.shakeTimer = 0;
    this.feedbackText = "";
    this.feedbackTimer = 0;

    this.player = { x: 80, y: 80, size: 28, speed: 240 };
    this.records = [];
    this.typingBuffer = "";
    this.targetRecordId = null;
    this.loadLevel(0);
  }

  isPlaying() {
    return this.state === STATES.PLAYING_L1 || this.state === STATES.PLAYING_L2;
  }

  start() {
    this.score = 0;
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
    this.player.x = level.spawn.x;
    this.player.y = level.spawn.y;
    this.records = level.records.map((record) => ({ ...record }));
    this.clearTypingBuffer();
  }

  clearTypingBuffer() {
    this.typingBuffer = "";
    this.targetRecordId = null;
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

      const expectedPrompt = isPurge
        ? this.getPurgeCommand(match, candidate)
        : match.prompt.toUpperCase();

      if (candidate === expectedPrompt) {
        if (match.isCorrupted) {
          if (isPurge) {
            this.purgeRecord(match);
          } else {
            // Penalty for attempting to restore a corrupted record
            this.applyPenalty({
              scoreLoss: 50,
              integrityLoss: 20,
              message: "CORRUPT RESTORE! -50 PTS / -20% INT",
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
    this.applyPenalty({
      scoreLoss: 10,
      integrityLoss: 4,
      message: "WRONG KEY! -10 PTS / -4% INT",
    });
    return false;
  }

  applyPenalty({ scoreLoss = 0, integrityLoss = 0, message = "PENALTY" }) {
    this.score = Math.max(0, this.score - scoreLoss);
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
    this.score += 100;
    this.audio?.playTone(880, 0.1, "triangle");
    this.clearTypingBuffer();
    this.emitHud();
  }

  purgeRecord(record) {
    record.state = RECORD_STATES.DESTROYED;
    record.integrity = 0;
    this.score += 75;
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
        const decayRate = this.state === STATES.PLAYING_L2 ? 5.5 : 3.5;
        record.integrity = Math.max(0, record.integrity - decayRate * dt);
        if (record.integrity <= 0) {
          record.state = RECORD_STATES.DESTROYED;
          if (this.targetRecordId === record.id) {
            this.clearTypingBuffer();
          }
          this.applyPenalty({
            scoreLoss: 40,
            integrityLoss: 15,
            message: `${record.label} EXPIRED! -40 PTS / -15% INT`,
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

      const dist = Math.hypot(this.player.x - record.x, this.player.y - record.y);
      if (dist < half + record.radius) {
        if (record.isCorrupted) {
          if (this.invulnTimer <= 0) {
            this.lives -= 1;
            this.invulnTimer = 1.2;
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
          record.state = RECORD_STATES.RESCUED;
          this.score += 100;
          this.audio?.playTone(660, 0.08, "sine");
          this.emitHud();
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
    this.onHudUpdate({
      level: this.levelIndex + 1,
      score: this.score,
      lives: this.lives,
    });
  }

  getSnapshot() {
    return {
      width: this.width,
      height: this.height,
      state: this.state,
      level: this.levelIndex + 1,
      systemIntegrity: this.systemIntegrity,
      flashTimer: this.flashTimer,
      flashColor: this.flashColor,
      shakeTimer: this.shakeTimer,
      feedbackText: this.feedbackText,
      feedbackTimer: this.feedbackTimer,
      player: this.player,
      records: this.records,
      typingBuffer: this.typingBuffer,
      targetRecordId: this.targetRecordId,
    };
  }
}

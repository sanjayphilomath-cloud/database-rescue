import { getLevel, LEVELS } from "./levels.js";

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
    this.invulnTimer = 0;

    this.player = { x: 80, y: 80, size: 28, speed: 240 };
    this.nodes = [];
    this.hazards = [];
    this.loadLevel(0);
  }

  isPlaying() {
    return this.state === STATES.PLAYING_L1 || this.state === STATES.PLAYING_L2;
  }

  start() {
    this.score = 0;
    this.lives = 3;
    this.levelIndex = 0;
    this.invulnTimer = 0;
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
    this.nodes = level.nodes.map((node) => ({ ...node, rescued: false }));
    this.hazards = level.hazards.map((hazard) => ({ ...hazard }));
  }

  update(dt) {
    if (!this.isPlaying()) {
      return;
    }

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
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

    // Hazard collision -> lose a life / transition to LOSE
    if (this.invulnTimer <= 0) {
      for (const h of this.hazards) {
        const hitX = Math.abs(this.player.x - h.x) < half + h.width / 2;
        const hitY = Math.abs(this.player.y - h.y) < half + h.height / 2;
        if (hitX && hitY) {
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
          break;
        }
      }
    }

    for (const node of this.nodes) {
      if (node.rescued) continue;
      if (Math.hypot(this.player.x - node.x, this.player.y - node.y) < half + node.radius) {
        node.rescued = true;
        this.score += 100;
        this.audio?.playTone(660, 0.08, "sine");
        this.emitHud();
      }
    }

    if (this.nodes.length > 0 && this.nodes.every((n) => n.rescued)) {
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
      player: this.player,
      nodes: this.nodes,
      hazards: this.hazards,
    };
  }
}

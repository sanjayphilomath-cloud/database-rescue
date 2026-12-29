import { getLevel, LEVELS } from "./levels.js";

export class GameEngine {
  constructor({ width, height, audio, onHudUpdate, onStateChange }) {
    this.width = width;
    this.height = height;
    this.audio = audio;
    this.onHudUpdate = onHudUpdate ?? (() => {});
    this.onStateChange = onStateChange ?? (() => {});

    this.keys = new Set();
    this.state = "menu"; // "menu" | "playing" | "paused" | "gameover"
    this.levelIndex = 0;
    this.score = 0;
    this.lives = 3;

    this.player = { x: 80, y: 80, size: 28, speed: 240 };
    this.nodes = [];
    this.hazards = [];
    this.loadLevel(0);
  }

  start() {
    this.score = 0;
    this.lives = 3;
    this.levelIndex = 0;
    this.loadLevel(0);
    this.setState("playing");
    this.emitHud();
    this.audio?.playTone(520, 0.08, "triangle");
  }

  togglePause() {
    if (this.state === "playing") {
      this.setState("paused");
    } else if (this.state === "paused") {
      this.setState("playing");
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
    if (this.state !== "playing") {
      return;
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
      this.levelIndex = (this.levelIndex + 1) % LEVELS.length;
      this.loadLevel(this.levelIndex);
      this.audio?.playTone(880, 0.12, "triangle");
      this.emitHud();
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

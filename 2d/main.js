import { GameEngine } from "./engine.js";
import { Renderer } from "./renderer.js";
import { AudioManager } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const hudLevel = document.getElementById("hud-level");
const hudScore = document.getElementById("hud-score");
const hudLives = document.getElementById("hud-lives");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySubtitle = document.getElementById("overlay-subtitle");
const btnStart = document.getElementById("btn-start");
const btnMute = document.getElementById("btn-mute");

const audio = new AudioManager();
const renderer = new Renderer(canvas);
const engine = new GameEngine({
  width: renderer.width,
  height: renderer.height,
  audio,
  onHudUpdate: ({ level, score, lives }) => {
    hudLevel.textContent = String(level);
    hudScore.textContent = String(score);
    hudLives.textContent = String(lives);
  },
  onStateChange: (state) => {
    if (state === "playing") {
      overlay.classList.add("hidden");
    } else if (state === "paused") {
      overlayTitle.textContent = "Paused";
      overlaySubtitle.textContent = "Press P or click Resume to continue";
      btnStart.textContent = "Resume";
      overlay.classList.remove("hidden");
    } else if (state === "gameover") {
      overlayTitle.textContent = "Game Over";
      overlaySubtitle.textContent = "Press Start or Enter to try again";
      btnStart.textContent = "Restart";
      overlay.classList.remove("hidden");
    } else {
      overlayTitle.textContent = "Database Rescue";
      overlaySubtitle.textContent = "Press Start or Enter to begin";
      btnStart.textContent = "Start Game";
      overlay.classList.remove("hidden");
    }
  },
});

function handleResize() {
  const { width, height } = renderer.resize();
  engine.setBounds(width, height);
}

window.addEventListener("resize", handleResize);
handleResize();

btnStart.addEventListener("click", () => {
  audio.unlock();
  if (engine.state === "paused") {
    engine.togglePause();
  } else {
    engine.start();
  }
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇 Sound Off" : "🔊 Sound On";
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (engine.state === "menu" || engine.state === "gameover")) {
    audio.unlock();
    engine.start();
    return;
  }
  if (event.key === "p" || event.key === "P" || event.key === "Escape") {
    engine.togglePause();
    return;
  }
  engine.setKey(event.code, true);
});

window.addEventListener("keyup", (event) => {
  engine.setKey(event.code, false);
});

const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.1;
let accumulator = 0;
let lastTime = performance.now();

function loop(now) {
  const frameDt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT);
  lastTime = now;
  accumulator += frameDt;

  while (accumulator >= FIXED_DT) {
    engine.update(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  renderer.render(engine.getSnapshot());
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

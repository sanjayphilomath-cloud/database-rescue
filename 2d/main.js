import { GameEngine, STATES } from "./engine.js";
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
    switch (state) {
      case STATES.PLAYING_L1:
      case STATES.PLAYING_L2:
        overlay.classList.add("hidden");
        break;
      case STATES.LEVEL_1_INTRO:
        overlayTitle.textContent = "Level 1: Sector 01";
        overlaySubtitle.textContent = "Rescue all valid data nodes. Avoid corrupted blocks.";
        btnStart.textContent = "Begin Level 1";
        overlay.classList.remove("hidden");
        break;
      case STATES.LEVEL_2_INTRO:
        overlayTitle.textContent = "Level 2: Sector 02";
        overlaySubtitle.textContent = "Firewall density increased. Press Enter to deploy.";
        btnStart.textContent = "Begin Level 2";
        overlay.classList.remove("hidden");
        break;
      case STATES.PAUSED:
        overlayTitle.textContent = "Paused";
        overlaySubtitle.textContent = "Press P / Esc or click Resume to continue";
        btnStart.textContent = "Resume";
        overlay.classList.remove("hidden");
        break;
      case STATES.WIN:
        overlayTitle.textContent = "System Restored";
        overlaySubtitle.textContent = "All records rescued! Press Enter to play again.";
        btnStart.textContent = "Play Again";
        overlay.classList.remove("hidden");
        break;
      case STATES.LOSE:
        overlayTitle.textContent = "Database Corrupted";
        overlaySubtitle.textContent = "Signal lost. Press Enter to retry.";
        btnStart.textContent = "Retry";
        overlay.classList.remove("hidden");
        break;
      case STATES.TITLE:
      default:
        overlayTitle.textContent = "Database Rescue";
        overlaySubtitle.textContent = "Press Start or Enter to begin";
        btnStart.textContent = "Start Game";
        overlay.classList.remove("hidden");
        break;
    }
  },
});

function handleResize() {
  const { width, height } = renderer.resize();
  engine.setBounds(width, height);
}

window.addEventListener("resize", handleResize);
handleResize();

function handlePrimaryAction() {
  audio.unlock();
  if (engine.state === STATES.PAUSED) {
    engine.togglePause();
  } else if (engine.state === STATES.LEVEL_1_INTRO || engine.state === STATES.LEVEL_2_INTRO) {
    engine.confirmIntro();
  } else {
    engine.start();
  }
}

btnStart.addEventListener("click", handlePrimaryAction);

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇 Sound Off" : "🔊 Sound On";
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !engine.isPlaying() && engine.state !== STATES.PAUSED) {
    handlePrimaryAction();
    return;
  }

  if (engine.isPlaying()) {
    if (event.key === "Escape" && engine.typingBuffer.length > 0) {
      event.preventDefault();
      engine.handleTypingKey("Escape");
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      engine.handleTypingKey("Backspace");
      return;
    }
    if (event.key === " ") {
      event.preventDefault();
      if (engine.typingBuffer.length > 0) {
        engine.handleTypingKey(" ");
      } else {
        engine.firePacket();
      }
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      engine.handleTypingKey(event.key);
      return;
    }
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

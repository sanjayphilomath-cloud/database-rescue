import { GameEngine, STATES } from "./engine.js";
import { Renderer } from "./renderer.js";
import { AudioManager } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const hudLevel = document.getElementById("hud-level");
const hudScore = document.getElementById("hud-score");
const hudCombo = document.getElementById("hud-combo");
const hudIntegrity = document.getElementById("hud-integrity");
const hudIntegrityBar = document.getElementById("hud-integrity-bar");
const hudLives = document.getElementById("hud-lives");
const hudTimer = document.getElementById("hud-timer");
const hudTarget = document.getElementById("hud-target");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlaySubtitle = document.getElementById("overlay-subtitle");
const btnStart = document.getElementById("btn-start");
const btnRestart = document.getElementById("btn-restart");
const btnMute = document.getElementById("btn-mute");

function formatTimer(seconds) {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const audio = new AudioManager();
const renderer = new Renderer(canvas);
const engine = new GameEngine({
  width: renderer.width,
  height: renderer.height,
  audio,
  onHudUpdate: ({
    level,
    totalLevels = 2,
    levelName = "",
    rescuedCount = 0,
    targetRescues = null,
    score,
    combo = 0,
    multiplier = 1,
    integrity = 100,
    lives,
    timeLeft = 60,
    activeTarget = null,
  }) => {
    const quota = targetRescues ? ` [${rescuedCount}/${targetRescues}]` : "";
    hudLevel.textContent = levelName
      ? `${level}/${totalLevels} · ${levelName}${quota}`
      : String(level);
    hudScore.textContent = String(score);
    hudCombo.textContent = `x${multiplier} (${combo})`;
    hudCombo.className = combo >= 3 ? "status-valid" : "";

    hudIntegrity.textContent = `${integrity}%`;
    hudIntegrityBar.style.width = `${Math.max(0, Math.min(100, integrity))}%`;
    hudIntegrityBar.className = "hud-bar-fill";
    if (integrity <= 30) {
      hudIntegrity.className = "status-danger";
      hudIntegrityBar.classList.add("danger");
    } else if (integrity <= 60) {
      hudIntegrity.className = "status-warn";
      hudIntegrityBar.classList.add("warn");
    } else {
      hudIntegrity.className = "status-valid";
    }

    hudLives.textContent = String(lives);
    hudLives.className = lives <= 1 ? "status-danger" : "";

    hudTimer.textContent = formatTimer(timeLeft);
    hudTimer.className = timeLeft <= 10 ? "status-danger" : timeLeft <= 20 ? "status-warn" : "";

    if (activeTarget) {
      hudTarget.textContent = activeTarget.label;
      hudTarget.className = activeTarget.isCorrupted ? "status-warn" : "status-valid";
    } else {
      hudTarget.textContent = "NONE";
      hudTarget.className = "";
    }
  },
  onStateChange: (state) => {
    switch (state) {
      case STATES.PLAYING_L1:
      case STATES.PLAYING_L2:
        overlay.classList.add("hidden");
        break;
      case STATES.LEVEL_1_INTRO:
        overlayTitle.textContent = "Level 1: Calibration Sector";
        overlaySubtitle.textContent =
          "Low-hazard zone. Type valid prompts (SELECT) to RESTORE. Prefix corrupted ones (!DROP / ?DROP / PURGE DROP) or press Tab to PURGE.";
        btnStart.textContent = "Begin Calibration";
        overlay.classList.remove("hidden");
        break;
      case STATES.LEVEL_2_INTRO:
        overlayTitle.textContent = "Level 2: Shifting Core";
        overlaySubtitle.textContent =
          "50s countdown. Watch out for moving walls, cycling gates, energy lanes, faster spawns, and look-alike DECOY prompts! Restore 8 valid records.";
        btnStart.textContent = "Enter Shifting Core";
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

btnRestart.addEventListener("click", () => {
  audio.unlock();
  engine.start();
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇 Sound Off" : "🔊 Sound On";
});

// Sync initial HUD values
engine.emitHud();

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
    if (event.key === "Tab") {
      event.preventDefault();
      engine.handleTypingKey("Tab");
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

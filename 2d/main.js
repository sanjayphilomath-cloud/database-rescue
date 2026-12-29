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
const overlayReason = document.getElementById("overlay-reason");
const overlayStats = document.getElementById("overlay-stats");
const btnStart = document.getElementById("btn-start");
const btnOverlayRestart = document.getElementById("btn-overlay-restart");
const btnRestart = document.getElementById("btn-restart");
const btnMute = document.getElementById("btn-mute");

function renderStats(stats, isWin) {
  const items = [
    { label: "Final Score", value: String(stats.score), cls: isWin ? "good" : "" },
    { label: "Restored / Purged", value: `${stats.totalRestored} / ${stats.totalPurged}`, cls: "good" },
    { label: "Max Combo", value: `${stats.maxCombo}`, cls: stats.maxCombo >= 3 ? "good" : "" },
    { label: "Accuracy", value: `${stats.accuracy}%`, cls: stats.accuracy >= 85 ? "good" : stats.accuracy < 60 ? "bad" : "" },
    { label: "Integrity / Lives", value: `${stats.integrity}% · ${stats.lives}`, cls: stats.integrity >= 50 ? "good" : "bad" },
    { label: "Run Time", value: formatTimer(stats.runTime), cls: "" },
  ];
  overlayStats.innerHTML = items
    .map(
      (item) =>
        `<div class="stat-card"><span class="stat-label">${item.label}</span><span class="stat-value ${item.cls}">${item.value}</span></div>`
    )
    .join("");
  overlayStats.classList.remove("hidden");
}

function clearOverlayExtras() {
  overlayReason.textContent = "";
  overlayReason.classList.add("hidden");
  overlayStats.innerHTML = "";
  overlayStats.classList.add("hidden");
  btnOverlayRestart.classList.add("hidden");
}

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
      const icon = activeTarget.isCorrupted ? "◆ " : "● ";
      hudTarget.textContent = `${icon}${activeTarget.label}`;
      hudTarget.className = activeTarget.isCorrupted ? "status-warn" : "status-valid";
    } else {
      hudTarget.textContent = "NONE";
      hudTarget.className = "";
    }
  },
  onStateChange: (state, stats) => {
    clearOverlayExtras();
    switch (state) {
      case STATES.PLAYING_L1:
      case STATES.PLAYING_L2:
        overlay.classList.add("hidden");
        canvas.focus({ preventScroll: true });
        break;
      case STATES.LEVEL_1_INTRO:
        overlayTitle.textContent = "Level 1: Calibration Sector";
        overlaySubtitle.textContent =
          "Advance to L2: restore 3/3 valid records with ≥50% integrity. Type prompts to RESTORE; prefix corrupted (!DROP / ?DROP / PURGE DROP) or press Tab to PURGE.";
        btnStart.textContent = "Begin Calibration";
        overlay.classList.remove("hidden");
        break;
      case STATES.LEVEL_2_INTRO: {
        const l1 = stats?.l1Summary;
        const clearedNote = l1
          ? `L1 cleared (${l1.rescued}/${l1.quota} restored · ${l1.integrity}% INT ≥ ${l1.minIntegrity}%). `
          : "";
        overlayTitle.textContent = "Level 2: Shifting Core";
        overlaySubtitle.textContent =
          `${clearedNote}50s countdown: restore 8 valid records with ≥25% integrity. Watch for moving walls, cycling gates, lanes, and DECOY prompts!`;
        btnStart.textContent = "Enter Shifting Core";
        overlay.classList.remove("hidden");
        break;
      }
      case STATES.PAUSED:
        overlayTitle.textContent = "Paused";
        overlaySubtitle.textContent = "Press P / Esc to resume or R for instant restart.";
        btnStart.textContent = "Resume";
        btnOverlayRestart.classList.remove("hidden");
        overlay.classList.remove("hidden");
        break;
      case STATES.WIN:
        overlayTitle.textContent = "System Restored";
        overlaySubtitle.textContent = "All sectors stabilized! Press Enter / R for instant restart.";
        if (stats) renderStats(stats, true);
        btnStart.textContent = "Play Again";
        overlay.classList.remove("hidden");
        break;
      case STATES.LOSE:
        overlayTitle.textContent = "Database Corrupted";
        overlaySubtitle.textContent = `Stopped at ${stats?.level ?? 1}/${stats?.totalLevels ?? 2} (${stats?.levelName ?? ""}). Press Enter / R for instant restart.`;
        overlayReason.textContent = stats?.failureReason || "Signal lost before completing sector quota.";
        overlayReason.classList.remove("hidden");
        if (stats) renderStats(stats, false);
        btnStart.textContent = "Instant Retry";
        overlay.classList.remove("hidden");
        break;
      case STATES.TITLE:
      default:
        overlayTitle.textContent = "Database Rescue";
        overlaySubtitle.textContent = "Press Start or Enter to begin · L1: 3/3 & ≥50% INT → L2: 8/8 & ≥25% INT";
        btnStart.textContent = "Start Game";
        overlay.classList.remove("hidden");
        break;
    }
    if (!overlay.classList.contains("hidden")) {
      requestAnimationFrame(() => btnStart.focus({ preventScroll: true }));
    }
  },
});

function handleResize() {
  const { width, height } = renderer.resize();
  engine.setBounds(width, height);
}

window.addEventListener("resize", handleResize);
handleResize();

function handleBlur() {
  engine.clearKeys();
  if (engine.isPlaying()) {
    engine.togglePause();
  }
}

window.addEventListener("blur", handleBlur);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) handleBlur();
});

let isComposing = false;
window.addEventListener("compositionstart", () => {
  isComposing = true;
});
window.addEventListener("compositionend", () => {
  isComposing = false;
});

function handlePrimaryAction() {
  audio.unlock();
  if (engine.state === STATES.PAUSED) {
    engine.togglePause();
  } else if (engine.state === STATES.LEVEL_1_INTRO || engine.state === STATES.LEVEL_2_INTRO) {
    engine.confirmIntro();
  } else if (engine.state === STATES.WIN || engine.state === STATES.LOSE) {
    engine.restart();
  } else {
    engine.start();
  }
}

btnStart.addEventListener("click", handlePrimaryAction);

btnOverlayRestart.addEventListener("click", () => {
  audio.unlock();
  engine.restart();
});

btnRestart.addEventListener("click", () => {
  audio.unlock();
  engine.restart();
});

btnMute.addEventListener("click", () => {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? "🔇 Sound Off" : "🔊 Sound On";
});

// Sync initial HUD values
engine.emitHud();

// Toggleable verification harness (enable via ?debug=1 or __DB_RESCUE_DEBUG__.enable())
const debugParams = new URLSearchParams(window.location.search);
const debugHook = {
  enabled: debugParams.get("debug") === "1",
  enable() {
    this.enabled = true;
    return this.inspect();
  },
  disable() {
    this.enabled = false;
  },
  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  },
  inspect() {
    if (!this.enabled) return { enabled: false };
    return {
      enabled: true,
      state: engine.state,
      stats: engine.getStats(),
      snapshot: engine.getSnapshot(),
    };
  },
  spawnEdgeRecord({ isCorrupted = false, decoy = false, edge = "left", label } = {}) {
    if (!this.enabled) return null;
    const radius = isCorrupted ? 18 : 16;
    const w = engine.width || 800;
    const h = engine.height || 500;
    const pos = {
      left: { x: radius + 4, y: h * 0.5, vx: 45, vy: 0 },
      right: { x: w - radius - 4, y: h * 0.5, vx: -45, vy: 0 },
      top: { x: w * 0.5, y: radius + 84, vx: 0, vy: 45 },
      bottom: { x: w * 0.5, y: h - radius - 56, vx: 0, vy: -45 },
    }[edge] ?? { x: radius + 4, y: h * 0.5, vx: 45, vy: 0 };

    const prompt = label || (isCorrupted ? (decoy ? "SCHEMX" : "DROP") : "VERIFY");
    const rec = {
      id: `dbg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      label: prompt,
      prompt,
      isCorrupted,
      decoy,
      integrity: isCorrupted ? 20 : 100,
      radius,
      state: isCorrupted ? "corrupted" : "active",
      ...pos,
    };
    engine.records.push(rec);
    return rec;
  },
  simulateL1Complete() {
    if (!this.enabled) return null;
    engine.restart();
    for (const r of engine.records) {
      if (!r.isCorrupted && r.state !== "rescued") {
        engine.restoreRecord(r);
      }
    }
    engine.update(1 / 60);
    return this.inspect();
  },
  simulateL2Complete() {
    if (!this.enabled) return null;
    engine.levelIndex = 1;
    engine.loadLevel(1);
    engine.setState(STATES.PLAYING_L2);
    while (engine.rescuedCount < 8) {
      const valid = engine.records.find((r) => !r.isCorrupted && r.state !== "rescued");
      if (valid) {
        engine.restoreRecord(valid);
      } else {
        engine.rescuedCount += 1;
      }
    }
    engine.update(1 / 60);
    return this.inspect();
  },
};
window.__DB_RESCUE_DEBUG__ = debugHook;

window.addEventListener("keydown", (event) => {
  if (isComposing || event.isComposing || event.key === "Process" || event.keyCode === 229) {
    return;
  }

  if (
    (event.key === "r" || event.key === "R") &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    (engine.state === STATES.WIN || engine.state === STATES.LOSE || engine.state === STATES.PAUSED)
  ) {
    event.preventDefault();
    audio.unlock();
    engine.restart();
    return;
  }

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
    if (
      (event.code === "KeyW" || event.code === "KeyA" || event.code === "KeyS" || event.code === "KeyD") &&
      engine.typingBuffer.length === 0 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      engine.setKey(event.code, true);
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

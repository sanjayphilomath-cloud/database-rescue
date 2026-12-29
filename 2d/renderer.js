const THEME = {
  bg: "#03060c",
  gridMinor: "rgba(0, 229, 255, 0.045)",
  gridMajor: "rgba(0, 229, 255, 0.10)",
  player: "#00e5ff",
  playerBorder: "#d8f3ff",
  valid: "#00ff9d",
  validBorder: "#8cffcf",
  corrupt: "#ff3b6b",
  corruptBorder: "#ff99b3",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const height = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height, dpr };
  }

  render(snapshot) {
    const { ctx } = this;
    const width = this.width || snapshot.width;
    const height = this.height || snapshot.height;
    const {
      player,
      records = [],
      firewalls = [],
      packets = [],
      typingBuffer = "",
      targetRecordId = null,
      flashTimer = 0,
      flashColor = "#ff3b6b",
      shakeTimer = 0,
      feedbackText = "",
      feedbackTimer = 0,
    } = snapshot;

    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Background
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, width, height);

    // Dual-scale cyber grid
    const minorStep = 40;
    const majorStep = 160;
    ctx.lineWidth = 1;

    ctx.strokeStyle = THEME.gridMinor;
    ctx.beginPath();
    for (let x = minorStep; x < width; x += minorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = minorStep; y < height; y += minorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = THEME.gridMajor;
    ctx.beginPath();
    for (let x = majorStep; x < width; x += majorStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = majorStep; y < height; y += majorStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Firewall barrier nodes (box collision obstacles)
    ctx.save();
    ctx.shadowColor = "#ffb020";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(255, 176, 32, 0.25)";
    ctx.strokeStyle = "#ffb020";
    ctx.lineWidth = 2;
    for (const fw of firewalls) {
      const rx = fw.x - fw.width / 2;
      const ry = fw.y - fw.height / 2;
      ctx.fillRect(rx, ry, fw.width, fw.height);
      ctx.strokeRect(rx, ry, fw.width, fw.height);
    }
    ctx.restore();

    // Packet projectiles
    ctx.save();
    ctx.shadowColor = THEME.player;
    ctx.shadowBlur = 10;
    ctx.fillStyle = THEME.playerBorder;
    for (const p of packets) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Records (valid vs. corrupted)
    ctx.font = 'bold 11px ui-monospace, "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    for (const record of records) {
      if (record.state === "rescued" || record.state === "destroyed") continue;

      const isCorrupt = record.isCorrupted;
      const isTargeted = record.id === targetRecordId;
      const color = isCorrupt ? THEME.corrupt : THEME.valid;
      const border = isTargeted ? THEME.player : isCorrupt ? THEME.corruptBorder : THEME.validBorder;

      ctx.save();
      ctx.shadowColor = isTargeted ? THEME.player : color;
      ctx.shadowBlur = isTargeted ? 22 : 14;
      ctx.beginPath();
      ctx.arc(record.x, record.y, record.radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = isTargeted ? 3 : 2;
      ctx.stroke();

      if (isTargeted) {
        ctx.beginPath();
        ctx.arc(record.x, record.y, record.radius + 7, 0, Math.PI * 2);
        ctx.strokeStyle = THEME.player;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();

      // Label / typing prompt (prefix corrupted records with purge command hint)
      const basePrompt = record.prompt || record.label;
      const promptText = isCorrupt ? `!${basePrompt}` : basePrompt;
      ctx.fillStyle = isTargeted ? THEME.playerBorder : border;
      ctx.fillText(promptText, record.x, record.y - record.radius - 8);
    }

    // Active typing input buffer HUD
    if (typingBuffer.length > 0) {
      const boxText = `> ${typingBuffer}_`;
      ctx.font = 'bold 15px ui-monospace, "Cascadia Code", Consolas, monospace';
      const padX = 16;
      const boxW = Math.max(140, ctx.measureText(boxText).width + padX * 2);
      const boxH = 34;
      const boxX = (width - boxW) / 2;
      const boxY = height - 86;

      ctx.save();
      ctx.fillStyle = "rgba(8, 16, 30, 0.9)";
      ctx.strokeStyle = THEME.player;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = THEME.player;
      ctx.shadowBlur = 12;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.shadowBlur = 0;
      ctx.fillStyle = THEME.playerBorder;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(boxText, width / 2, boxY + boxH / 2);
      ctx.restore();
    }

    // Player
    ctx.save();
    ctx.shadowColor = THEME.player;
    ctx.shadowBlur = 14;
    const half = player.size / 2;
    ctx.fillStyle = THEME.player;
    ctx.fillRect(player.x - half, player.y - half, player.size, player.size);
    ctx.strokeStyle = THEME.playerBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x - half, player.y - half, player.size, player.size);
    ctx.restore();

    ctx.restore(); // end shake transform

    // Penalty screen flash
    if (flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.32, flashTimer * 1.1);
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Floating penalty feedback banner
    if (feedbackTimer > 0 && feedbackText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, feedbackTimer * 1.5);
      ctx.font = 'bold 14px ui-monospace, "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = THEME.corruptBorder;
      ctx.shadowColor = THEME.corrupt;
      ctx.shadowBlur = 10;
      ctx.fillText(feedbackText, width / 2, 66);
      ctx.restore();
    }
  }
}

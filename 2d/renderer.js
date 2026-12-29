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
    const { player, records = [] } = snapshot;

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

    // Records (valid vs. corrupted)
    ctx.font = 'bold 11px ui-monospace, "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";

    for (const record of records) {
      if (record.state === "rescued" || record.state === "destroyed") continue;

      const isCorrupt = record.isCorrupted;
      const color = isCorrupt ? THEME.corrupt : THEME.valid;
      const border = isCorrupt ? THEME.corruptBorder : THEME.validBorder;

      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(record.x, record.y, record.radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Label / typing prompt
      ctx.fillStyle = border;
      ctx.fillText(record.prompt || record.label, record.x, record.y - record.radius - 6);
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
  }
}

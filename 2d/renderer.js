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
    const { player, nodes, hazards } = snapshot;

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

    // Corrupted records / hazards
    ctx.save();
    ctx.shadowColor = THEME.corrupt;
    ctx.shadowBlur = 12;
    ctx.fillStyle = THEME.corrupt;
    ctx.strokeStyle = THEME.corruptBorder;
    ctx.lineWidth = 1.5;
    for (const h of hazards) {
      const rx = h.x - h.width / 2;
      const ry = h.y - h.height / 2;
      ctx.fillRect(rx, ry, h.width, h.height);
      ctx.strokeRect(rx, ry, h.width, h.height);
    }
    ctx.restore();

    // Valid records / data nodes to rescue
    ctx.save();
    ctx.shadowColor = THEME.valid;
    ctx.shadowBlur = 14;
    for (const node of nodes) {
      if (node.rescued) continue;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fillStyle = THEME.valid;
      ctx.fill();
      ctx.strokeStyle = THEME.validBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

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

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
    ctx.fillStyle = "#070b16";
    ctx.fillRect(0, 0, width, height);

    // Subtle grid
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    const step = 40;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Hazards (placeholder obstacles)
    ctx.fillStyle = "#ef4444";
    for (const h of hazards) {
      ctx.fillRect(h.x - h.width / 2, h.y - h.height / 2, h.width, h.height);
    }

    // Data nodes to rescue
    for (const node of nodes) {
      if (node.rescued) continue;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#22c55e";
      ctx.fill();
      ctx.strokeStyle = "#86efac";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player
    const half = player.size / 2;
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(player.x - half, player.y - half, player.size, player.size);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.strokeRect(player.x - half, player.y - half, player.size, player.size);
  }
}

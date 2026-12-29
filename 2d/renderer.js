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
      lanes = [],
      packets = [],
      particles = [],
      popups = [],
      fxRings = [],
      time = 0,
      calibration = false,
      state = "",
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

    // Background + subtle radial terminal glow
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, width, height);

    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    bgGrad.addColorStop(0, "rgba(0, 229, 255, 0.055)");
    bgGrad.addColorStop(0.6, "rgba(8, 20, 42, 0.03)");
    bgGrad.addColorStop(1, "rgba(0, 0, 0, 0.42)");
    ctx.fillStyle = bgGrad;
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

    // Shifting Core energy lanes (flowing directional guides)
    for (const lane of lanes) {
      if (lane.axis !== "x") continue;
      const cy = height * lane.ratio;
      const top = cy - lane.height / 2;
      ctx.save();
      ctx.fillStyle = "rgba(0, 229, 255, 0.035)";
      ctx.fillRect(0, top, width, lane.height);
      ctx.strokeStyle = "rgba(0, 229, 255, 0.14)";
      ctx.lineWidth = 1;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -lane.dir * time * 42;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(width, top);
      ctx.moveTo(0, top + lane.height);
      ctx.lineTo(width, top + lane.height);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle directional lane chevrons
      ctx.strokeStyle = "rgba(0, 229, 255, 0.12)";
      ctx.lineWidth = 1.5;
      const spacing = 120;
      const offset = ((lane.dir * time * 45) % spacing + spacing) % spacing;
      for (let x = offset - spacing; x < width + spacing; x += spacing) {
        const arrow = lane.dir * 8;
        ctx.beginPath();
        ctx.moveTo(x - arrow, cy - 8);
        ctx.lineTo(x, cy);
        ctx.lineTo(x - arrow, cy + 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Firewall barrier nodes & cycling lane gates
    for (const fw of firewalls) {
      const rx = fw.x - fw.width / 2;
      const ry = fw.y - fw.height / 2;
      const isGate = fw.kind === "gate";
      ctx.save();
      if (isGate && fw.isOpen) {
        ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
        ctx.fillStyle = "rgba(0, 229, 255, 0.05)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.fillRect(rx, ry, fw.width, fw.height);
        ctx.strokeRect(rx, ry, fw.width, fw.height);
      } else {
        const barColor = isGate ? "#ff5c8a" : "#ffb020";
        ctx.shadowColor = barColor;
        ctx.shadowBlur = 12;
        ctx.fillStyle = isGate ? "rgba(255, 92, 138, 0.28)" : "rgba(255, 176, 32, 0.25)";
        ctx.strokeStyle = barColor;
        ctx.lineWidth = 2;
        ctx.fillRect(rx, ry, fw.width, fw.height);
        ctx.strokeRect(rx, ry, fw.width, fw.height);

        // Moving wall / gate stripe accents
        if (isGate || fw.amp) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = isGate ? "rgba(255, 153, 179, 0.5)" : "rgba(255, 210, 120, 0.45)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (fw.height > fw.width) {
            for (let y = ry + 10; y < ry + fw.height - 6; y += 14) {
              ctx.moveTo(rx + 4, y);
              ctx.lineTo(rx + fw.width - 4, y + 6);
            }
          } else {
            for (let x = rx + 10; x < rx + fw.width - 6; x += 14) {
              ctx.moveTo(x, ry + 4);
              ctx.lineTo(x + 6, ry + fw.height - 4);
            }
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Packet projectiles with glowing comet trails
    ctx.save();
    for (const p of packets) {
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const tx = p.x - (p.vx / speed) * 18;
      const ty = p.y - (p.vy / speed) * 18;

      const trail = ctx.createLinearGradient(tx, ty, p.x, p.y);
      trail.addColorStop(0, "rgba(0, 229, 255, 0)");
      trail.addColorStop(1, "rgba(0, 229, 255, 0.85)");
      ctx.strokeStyle = trail;
      ctx.lineWidth = p.radius * 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.shadowColor = THEME.player;
      ctx.shadowBlur = 12;
      ctx.fillStyle = THEME.playerBorder;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Telegraph lock-on beam from player to targeted record
    const targetedRecord = records.find(
      (r) => r.id === targetRecordId && r.state !== "rescued" && r.state !== "destroyed"
    );
    if (targetedRecord) {
      ctx.save();
      ctx.strokeStyle = targetedRecord.isCorrupted
        ? "rgba(255, 176, 32, 0.45)"
        : "rgba(0, 229, 255, 0.38)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(targetedRecord.x, targetedRecord.y);
      ctx.stroke();
      ctx.restore();
    }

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

      // Subtle corruption pulse + dashed hazard telegraph ring
      if (isCorrupt) {
        const pulse = 0.5 + 0.5 * Math.sin(time * (calibration ? 4.5 : 6));
        ctx.save();
        ctx.globalAlpha = (calibration ? 0.35 : 0.18) + pulse * 0.3;
        ctx.strokeStyle = THEME.corrupt;
        ctx.lineWidth = calibration ? 2 : 1.5;
        if (calibration) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(record.x, record.y, record.radius + 6 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = isTargeted ? THEME.player : color;
      ctx.shadowBlur = isTargeted ? 22 : 14;
      ctx.beginPath();
      if (isCorrupt) {
        // Diamond / rotated square silhouette for colorblind distinction
        const d = record.radius * 1.18;
        ctx.moveTo(record.x, record.y - d);
        ctx.lineTo(record.x + d, record.y);
        ctx.lineTo(record.x, record.y + d);
        ctx.lineTo(record.x - d, record.y);
        ctx.closePath();
      } else {
        ctx.arc(record.x, record.y, record.radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = isTargeted ? 3 : 2;
      ctx.stroke();

      // Inner glyph for instant shape-based distinction (valid check vs. corrupt X)
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#03060c";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (isCorrupt) {
        const g = Math.max(4, record.radius * 0.34);
        ctx.moveTo(record.x - g, record.y - g);
        ctx.lineTo(record.x + g, record.y + g);
        ctx.moveTo(record.x + g, record.y - g);
        ctx.lineTo(record.x - g, record.y + g);
      } else {
        const g = Math.max(4, record.radius * 0.36);
        ctx.moveTo(record.x - g, record.y);
        ctx.lineTo(record.x - g * 0.2, record.y + g * 0.75);
        ctx.lineTo(record.x + g, record.y - g * 0.65);
      }
      ctx.stroke();

      // Integrity arc telegraph for valid records
      if (!isCorrupt) {
        const ratio = Math.max(0, Math.min(1, record.integrity / 100));
        ctx.shadowBlur = 0;
        ctx.strokeStyle = ratio < 0.35 ? THEME.corrupt : THEME.validBorder;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(
          record.x,
          record.y,
          record.radius + 4,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * ratio
        );
        ctx.stroke();
      }

      // Animated rotating targeting reticle with corner brackets
      if (isTargeted) {
        const rr = record.radius + 11;
        const reticleColor = isCorrupt ? "#ffb020" : THEME.player;
        ctx.shadowColor = reticleColor;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = reticleColor;
        ctx.lineWidth = 1.5;

        ctx.save();
        ctx.translate(record.x, record.y);
        ctx.rotate(time * 1.8);
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Crosshair ticks
        const tick = 5;
        ctx.beginPath();
        ctx.moveTo(-rr - tick, 0);
        ctx.lineTo(-rr + 2, 0);
        ctx.moveTo(rr - 2, 0);
        ctx.lineTo(rr + tick, 0);
        ctx.moveTo(0, -rr - tick);
        ctx.lineTo(0, -rr + 2);
        ctx.moveTo(0, rr - 2);
        ctx.lineTo(0, rr + tick);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Label / typing prompt with matched prefix highlighting & decoy glitch shimmer
      const basePrompt = record.prompt || record.label;
      const promptText = isCorrupt ? `!${basePrompt}` : basePrompt;
      const labelY = record.y - record.radius - (isTargeted ? 18 : 10);
      const glitchJitterX =
        record.decoy && Math.sin(time * 18 + record.x * 0.1) > 0.72
          ? (Math.sin(time * 73) > 0 ? 2 : -2)
          : 0;
      const labelX = record.x + glitchJitterX;
      if (isTargeted && typingBuffer.length > 0) {
        const totalW = ctx.measureText(promptText).width;
        const startX = labelX - totalW / 2;
        const matchLen = Math.min(typingBuffer.length, promptText.length);
        const matched = promptText.slice(0, matchLen);
        const rest = promptText.slice(matchLen);
        ctx.textAlign = "left";
        ctx.fillStyle = isCorrupt ? "#ffb020" : THEME.player;
        ctx.fillText(matched, startX, labelY);
        ctx.fillStyle = THEME.playerBorder;
        ctx.fillText(rest, startX + ctx.measureText(matched).width, labelY);
        ctx.textAlign = "center";
      } else {
        ctx.fillStyle = isTargeted ? THEME.playerBorder : border;
        ctx.fillText(promptText, labelX, labelY);
      }

      // Calibration Sector role sub-badges (RESTORE vs. PURGE)
      if (calibration) {
        ctx.save();
        ctx.font = 'bold 9px ui-monospace, "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = isCorrupt ? "#ffb020" : "rgba(140, 255, 207, 0.85)";
        ctx.fillText(
          isCorrupt ? "CORRUPT · ! / ?" : "VALID · RESTORE",
          record.x,
          record.y + record.radius + 8
        );
        ctx.restore();
      } else if (record.decoy) {
        ctx.save();
        ctx.font = 'bold 8px ui-monospace, "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "rgba(255, 153, 179, 0.82)";
        ctx.fillText("DECOY", record.x, record.y + record.radius + 7);
        ctx.restore();
      }
    }

    // Expanding telegraph shockwave rings
    for (const ring of fxRings) {
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2 * alpha + 0.5;
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Typing sparks & corruption glitch burst particles
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = pt.kind === "glitch" ? 6 : 8;
      if (pt.kind === "glitch") {
        ctx.fillRect(pt.x - pt.w / 2, pt.y - pt.h / 2, pt.w, pt.h);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating delta popups
    ctx.font = 'bold 12px ui-monospace, "Cascadia Code", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of popups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      ctx.fillStyle = pop.color;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 8;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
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

    // Player (cyber-drone cursor with corner brackets and glowing core)
    ctx.save();
    const half = player.size / 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    ctx.translate(player.x, player.y);

    // Outer ambient ring
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.2 + pulse * 0.2})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, half + 6 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Main chassis
    ctx.shadowColor = THEME.player;
    ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(0, 229, 255, 0.22)";
    ctx.strokeStyle = THEME.player;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -half);
    ctx.lineTo(half, 0);
    ctx.lineTo(0, half);
    ctx.lineTo(-half, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright core
    ctx.shadowBlur = 10;
    ctx.fillStyle = THEME.playerBorder;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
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

    // Calibration Sector teaching legend strip
    if (calibration && state === "playing_L1") {
      const legendText = "[✓] VALID: Type prompt to RESTORE   |   [×] CORRUPT: Type !PROMPT / ?PROMPT / PURGE PROMPT (or Tab)";
      ctx.save();
      ctx.font = 'bold 11px ui-monospace, "Cascadia Code", Consolas, monospace';
      const padX = 14;
      const boxW = Math.min(width - 24, ctx.measureText(legendText).width + padX * 2);
      const boxH = 26;
      const boxX = (width - boxW) / 2;
      const boxY = 68;
      ctx.fillStyle = "rgba(8, 16, 30, 0.82)";
      ctx.strokeStyle = "rgba(0, 229, 255, 0.32)";
      ctx.lineWidth = 1;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.fillStyle = "#b8e6ff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(legendText, width / 2, boxY + boxH / 2);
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
      ctx.fillText(feedbackText, width / 2, calibration && state === "playing_L1" ? 102 : 66);
      ctx.restore();
    }
  }
}

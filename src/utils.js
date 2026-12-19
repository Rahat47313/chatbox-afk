export function drawPixelLine(ctx, x0, y0, x1, y1, color, px = 1) {
  let ix0 = Math.round(x0 / px);
  let iy0 = Math.round(y0 / px);
  const ix1 = Math.round(x1 / px);
  const iy1 = Math.round(y1 / px);

  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  ctx.fillStyle = color;
  while (true) {
    ctx.fillRect(ix0 * px, iy0 * px, px, px);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; ix0 += sx; }
    if (e2 < dx) { err += dx; iy0 += sy; }
  }
}

export function drawSprite(ctx, grid, palette, x, y, s = 1.5, flipX = false, withShadow = true) {
  const h = grid.length;
  const w = grid[0].length;
  const startX = Math.round(x - (w * s) / 2);
  const startY = Math.round(y - h * s);

  if (withShadow) {
    // Angled soft shadow + faint upside-down ice reflection (like img1)
    ctx.save();
    ctx.fillStyle = 'rgba(4, 12, 24, 0.38)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x + 4), Math.round(y + 1), w * s * 0.48, Math.max(1.5, s * 1.1), 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.16;
    for (let r = h - 1; r >= Math.floor(h * 0.45); r--) {
      for (let c = 0; c < w; c++) {
        const ch = grid[r][c];
        if (ch === '.' || !palette[ch]) continue;
        ctx.fillStyle = palette[ch];
        const dc = flipX ? w - 1 - c : c;
        const ry = y + (h - 1 - r) * s * 0.45;
        ctx.fillRect(Math.round(startX + dc * s), Math.round(ry), Math.ceil(s), Math.ceil(s * 0.6));
      }
    }
    ctx.restore();
  }

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = grid[r][c];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      const dc = flipX ? w - 1 - c : c;
      ctx.fillRect(Math.round(startX + dc * s), Math.round(startY + r * s), Math.ceil(s), Math.ceil(s));
    }
  }
}

/**
 * Prevents actors from phasing through each other using soft swerve-avoidance
 * plus hard elliptical collision separation.
 */
export function resolveActorCollisions(actors, dt, options = {}) {
  const rx = options.radiusX ?? 18;
  const ry = options.radiusY ?? 10;
  const minY = options.minY ?? 24;
  const maxY = options.maxY ?? 200;

  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (a.skipCollision) continue;

    for (let j = i + 1; j < actors.length; j++) {
      const b = actors[j];
      if (b.skipCollision) continue;

      let dx = b.x - a.x;
      let dy = b.y - a.y;
      if (dx === 0 && dy === 0) {
        dx = 0.5;
        dy = (i % 2 === 0 ? 1 : -1) * 0.5;
      }

      const nx = dx / rx;
      const ny = dy / ry;
      const dist = Math.hypot(nx, ny);

      // 1. Early swerve avoidance when approaching within 1.9x radius
      if (dist < 1.9 && dist > 0.001) {
        const steer = (1.9 - dist) * 26 * dt;
        const uy = Math.abs(ny) < 0.15 ? (i % 2 === 0 ? -1 : 1) : ny / dist;
        const ux = nx / dist;

        a.x -= ux * steer * 0.45;
        b.x += ux * steer * 0.45;
        a.y -= uy * steer * 0.85;
        b.y += uy * steer * 0.85;
      }

      // 2. Hard collision separation so sprites never overlap/phase through
      const dx2 = b.x - a.x;
      const dy2 = b.y - a.y;
      const dist2 = Math.hypot(dx2 / rx, dy2 / ry);
      if (dist2 < 1 && dist2 > 0.0001) {
        const overlap = (1 - dist2) * 0.5;
        const pushX = (dx2 / dist2) * overlap;
        const pushY = (dy2 / dist2) * overlap;
        a.x -= pushX;
        a.y -= pushY;
        b.x += pushX;
        b.y += pushY;
      }

      a.y = Math.max(minY, Math.min(maxY, a.y));
      b.y = Math.max(minY, Math.min(maxY, b.y));
    }
  }
}

export function createShuffleBag(length) {
  let bag = [];
  let last = -1;
  return () => {
    if (length <= 1) return 0;
    if (bag.length === 0) {
      bag = Array.from({ length }, (_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[0] === last) [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    last = bag.shift();
    return last;
  };
}
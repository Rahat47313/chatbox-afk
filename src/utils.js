export function drawSprite(ctx, grid, palette, x, y, s = 1.5, flipX = false, withShadow = true) {
  const h = grid.length;
  const w = grid[0].length;
  const startX = Math.round(x - (w * s) / 2);
  const startY = Math.round(y - h * s);

  if (withShadow) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 16, 30, 0.42)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), w * s * 0.42, Math.max(1.5, s * 1.1), 0, 0, Math.PI * 2);
    ctx.fill();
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
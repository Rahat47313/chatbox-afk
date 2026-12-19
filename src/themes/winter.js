import { drawPixelLine, drawSprite, resolveActorCollisions } from '../utils.js';

let refractCounter = 0;

// ============================================================================
// Sprites & Palettes
// ============================================================================

const WINTER_PALETTES = [
  { B: '#f8fafc', A: '#dc2626', K: '#991b1b', H: '#f4c7a1', E: '#1e293b', S: '#fde047', C: '#ef4444', J: '#b91c1c', G: '#f8fafc', P: '#1e293b', O: '#451a03' },
  { B: '#f8fafc', A: '#0284c7', K: '#075985', H: '#eac096', E: '#1e293b', S: '#fb923c', C: '#38bdf8', J: '#0369a1', G: '#f8fafc', P: '#172554', O: '#3f2e21' },
  { B: '#f8fafc', A: '#16a34a', K: '#166534', H: '#d9a077', E: '#1e293b', S: '#f472b6', C: '#4ade80', J: '#15803d', G: '#f8fafc', P: '#334155', O: '#451a03' },
  { B: '#f8fafc', A: '#d97706', K: '#92400e', H: '#f1c27d', E: '#1e293b', S: '#38bdf8', C: '#f59e0b', J: '#b45309', G: '#f8fafc', P: '#1e293b', O: '#3f2e21' },
];

const WINTER_SPRITES = {
  walkA: [
    '....BB....',
    '...AAAA...',
    '..AAKKAA..',
    '..BBBBBB..',
    '..HHHHHH..',
    '..HHEEHH..',
    '...SSSS...',
    '..CCCCCC..',
    '.GCCJJCCG.',
    '..CCJJCC..',
    '..PP..PP..',
    '.PP....PP.',
    '.OO....OO.',
  ],
  walkB: [
    '....BB....',
    '...AAAA...',
    '..AAKKAA..',
    '..BBBBBB..',
    '..HHHHHH..',
    '..HHEEHH..',
    '...SSSS...',
    '..CCCCCC..',
    '..GCJJCG..',
    '..CCJJCC..',
    '...PPPP...',
    '..PP..PP..',
    '..OO..OO.',
  ],
  idle: [
    '....BB....',
    '...AAAA...',
    '..AAKKAA..',
    '..BBBBBB..',
    '..HHHHHH..',
    '..HHEEHH..',
    '...SSSS...',
    '..CCCCCC..',
    '.GCCJJCCG.',
    '..CCJJCC..',
    '..PP..PP..',
    '..PP..PP..',
    '..OO..OO..',
  ],
  sit: [
    '....BB....',
    '...AAAA...',
    '..AAKKAA..',
    '..BBBBBB..',
    '..HHHHHH..',
    '..HHEEHH..',
    '...SSSS...',
    '..CCCCCC..',
    '..CCJJCCG.',
    '..PPPPPP..',
    '..OO..OO..',
  ],
  goalNet: [
    '.RRRRRRRR.',
    'RRWWWWWWWR',
    'R.W.W.W.WR',
    'RWW.W.W.WR',
    'R.W.W.W.WR',
    'RWW.W.W.WR',
    'R.W.W.W.WR',
    'R........R',
  ],
};

// ============================================================================
// Optical SVG Refraction + Chromatic Aberration (Chromium)
// ============================================================================

function createIceRefraction(overlayEl) {
  const filterId = `cb-afk-winter-refract-${++refractCounter}`;
  const isChromium = typeof window !== 'undefined' && !!window.chrome;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;';

  svg.innerHTML = `
    <defs>
      <filter id="${filterId}" x="0" y="0" width="100" height="100"
              filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage x="0" y="0" width="100" height="100" preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" scale="2.16" result="dispR"/>
        <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR"/>
        <feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" scale="2.10" result="dispG"/>
        <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG"/>
        <feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" scale="2.04" result="dispB"/>
        <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB"/>
        <feBlend in="chanR" in2="chanG" mode="screen" result="chanRG"/>
        <feBlend in="chanRG" in2="chanB" mode="screen" result="chanRGB"/>
        <feColorMatrix in="chanRGB" type="matrix"
          values="0.9064 0 0 0 -0.0796  0 1.0624 0 0 -0.0312  0 0 1.1404 0 0.0156  0 0 0 1 0"/>
      </filter>
    </defs>
  `;

  const filterEl = svg.querySelector('filter');
  const feImage = svg.querySelector('feImage');
  overlayEl.prepend(svg);

  function updateMap(w, h) {
    filterEl.setAttribute('width', String(w));
    filterEl.setAttribute('height', String(h));
    feImage.setAttribute('width', String(w));
    feImage.setAttribute('height', String(h));

    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = Math.max(64, Math.round(w / 2));
    mapCanvas.height = Math.max(32, Math.round(h / 2));
    const mctx = mapCanvas.getContext('2d');
    const img = mctx.createImageData(mapCanvas.width, mapCanvas.height);
    const data = img.data;

    for (let y = 0; y < mapCanvas.height; y++) {
      for (let x = 0; x < mapCanvas.width; x++) {
        const idx = (y * mapCanvas.width + x) * 4;
        const nx = x / mapCanvas.width - 0.5;
        const ny = y / mapCanvas.height - 0.5;
        const edgeWeight = Math.min(1, Math.abs(nx) * 1.4 + Math.abs(ny) * 1.4);
        const waveX = Math.sin(x * 0.18 + Math.cos(y * 0.22) * 2) * 38 * edgeWeight;
        const waveY = Math.cos(y * 0.22 + Math.sin(x * 0.15) * 2) * 38 * edgeWeight;
        const grain = (Math.random() - 0.5) * 20;

        data[idx] = Math.max(0, Math.min(255, Math.round(128 + waveX + grain)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + waveY + grain)));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }
    mctx.putImageData(img, 0, 0);
    feImage.setAttribute('href', mapCanvas.toDataURL('image/png'));
  }

  function applyFilter(state, progress = 0) {
    let rule = 'none';
    if (state === 'frozen') {
      rule = isChromium
        ? `url("#${filterId}") blur(1.4px) saturate(1.039)`
        : 'blur(3.5px) saturate(1.05)';
    } else if (state === 'freezing') {
      rule = `blur(${(progress * 1.8).toFixed(2)}px)`;
    } else if (state === 'hover-thawed') {
      rule = 'blur(0.6px)';
    }
    overlayEl.style.backdropFilter = rule;
    overlayEl.style.webkitBackdropFilter = rule;
  }

  return {
    updateMap,
    applyFilter,
    destroy: () => svg.remove(),
  };
}

// ============================================================================
// Pixelated Sparse Ice Cracks + Corner Frost + Trapped Bubbles (matches img1)
// ============================================================================

function drawFrostCrystal(ctx, cx, cy, radius, arms = 6) {
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + 0.2;
    const ex = cx + Math.cos(a) * radius;
    const ey = cy + Math.sin(a) * radius;
    drawPixelLine(ctx, cx, cy, ex, ey, 'rgba(215, 244, 255, 0.26)', 1);

    // Tiny crystalline barbs along each arm
    for (const frac of [0.45, 0.72]) {
      const bx = cx + Math.cos(a) * radius * frac;
      const by = cy + Math.sin(a) * radius * frac;
      const bLen = radius * 0.28;
      drawPixelLine(ctx, bx, by, bx + Math.cos(a + 0.7) * bLen, by + Math.sin(a + 0.7) * bLen, 'rgba(215, 244, 255, 0.20)', 1);
      drawPixelLine(ctx, bx, by, bx + Math.cos(a - 0.7) * bLen, by + Math.sin(a - 0.7) * bLen, 'rgba(215, 244, 255, 0.20)', 1);
    }
  }
}

function drawBubbleCluster(ctx, cx, cy, count) {
  for (let i = 0; i < count; i++) {
    const bx = cx + (Math.random() - 0.5) * 34;
    const by = cy + (Math.random() - 0.5) * 20;
    const r = 1 + Math.random() * 2.2;
    ctx.strokeStyle = 'rgba(180, 232, 255, 0.28)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(235, 250, 255, 0.4)';
    ctx.fillRect(Math.round(bx - r * 0.4), Math.round(by - r * 0.4), 1, 1);
  }
}

function drawIceBackdrop(ctx, width, height) {
  ctx.clearRect(0, 0, width + 1, height + 1);

  // 1. Very faint Voronoi-like ice tension lines (no chunky diagonal stripes)
  ctx.save();
  ctx.strokeStyle = 'rgba(195, 238, 255, 0.055)';
  ctx.lineWidth = 1;
  const nodes = [
    [width * 0.18, 0],
    [width * 0.52, height * 0.35],
    [width * 0.85, height * 0.12],
    [width * 0.36, height],
    [width * 0.74, height],
  ];
  const edges = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 4]];
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(nodes[a][0], nodes[a][1]);
    ctx.lineTo(nodes[b][0], nodes[b][1]);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Sparse, angular, pixel-stepped stress fractures (matches img1!)
  function drawFracture(x, y, angle, segments, segLen, hasFork = false) {
    let cx = x;
    let cy = y;
    let a = angle;

    for (let i = 0; i < segments; i++) {
      a += (Math.random() - 0.5) * 0.24;
      const nx = cx + Math.cos(a) * segLen;
      const ny = cy + Math.sin(a) * segLen;

      // Subtle shadow + crisp 1px pixel-stepped fracture
      drawPixelLine(ctx, cx, cy + 1, nx, ny + 1, 'rgba(6, 18, 34, 0.32)', 1);
      drawPixelLine(ctx, cx, cy, nx, ny, 'rgba(225, 247, 255, 0.55)', 1);

      if (hasFork && i === Math.floor(segments / 2)) {
        const fa = a + (Math.random() > 0.5 ? 0.55 : -0.55);
        const fx = nx + Math.cos(fa) * segLen * 0.9;
        const fy = ny + Math.sin(fa) * segLen * 0.9;
        drawPixelLine(ctx, nx, ny, fx, fy, 'rgba(210, 242, 255, 0.35)', 1);
      }
      cx = nx;
      cy = ny;
    }
  }

  // Top-right main angular fracture + subtle horizontal splinter
  drawFracture(width - 12, 4, Math.PI * 0.85, 4, Math.min(width * 0.045, 26), true);
  drawFracture(width - 52, 26, Math.PI * 0.98, 2, 22, false);
  // Subtle top-center & bottom-left hairline cracks
  drawFracture(width * 0.58, 2, Math.PI * 0.40, 2, 20, false);
  drawFracture(width * 0.40, height - 2, -Math.PI * 0.58, 2, 18, false);
  drawFracture(2, height * 0.62, Math.PI * 0.10, 3, Math.min(width * 0.04, 24), true);

  // 3. Delicate frost crystal ferns in corners + trapped air bubbles
  drawFrostCrystal(ctx, width - 14, 14, 18, 6);
  drawFrostCrystal(ctx, 12, 12, 11, 5);
  drawBubbleCluster(ctx, width * 0.63, 22, 10);
  drawBubbleCluster(ctx, width * 0.30, height - 18, 7);
}

function drawCreepingIce(ctx, width, height, progress, noiseSeed) {
  ctx.clearRect(0, 0, width + 1, height + 1);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(30, 82, 122, 0.40)');
  grad.addColorStop(0.5, 'rgba(16, 48, 76, 0.32)');
  grad.addColorStop(1, 'rgba(22, 65, 100, 0.44)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Bright icy frosted border halo (like img1)
  const rim = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.18,
    width / 2, height / 2, Math.max(width, height) * 0.60
  );
  rim.addColorStop(0, 'rgba(190, 235, 255, 0)');
  rim.addColorStop(0.70, 'rgba(165, 222, 255, 0.10)');
  rim.addColorStop(1, 'rgba(215, 244, 255, 0.36)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, width, height);

  if (progress >= 1) return;

  const rx = width * 0.52 * (1 - progress);
  const ry = height * 0.54 * (1 - progress);
  const cx = width / 2;
  const cy = height / 2;
  const points = 72;
  const jitterScale = Math.sin(progress * Math.PI) * 14;

  const path = new Path2D();
  for (let i = 0; i <= points; i++) {
    const theta = (i / points) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const superX = Math.sign(cos) * Math.pow(Math.abs(cos), 0.45) * rx;
    const superY = Math.sign(sin) * Math.pow(Math.abs(sin), 0.75) * ry;
    const jag =
      (Math.sin(theta * 11 + noiseSeed) * 0.5 +
        Math.cos(theta * 23 - noiseSeed * 1.7) * 0.35 +
        Math.sin(theta * 37 + noiseSeed * 0.5) * 0.15) *
      jitterScale;

    const px = cx + superX + cos * jag;
    const py = cy + superY + sin * jag * 0.6;
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(path);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(210, 244, 255, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.shadowColor = 'rgba(130, 215, 255, 0.9)';
  ctx.shadowBlur = 8;
  ctx.stroke(path);
  ctx.restore();
}

// ============================================================================
// Helper: Fluttering Scarf Trail Behind Moving Skaters (like img1)
// ============================================================================

function drawFlutterScarf(ctx, x, y, dirMovingRight, color, t, seed) {
  const dir = dirMovingRight ? -1 : 1;
  const sx = Math.round(x + dir * 2);
  const sy = Math.round(y - 11);
  const wave = Math.sin(t * 9 + seed) * 1.5;

  ctx.fillStyle = color;
  ctx.fillRect(sx, sy, 3, 2);
  ctx.fillRect(Math.round(sx + dir * 3), Math.round(sy + wave * 0.5), 3, 1);
  ctx.fillRect(Math.round(sx + dir * 6), Math.round(sy + wave), 2, 1);
}

// ============================================================================
// Phase-Driven Winter Vignettes (With Collision Avoidance + Depth Sorting)
// ============================================================================

function createWinterScenes() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rand = (min, max) => min + Math.random() * (max - min);

  return [
    // 1. Ice Skaters (with collision avoidance & pixelated skate arcs)
    {
      name: 'skaters',
      init(w, h) {
        this.trails = [];
        this.elapsed = 0;
        this.actDuration = rand(12, 16);
        this.phase = 'active';
        const count = 3 + Math.floor(Math.random() * 2);
        this.skaters = Array.from({ length: count }, (_, i) => {
          const fromLeft = Math.random() < 0.5;
          return {
            x: fromLeft ? -25 - i * 48 : w + 25 + i * 48,
            y: h * (0.44 + (i % 3) * 0.14),
            vx: (fromLeft ? 1 : -1) * rand(58, 86),
            vy: rand(-14, 14),
            phase: rand(0, Math.PI * 2),
            freq: rand(1.4, 2.2),
            pal: WINTER_PALETTES[i % WINTER_PALETTES.length],
            skipCollision: false,
          };
        });
      },
      update(dt, t, w, h) {
        this.elapsed += dt;
        if (this.phase === 'active' && this.elapsed >= this.actDuration) this.phase = 'exit';

        for (const s of this.skaters) {
          const prevX = s.x;
          const prevY = s.y;
          s.x += s.vx * dt;
          s.y += (Math.sin(t * s.freq + s.phase) * 24 + s.vy) * dt;
          s.y = Math.max(26, Math.min(h - 8, s.y));
          s.skipCollision = s.x < 0 || s.x > w;

          if (s.x > -16 && s.x < w + 16) {
            this.trails.push({ x0: prevX, y0: prevY, x1: s.x, y1: s.y, life: 1 });
          }
        }

        // Prevent skaters from phasing through each other!
        resolveActorCollisions(this.skaters, dt, {
          radiusX: 22,
          radiusY: 12,
          minY: 26,
          maxY: h - 8,
        });

        let anyVisible = false;
        for (const s of this.skaters) {
          if (this.phase === 'active') {
            if (s.vx > 0 && s.x > w + 32) s.x = -28;
            if (s.vx < 0 && s.x < -32) s.x = w + 28;
            anyVisible = true;
          } else if (s.x > -34 && s.x < w + 34) {
            anyVisible = true;
          }
        }

        this.trails.forEach((tr) => (tr.life -= dt * 0.24));
        this.trails = this.trails.filter((tr) => tr.life > 0);
        return this.phase === 'exit' && !anyVisible && this.trails.length === 0;
      },
      draw(ctx, t) {
        for (const tr of this.trails) {
          drawPixelLine(ctx, tr.x0, tr.y0, tr.x1, tr.y1, `rgba(215, 246, 255, ${tr.life * 0.45})`, 1);
        }

        const sorted = [...this.skaters].sort((a, b) => a.y - b.y);
        for (const s of sorted) {
          const sp = Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
          drawSprite(ctx, sp, s.pal, s.x, s.y, 1.5, s.vx < 0);
          drawFlutterScarf(ctx, s.x, s.y, s.vx > 0, s.pal.S, t, s.phase);
        }
      },
    },

    // 2. Ice Fishing
    {
      name: 'fishing',
      init(w, h) {
        this.fromLeft = Math.random() < 0.5;
        const dir = this.fromLeft ? 1 : -1;
        this.campX = this.fromLeft ? w * rand(0.14, 0.22) : w * rand(0.78, 0.86);
        this.holeX = this.campX + dir * 28;
        this.y = h * rand(0.70, 0.78);
        this.charX = this.fromLeft ? -24 : w + 24;
        this.targetX = this.campX + dir * 8;
        this.pal = pick(WINTER_PALETTES);

        this.phase = 'enter';
        this.timer = 0;
        this.campAlpha = 0;
        this.holeRadius = 0;
        this.rodDeployed = 0;
      },
      update(dt, t, w) {
        this.timer += dt;
        const dir = this.fromLeft ? 1 : -1;

        if (this.phase === 'enter') {
          const dx = this.targetX - this.charX;
          if (Math.abs(dx) <= 2) {
            this.charX = this.targetX;
            this.phase = 'setup';
            this.timer = 0;
          } else {
            this.charX += Math.sign(dx) * 52 * dt;
          }
        } else if (this.phase === 'setup') {
          this.campAlpha = Math.min(1, this.timer / 1.4);
          this.holeRadius = Math.min(1, Math.max(0, (this.timer - 0.6) / 1.0));
          if (this.timer >= 1.8) {
            this.phase = 'fish';
            this.timer = 0;
          }
        } else if (this.phase === 'fish') {
          this.rodDeployed = Math.min(1, this.rodDeployed + dt * 2.5);
          if (this.timer >= 10) {
            this.phase = 'packup';
            this.timer = 0;
          }
        } else if (this.phase === 'packup') {
          this.rodDeployed = Math.max(0, this.rodDeployed - dt * 3);
          this.campAlpha = Math.max(0, 1 - this.timer / 1.2);
          this.holeRadius = this.campAlpha;
          if (this.timer >= 1.3) {
            this.phase = 'exit';
            this.timer = 0;
          }
        } else if (this.phase === 'exit') {
          this.charX -= dir * 56 * dt;
          if ((this.fromLeft && this.charX <= -28) || (!this.fromLeft && this.charX >= w + 28)) {
            return true;
          }
        }
        return false;
      },
      draw(ctx, t) {
        const dir = this.fromLeft ? 1 : -1;

        if (this.campAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = this.campAlpha;
          const gx = this.campX - dir * 12;

          const glow = ctx.createRadialGradient(gx, this.y - 6, 2, gx, this.y - 6, 30);
          glow.addColorStop(0, 'rgba(255, 200, 95, 0.52)');
          glow.addColorStop(1, 'rgba(255, 145, 40, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(gx - 32, this.y - 36, 64, 44);

          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(gx, this.y, 10, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(gx - 2, this.y - 1, 7, Math.PI, 0);
          ctx.fill();

          ctx.fillStyle = '#fde047';
          ctx.fillRect(Math.round(gx + dir * 9), Math.round(this.y - 5), 3, 4);

          if (this.holeRadius > 0) {
            const rx = 7 * this.holeRadius;
            const ry = 3 * this.holeRadius;
            ctx.fillStyle = '#082f49';
            ctx.beginPath();
            ctx.ellipse(this.holeX, this.y - 1, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
            ctx.lineWidth = 1;
            ctx.stroke();

            const rip = (t * 0.8) % 1;
            ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - rip) * 0.5})`;
            ctx.beginPath();
            ctx.ellipse(this.holeX, this.y - 1, rx * (0.4 + rip * 0.5), ry * (0.4 + rip * 0.5), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        const isWalking = this.phase === 'enter' || this.phase === 'exit';
        const sp = isWalking
          ? Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB
          : this.phase === 'fish' ? WINTER_SPRITES.sit : WINTER_SPRITES.idle;
        const faceLeft = this.phase === 'exit' ? this.fromLeft : !this.fromLeft;
        drawSprite(ctx, sp, this.pal, this.charX, this.y, 1.5, faceLeft);

        if (this.rodDeployed > 0) {
          const handX = this.charX + dir * 5;
          const handY = this.y - 8;
          const tipX = this.charX + dir * (16 * this.rodDeployed);
          const tipY = this.y - 19 * this.rodDeployed;
          const bob = Math.sin(t * 3.2) * 1.2;

          ctx.save();
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(handX, handY);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          if (this.rodDeployed > 0.8) {
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.quadraticCurveTo(
              (tipX + this.holeX) / 2 + dir * 3,
              (tipY + this.y) / 2 + 2,
              this.holeX,
              this.y - 1 + bob
            );
            ctx.stroke();

            ctx.fillStyle = '#ef4444';
            ctx.fillRect(Math.round(this.holeX - 1), Math.round(this.y - 2 + bob), 2, 2);
          }
          ctx.restore();
        }
      },
    },

    // 3. Ice Hockey (with collision avoidance so players never overlap)
    {
      name: 'hockey',
      init(w, h) {
        this.trails = [];
        this.elapsed = 0;
        this.phase = 'enter';
        this.leftGoalX = w * 0.20;
        this.rightGoalX = w * 0.80;
        this.midY = h * 0.64;
        this.netAlpha = 0;
        this.puck = { x: w * 0.5, y: this.midY, vx: pick([-1, 1]) * 95, vy: rand(-30, 30) };
        this.players = [
          { x: -24, tx: this.leftGoalX + 16, y: this.midY, pal: WINTER_PALETTES[0], team: -1, goalie: true, skipCollision: false },
          { x: w + 24, tx: this.rightGoalX - 16, y: this.midY, pal: WINTER_PALETTES[1], team: 1, goalie: true, skipCollision: false },
          { x: -45, tx: w * 0.40, y: h * 0.50, pal: WINTER_PALETTES[0], team: -1, phase: 0, skipCollision: false },
          { x: w + 45, tx: w * 0.60, y: h * 0.74, pal: WINTER_PALETTES[1], team: 1, phase: 2, skipCollision: false },
          { x: -65, tx: w * 0.46, y: h * 0.76, pal: WINTER_PALETTES[0], team: -1, phase: 4, skipCollision: false },
        ];
      },
      update(dt, t, w, h) {
        this.elapsed += dt;

        if (this.phase === 'enter') {
          this.netAlpha = Math.min(1, this.elapsed / 1.2);
          let allIn = true;
          for (const p of this.players) {
            const dx = p.tx - p.x;
            if (Math.abs(dx) > 3) {
              p.x += Math.sign(dx) * 85 * dt;
              allIn = false;
            }
            p.skipCollision = p.x < 0 || p.x > w;
          }
          if (allIn && this.netAlpha >= 1) {
            this.phase = 'play';
            this.elapsed = 0;
          }
        } else if (this.phase === 'play') {
          this.puck.x += this.puck.vx * dt;
          this.puck.y += this.puck.vy * dt;
          if (this.puck.x < this.leftGoalX + 14 || this.puck.x > this.rightGoalX - 14) {
            this.puck.vx *= -1;
            this.puck.x = Math.max(this.leftGoalX + 14, Math.min(this.rightGoalX - 14, this.puck.x));
          }
          if (this.puck.y < 26 || this.puck.y > h - 10) this.puck.vy *= -1;

          for (const p of this.players) {
            p.skipCollision = false;
            const prevX = p.x;
            const prevY = p.y;
            if (p.goalie) {
              p.y += (Math.max(h * 0.45, Math.min(h * 0.78, this.puck.y)) - p.y) * 3.5 * dt;
            } else {
              const tx = this.puck.x + p.team * 18;
              const ty = this.puck.y + Math.sin(t * 2 + p.phase) * 14;
              p.x += (tx - p.x) * 2 * dt;
              p.y += (ty - p.y) * 2 * dt;
              if (Math.hypot(p.x - this.puck.x, p.y - this.puck.y) < 16) {
                this.puck.vx = -p.team * rand(85, 135);
                this.puck.vy = rand(-55, 55);
              }
            }
            this.trails.push({ x0: prevX, y0: prevY, x1: p.x, y1: p.y, life: 1 });
          }

          resolveActorCollisions(this.players, dt, {
            radiusX: 18,
            radiusY: 11,
            minY: 26,
            maxY: h - 10,
          });

          if (this.elapsed >= 13) {
            this.phase = 'exit';
            this.elapsed = 0;
          }
        } else if (this.phase === 'exit') {
          this.netAlpha = Math.max(0, 1 - this.elapsed / 1.0);
          let anyOnScreen = false;
          for (const p of this.players) {
            p.skipCollision = p.x < 0 || p.x > w;
            const prevX = p.x;
            p.x += (p.team < 0 ? -95 : 95) * dt;
            if (p.x > -30 && p.x < w + 30) {
              anyOnScreen = true;
              this.trails.push({ x0: prevX, y0: p.y, x1: p.x, y1: p.y, life: 1 });
            }
          }
          resolveActorCollisions(this.players, dt, { radiusX: 18, radiusY: 10, minY: 26, maxY: h - 10 });
          if (!anyOnScreen && this.netAlpha <= 0 && this.trails.length === 0) return true;
        }

        this.trails.forEach((tr) => (tr.life -= dt * 0.32));
        this.trails = this.trails.filter((tr) => tr.life > 0);
        return false;
      },
      draw(ctx, t) {
        if (this.netAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = this.netAlpha;
          const netPal = { R: '#dc2626', W: '#e2e8f0' };
          drawSprite(ctx, WINTER_SPRITES.goalNet, netPal, this.leftGoalX, this.midY + 6, 2, false);
          drawSprite(ctx, WINTER_SPRITES.goalNet, netPal, this.rightGoalX, this.midY + 6, 2, true);
          ctx.restore();
        }

        for (const tr of this.trails) {
          drawPixelLine(ctx, tr.x0, tr.y0, tr.x1, tr.y1, `rgba(215, 245, 255, ${tr.life * 0.4})`, 1);
        }

        const sp = Math.floor(t * 7) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
        const sorted = [...this.players].sort((a, b) => a.y - b.y);
        for (const p of sorted) {
          const faceLeft = this.phase === 'exit' ? p.team < 0 : p.x > this.puck.x;
          drawSprite(ctx, sp, p.pal, p.x, p.y, 1.5, faceLeft);

          const dir = faceLeft ? -1 : 1;
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x + dir * 3, p.y - 8);
          ctx.lineTo(p.x + dir * 9, p.y - 1);
          ctx.lineTo(p.x + dir * 12, p.y - 1);
          ctx.stroke();
        }

        if (this.phase === 'play') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(Math.round(this.puck.x), Math.round(this.puck.y - 2), 3, 2);
        }
      },
    },

    // 4. Kiting
    {
      name: 'kiting',
      init(w, h) {
        this.fromLeft = Math.random() < 0.5;
        const base = this.fromLeft ? w * rand(0.18, 0.30) : w * rand(0.70, 0.82);
        this.phase = 'enter';
        this.timer = 0;
        this.kiteLift = 0;
        this.flyers = [
          { x: this.fromLeft ? -24 : w + 24, tx: base - 18, y: h * 0.72, pal: WINTER_PALETTES[0], kiteColor: '#ef4444', phase: 0, skipCollision: false },
          { x: this.fromLeft ? -56 : w + 56, tx: base + 18, y: h * 0.80, pal: WINTER_PALETTES[2], kiteColor: '#38bdf8', phase: 1.6, skipCollision: false },
        ];
      },
      update(dt, t, w, h) {
        this.timer += dt;

        if (this.phase === 'enter') {
          let allArrived = true;
          for (const f of this.flyers) {
            const dx = f.tx - f.x;
            if (Math.abs(dx) > 2) {
              f.x += Math.sign(dx) * 56 * dt;
              allArrived = false;
            }
            f.skipCollision = f.x < 0 || f.x > w;
          }
          resolveActorCollisions(this.flyers, dt, { radiusX: 20, radiusY: 10, minY: 28, maxY: h - 6 });
          if (allArrived) {
            this.phase = 'fly';
            this.timer = 0;
          }
        } else if (this.phase === 'fly') {
          this.kiteLift = Math.min(1, this.kiteLift + dt * 0.9);
          if (this.timer >= 10) {
            this.phase = 'reel';
            this.timer = 0;
          }
        } else if (this.phase === 'reel') {
          this.kiteLift = Math.max(0, this.kiteLift - dt * 1.1);
          if (this.kiteLift <= 0) {
            this.phase = 'exit';
            this.timer = 0;
          }
        } else if (this.phase === 'exit') {
          let anyVisible = false;
          const dir = this.fromLeft ? -1 : 1;
          for (const f of this.flyers) {
            f.x += dir * 60 * dt;
            f.skipCollision = f.x < 0 || f.x > w;
            if (f.x > -30 && f.x < w + 30) anyVisible = true;
          }
          resolveActorCollisions(this.flyers, dt, { radiusX: 20, radiusY: 10, minY: 28, maxY: h - 6 });
          if (!anyVisible) return true;
        }
        return false;
      },
      draw(ctx, t) {
        const windDir = this.fromLeft ? 1 : -1;
        const sorted = [...this.flyers].sort((a, b) => a.y - b.y);
        for (const f of sorted) {
          const isMoving = this.phase === 'enter' || this.phase === 'exit';
          const sp = isMoving
            ? Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB
            : WINTER_SPRITES.idle;
          const faceLeft = this.phase === 'exit' ? this.fromLeft : !this.fromLeft;
          drawSprite(ctx, sp, f.pal, f.x, f.y, 1.5, faceLeft);

          if (this.kiteLift > 0.02) {
            const handX = f.x + windDir * 4;
            const handY = f.y - 9;
            const targetKx = f.x + windDir * 30 + Math.sin(t * 2.3 + f.phase) * 10;
            const targetKy = 14 + Math.cos(t * 2.9 + f.phase) * 5;
            const kx = handX + (targetKx - handX) * this.kiteLift;
            const ky = handY + (targetKy - handY) * this.kiteLift;

            ctx.strokeStyle = 'rgba(240, 248, 255, 0.65)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(handX, handY);
            ctx.quadraticCurveTo((handX + kx) / 2 - windDir * 5, (handY + ky) / 2 + 8, kx, ky);
            ctx.stroke();

            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(kx, ky + 7);
            ctx.quadraticCurveTo(
              kx - windDir * 6 + Math.sin(t * 7 + f.phase) * 3,
              ky + 12,
              kx - windDir * 10 + Math.cos(t * 7 + f.phase) * 4,
              ky + 18
            );
            ctx.stroke();

            ctx.fillStyle = f.kiteColor;
            ctx.beginPath();
            ctx.moveTo(kx, ky - 7);
            ctx.lineTo(kx + 6, ky);
            ctx.lineTo(kx, ky + 7);
            ctx.lineTo(kx - 6, ky);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      },
    },

    // 5. Snowball Fight (with collision avoidance + Y-sorting)
    {
      name: 'snowball-fight',
      init(w, h) {
        this.groundY = h * 0.78;
        this.phase = 'enter';
        this.timer = 0;
        this.leftTeam = [
          { x: -24, tx: w * rand(0.24, 0.30), y: this.groundY, pal: WINTER_PALETTES[0], cd: 0.4, side: -1, skipCollision: false },
          { x: -54, tx: w * rand(0.34, 0.40), y: this.groundY - 12, pal: WINTER_PALETTES[2], cd: 1.0, side: -1, skipCollision: false },
        ];
        this.rightTeam = [
          { x: w + 24, tx: w * rand(0.68, 0.74), y: this.groundY, pal: WINTER_PALETTES[1], cd: 0.7, side: 1, skipCollision: false },
          { x: w + 54, tx: w * rand(0.77, 0.83), y: this.groundY - 10, pal: WINTER_PALETTES[3], cd: 1.3, side: 1, skipCollision: false },
        ];
        this.snowballs = [];
        this.puffs = [];
      },
      update(dt, t, w, h) {
        this.timer += dt;
        const all = [...this.leftTeam, ...this.rightTeam];

        if (this.phase === 'enter') {
          let ready = true;
          for (const m of all) {
            const dx = m.tx - m.x;
            if (Math.abs(dx) > 2) {
              m.x += Math.sign(dx) * 68 * dt;
              ready = false;
            }
            m.skipCollision = m.x < 0 || m.x > w;
          }
          resolveActorCollisions(all, dt, { radiusX: 20, radiusY: 10, minY: 28, maxY: h - 6 });
          if (ready) {
            this.phase = 'fight';
            this.timer = 0;
          }
        } else if (this.phase === 'fight') {
          const throwFrom = (team, dir) => {
            for (const m of team) {
              m.cd -= dt;
              if (m.cd <= 0) {
                m.cd = rand(0.9, 1.8);
                this.snowballs.push({
                  x: m.x + dir * 7,
                  y: m.y - 10,
                  vx: dir * rand(130, 180),
                  vy: -rand(32, 54),
                });
              }
            }
          };
          throwFrom(this.leftTeam, 1);
          throwFrom(this.rightTeam, -1);
          if (this.timer >= 11) {
            this.phase = 'exit';
            this.timer = 0;
          }
        } else if (this.phase === 'exit') {
          let anyVisible = false;
          for (const m of this.leftTeam) {
            m.x -= 72 * dt;
            m.skipCollision = m.x < 0;
            if (m.x > -30) anyVisible = true;
          }
          for (const m of this.rightTeam) {
            m.x += 72 * dt;
            m.skipCollision = m.x > w;
            if (m.x < w + 30) anyVisible = true;
          }
          resolveActorCollisions(all, dt, { radiusX: 20, radiusY: 10, minY: 28, maxY: h - 6 });
          if (!anyVisible && this.snowballs.length === 0 && this.puffs.length === 0) return true;
        }

        for (const b of this.snowballs) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy += 95 * dt;
          if (b.y >= this.groundY) {
            b.dead = true;
            for (let i = 0; i < 5; i++) {
              this.puffs.push({ x: b.x, y: b.y, vx: rand(-28, 28), vy: -rand(10, 38), life: 0.45 });
            }
          }
        }
        this.snowballs = this.snowballs.filter((b) => !b.dead && b.x > -10 && b.x < w + 10);
        this.puffs.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        this.puffs = this.puffs.filter((p) => p.life > 0);
        return false;
      },
      draw(ctx, t) {
        const isMoving = this.phase === 'enter' || this.phase === 'exit';
        const sp = isMoving
          ? Math.floor(t * 7) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB
          : WINTER_SPRITES.idle;

        const sorted = [...this.leftTeam, ...this.rightTeam].sort((a, b) => a.y - b.y);
        for (const m of sorted) {
          const faceLeft = m.side < 0 ? this.phase === 'exit' : this.phase !== 'exit';
          drawSprite(ctx, sp, m.pal, m.x, m.y, 1.5, faceLeft);
        }

        ctx.fillStyle = '#ffffff';
        this.snowballs.forEach((b) => {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
          ctx.fill();
        });
        this.puffs.forEach((p) => {
          ctx.fillStyle = `rgba(255,255,255,${p.life * 2})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
        });
      },
    },
  ];
}

// ============================================================================
// Theme Export
// ============================================================================

export const winterTheme = {
  id: 'winter',
  overlayStyle: `
    .cb-afk-overlay[data-theme="winter"][data-state="freezing"],
    .cb-afk-overlay[data-theme="winter"][data-state="frozen"] {
      box-shadow:
        inset 0 0 26px rgba(170, 225, 255, 0.45),
        inset 0 0 8px rgba(225, 246, 255, 0.45),
        inset 0 1px 1px rgba(255, 255, 255, 0.65);
    }
    .cb-afk-overlay[data-theme="winter"][data-state="hover-thawed"] {
      box-shadow:
        inset 0 0 14px rgba(165, 220, 255, 0.18),
        inset 0 1px 1px rgba(255, 255, 255, 0.22);
    }
  `,
  drawTransition: drawCreepingIce,
  drawBackdrop: drawIceBackdrop,
  createScenes: createWinterScenes,

  createInstance(overlayEl, options) {
    const refract = createIceRefraction(overlayEl);
    let snow = [];
    let w = 0;
    let h = 0;

    function initSnow() {
      snow = Array.from({ length: options.snowflakes ?? 26 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vy: 10 + Math.random() * 16,
        vx: (Math.random() - 0.5) * 10,
        size: Math.random() > 0.7 ? 2 : 1,
      }));
    }

    return {
      onResize(nextW, nextH) {
        w = nextW;
        h = nextH;
        refract.updateMap(w, h);
        initSnow();
      },
      onStateChange(state, _el, progress) {
        refract.applyFilter(state, progress);
      },
      onTransitionStep(progress) {
        refract.applyFilter('freezing', progress);
      },
      onFrame(ctx, dt) {
        ctx.fillStyle = 'rgba(235, 248, 255, 0.7)';
        for (const fl of snow) {
          fl.x += fl.vx * dt;
          fl.y += fl.vy * dt;
          if (fl.y > h) { fl.y = -2; fl.x = Math.random() * w; }
          if (fl.x < 0) fl.x = w;
          if (fl.x > w) fl.x = 0;
          ctx.fillRect(Math.round(fl.x), Math.round(fl.y), fl.size, fl.size);
        }
      },
      onDestroy() {
        refract.destroy();
      },
    };
  },
};

export default winterTheme;
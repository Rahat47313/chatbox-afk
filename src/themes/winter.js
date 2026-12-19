import { drawSprite } from '../utils.js';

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
        const waveX = Math.sin(x * 0.18 + Math.cos(y * 0.22) * 2) * 40 * edgeWeight;
        const waveY = Math.cos(y * 0.22 + Math.sin(x * 0.15) * 2) * 40 * edgeWeight;
        const grain = (Math.random() - 0.5) * 22;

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
      rule = `blur(${(progress * 2.2).toFixed(2)}px)`;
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
// Ice Backdrop Cracks & Inward Frost Creep
// ============================================================================

function drawIceBackdrop(ctx, width, height) {
  ctx.clearRect(0, 0, width + 1, height + 1);

  ctx.save();
  const facets = [
    [[0, 0], [width * 0.28, 0], [width * 0.12, height * 0.65], [0, height * 0.4]],
    [[width, 0], [width * 0.72, 0], [width * 0.88, height * 0.7], [width, height * 0.45]],
    [[width * 0.35, height], [width * 0.62, 0], [width * 0.74, 0], [width * 0.46, height]],
  ];
  ctx.fillStyle = 'rgba(185, 232, 255, 0.045)';
  for (const poly of facets) {
    ctx.beginPath();
    poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const cracks = [];
  const seeds = [
    { x: width - 2, y: 4, angle: Math.PI * 0.84, len: Math.min(width * 0.28, 170) },
    { x: width - 28, y: 1, angle: Math.PI * 0.66, len: Math.min(width * 0.16, 95) },
    { x: 2, y: height - 10, angle: -Math.PI * 0.12, len: Math.min(width * 0.22, 125) },
    { x: 8, y: 2, angle: Math.PI * 0.22, len: Math.min(width * 0.12, 75) },
  ];

  function grow(x, y, angle, length, depth) {
    if (depth > 3 || length < 8) return;
    const steps = Math.max(4, Math.floor(length / 12));
    let cx = x;
    let cy = y;
    const pts = [{ x: cx, y: cy }];
    let a = angle;

    for (let i = 0; i < steps; i++) {
      a += (Math.random() - 0.5) * 0.55;
      const seg = length / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      pts.push({ x: cx, y: cy });
      if (Math.random() < 0.42 && depth < 3) {
        grow(cx, cy, a + (Math.random() > 0.5 ? 0.68 : -0.68), length * 0.5, depth + 1);
      }
    }
    cracks.push({ pts, alpha: Math.max(0.18, 0.46 - depth * 0.1) });
  }

  seeds.forEach((s) => grow(s.x, s.y, s.angle, s.len, 0));

  for (const cr of cracks) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(6, 20, 38, ${cr.alpha * 0.65})`;
    ctx.lineWidth = 1.1;
    cr.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y + 0.8) : ctx.lineTo(p.x, p.y + 0.8)));
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = `rgba(220, 246, 255, ${cr.alpha})`;
    ctx.lineWidth = 0.75;
    cr.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
}

function drawCreepingIce(ctx, width, height, progress, noiseSeed) {
  ctx.clearRect(0, 0, width + 1, height + 1);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(30, 82, 122, 0.40)');
  grad.addColorStop(0.5, 'rgba(16, 48, 76, 0.32)');
  grad.addColorStop(1, 'rgba(22, 65, 100, 0.44)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const rim = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.2,
    width / 2, height / 2, Math.max(width, height) * 0.62
  );
  rim.addColorStop(0, 'rgba(190, 235, 255, 0)');
  rim.addColorStop(0.72, 'rgba(165, 222, 255, 0.12)');
  rim.addColorStop(1, 'rgba(215, 244, 255, 0.34)');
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
// Phase-Driven Winter Vignettes
// ============================================================================

function createWinterScenes() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rand = (min, max) => min + Math.random() * (max - min);

  return [
    // 1. Ice Skaters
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
            x: fromLeft ? -25 - i * 45 : w + 25 + i * 45,
            y: h * rand(0.45, 0.78),
            vx: (fromLeft ? 1 : -1) * rand(58, 86),
            phase: rand(0, Math.PI * 2),
            amp: h * rand(0.09, 0.18),
            freq: rand(1.5, 2.3),
            pal: WINTER_PALETTES[i % WINTER_PALETTES.length],
          };
        });
      },
      update(dt, t, w, h) {
        this.elapsed += dt;
        if (this.phase === 'active' && this.elapsed >= this.actDuration) this.phase = 'exit';

        let anyVisible = false;
        for (const s of this.skaters) {
          s.x += s.vx * dt;
          s.y = Math.max(24, Math.min(h - 8, h * 0.62 + Math.sin(t * s.freq + s.phase) * s.amp));
          if (s.x > -20 && s.x < w + 20) this.trails.push({ x: s.x, y: s.y - 1, life: 1 });

          if (this.phase === 'active') {
            if (s.vx > 0 && s.x > w + 32) s.x = -28;
            if (s.vx < 0 && s.x < -32) s.x = w + 28;
            anyVisible = true;
          } else if (s.x > -34 && s.x < w + 34) {
            anyVisible = true;
          }
        }

        this.trails.forEach((tr) => (tr.life -= dt * 0.25));
        this.trails = this.trails.filter((tr) => tr.life > 0);
        return this.phase === 'exit' && !anyVisible && this.trails.length === 0;
      },
      draw(ctx, t) {
        for (const tr of this.trails) {
          ctx.fillStyle = `rgba(215, 246, 255, ${tr.life * 0.5})`;
          ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 3, 1);
        }
        for (const s of this.skaters) {
          const sp = Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
          drawSprite(ctx, sp, s.pal, s.x, s.y, 1.5, s.vx < 0);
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

    // 3. Ice Hockey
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
          { x: -24, tx: this.leftGoalX + 16, y: this.midY, pal: WINTER_PALETTES[0], team: -1, goalie: true },
          { x: w + 24, tx: this.rightGoalX - 16, y: this.midY, pal: WINTER_PALETTES[1], team: 1, goalie: true },
          { x: -45, tx: w * 0.40, y: h * 0.50, pal: WINTER_PALETTES[0], team: -1, phase: 0 },
          { x: w + 45, tx: w * 0.60, y: h * 0.74, pal: WINTER_PALETTES[1], team: 1, phase: 2 },
          { x: -65, tx: w * 0.46, y: h * 0.76, pal: WINTER_PALETTES[0], team: -1, phase: 4 },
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
            if (p.goalie) {
              p.y += (Math.max(h * 0.45, Math.min(h * 0.78, this.puck.y)) - p.y) * 3.5 * dt;
            } else {
              const tx = this.puck.x + p.team * 16;
              const ty = this.puck.y + Math.sin(t * 2 + p.phase) * 14;
              p.x += (tx - p.x) * 2 * dt;
              p.y += (ty - p.y) * 2 * dt;
              if (Math.hypot(p.x - this.puck.x, p.y - this.puck.y) < 16) {
                this.puck.vx = -p.team * rand(85, 135);
                this.puck.vy = rand(-55, 55);
              }
            }
            this.trails.push({ x: p.x, y: p.y - 1, life: 1 });
          }

          if (this.elapsed >= 13) {
            this.phase = 'exit';
            this.elapsed = 0;
          }
        } else if (this.phase === 'exit') {
          this.netAlpha = Math.max(0, 1 - this.elapsed / 1.0);
          let anyOnScreen = false;
          for (const p of this.players) {
            p.x += (p.team < 0 ? -95 : 95) * dt;
            if (p.x > -30 && p.x < w + 30) {
              anyOnScreen = true;
              this.trails.push({ x: p.x, y: p.y - 1, life: 1 });
            }
          }
          if (!anyOnScreen && this.netAlpha <= 0 && this.trails.length === 0) return true;
        }

        this.trails.forEach((tr) => (tr.life -= dt * 0.35));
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
          ctx.fillStyle = `rgba(215, 245, 255, ${tr.life * 0.45})`;
          ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 2, 1);
        }

        const sp = Math.floor(t * 7) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
        for (const p of this.players) {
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
          { x: this.fromLeft ? -24 : w + 24, tx: base - 14, y: h * 0.74, pal: WINTER_PALETTES[0], kiteColor: '#ef4444', phase: 0 },
          { x: this.fromLeft ? -52 : w + 52, tx: base + 16, y: h * 0.78, pal: WINTER_PALETTES[2], kiteColor: '#38bdf8', phase: 1.6 },
        ];
      },
      update(dt, t, w) {
        this.timer += dt;

        if (this.phase === 'enter') {
          let allArrived = true;
          for (const f of this.flyers) {
            const dx = f.tx - f.x;
            if (Math.abs(dx) > 2) {
              f.x += Math.sign(dx) * 56 * dt;
              allArrived = false;
            }
          }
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
            if (f.x > -30 && f.x < w + 30) anyVisible = true;
          }
          if (!anyVisible) return true;
        }
        return false;
      },
      draw(ctx, t) {
        const windDir = this.fromLeft ? 1 : -1;
        for (const f of this.flyers) {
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

    // 5. Snowball Fight
    {
      name: 'snowball-fight',
      init(w, h) {
        this.groundY = h * 0.78;
        this.phase = 'enter';
        this.timer = 0;
        this.leftTeam = [
          { x: -24, tx: w * rand(0.24, 0.30), y: this.groundY, pal: WINTER_PALETTES[0], cd: 0.4 },
          { x: -50, tx: w * rand(0.33, 0.39), y: this.groundY - 8, pal: WINTER_PALETTES[2], cd: 1.0 },
        ];
        this.rightTeam = [
          { x: w + 24, tx: w * rand(0.68, 0.74), y: this.groundY, pal: WINTER_PALETTES[1], cd: 0.7 },
          { x: w + 50, tx: w * rand(0.76, 0.82), y: this.groundY - 6, pal: WINTER_PALETTES[3], cd: 1.3 },
        ];
        this.snowballs = [];
        this.puffs = [];
      },
      update(dt, t, w) {
        this.timer += dt;

        if (this.phase === 'enter') {
          let ready = true;
          for (const m of [...this.leftTeam, ...this.rightTeam]) {
            const dx = m.tx - m.x;
            if (Math.abs(dx) > 2) {
              m.x += Math.sign(dx) * 68 * dt;
              ready = false;
            }
          }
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
            if (m.x > -30) anyVisible = true;
          }
          for (const m of this.rightTeam) {
            m.x += 72 * dt;
            if (m.x < w + 30) anyVisible = true;
          }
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

        this.leftTeam.forEach((m) => drawSprite(ctx, sp, m.pal, m.x, m.y, 1.5, this.phase === 'exit'));
        this.rightTeam.forEach((m) => drawSprite(ctx, sp, m.pal, m.x, m.y, 1.5, this.phase !== 'exit'));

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
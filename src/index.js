const STYLE_ID = 'chatbox-afk-styles';
const THEMES = new Map();

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .cb-afk-host {
      position: relative !important;
    }
    .cb-afk-overlay {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      overflow: hidden;
      z-index: 20;
      opacity: 0;
      --cb-blur: 0px;
      backdrop-filter: blur(var(--cb-blur));
      -webkit-backdrop-filter: blur(var(--cb-blur));
      transition: opacity 0.8s ease, box-shadow 0.4s ease;
    }
    .cb-afk-overlay[data-state="freezing"],
    .cb-afk-overlay[data-state="frozen"] {
      opacity: 1;
      box-shadow:
        inset 0 0 22px rgba(175, 230, 255, 0.42),
        inset 0 1px 2px rgba(255, 255, 255, 0.55);
    }
    .cb-afk-overlay[data-state="frozen"] {
      --cb-blur: 4.5px;
      transition: opacity 0.6s ease, backdrop-filter 1.2s ease, box-shadow 0.4s ease;
    }
    /* Hovering clears the center so UI is usable while keeping corner backdrop */
    .cb-afk-overlay[data-state="hover-thawed"] {
      opacity: 1;
      --cb-blur: 0.75px;
      box-shadow:
        inset 0 0 14px rgba(175, 228, 255, 0.22),
        inset 0 1px 1px rgba(255, 255, 255, 0.28);
      transition: opacity 0.3s ease, backdrop-filter 0.25s ease, box-shadow 0.3s ease;
    }
    .cb-afk-overlay[data-state="active"] {
      opacity: 0;
      --cb-blur: 0px;
      transition: opacity 1.1s ease, backdrop-filter 0.6s ease;
    }
    .cb-afk-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      image-rendering: pixelated;
      transition: opacity 0.25s ease;
    }
    .cb-afk-overlay[data-state="hover-thawed"] .cb-afk-transition-canvas,
    .cb-afk-overlay[data-state="hover-thawed"] .cb-afk-scene-canvas {
      opacity: 0;
    }
    .cb-afk-overlay[data-state="hover-thawed"] .cb-afk-backdrop-canvas {
      opacity: 0.55;
    }
  `;
  document.head.appendChild(style);
}

function injectThemeStyle(theme) {
  if (typeof document === 'undefined' || !theme?.overlayStyle) return;
  const id = `${STYLE_ID}-${theme.id}`;
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = theme.overlayStyle;
  document.head.appendChild(style);
}

// ============================================================================
// Pixel-Art & Utility Helpers
// ============================================================================

function drawSprite(ctx, grid, palette, x, y, s = 2, flipX = false) {
  const h = grid.length;
  const w = grid[0].length;
  const startX = Math.round(x - (w * s) / 2);
  const startY = Math.round(y - h * s);

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = grid[r][c];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      const dc = flipX ? w - 1 - c : c;
      ctx.fillRect(startX + dc * s, startY + r * s, s, s);
    }
  }
}

function createShuffleBag(length) {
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
      if (bag[0] === last) {
        [bag[0], bag[1]] = [bag[1], bag[0]];
      }
    }
    last = bag.shift();
    return last;
  };
}

function defaultIsChatboxEmpty(host) {
  const fields = host.querySelectorAll('textarea, input:not([type="hidden"]), [contenteditable="true"]');
  if (fields.length === 0) return true;
  for (const el of fields) {
    const val = 'value' in el ? el.value : el.textContent;
    if (val && val.trim().length > 0) return false;
  }
  return true;
}

// ============================================================================
// Built-in Winter Theme ("winter")
// ============================================================================

const WINTER_PALETTES = [
  { H: '#f4c7a1', C: '#e05a47', S: '#ffe066', P: '#2c3e50', B: '#ffffff', D: '#1a1a2e' },
  { H: '#eac096', C: '#4ea8de', S: '#ff9f1c', P: '#1d3557', B: '#ffffff', D: '#1a1a2e' },
  { H: '#d9a077', C: '#52b788', S: '#f72585', P: '#2b2d42', B: '#ffffff', D: '#1a1a2e' },
  { H: '#f1c27d', C: '#9b5de5', S: '#00bbf9', P: '#22223b', B: '#ffffff', D: '#1a1a2e' },
];

const WINTER_SPRITES = {
  walkA: [
    '..BBBB..',
    '.BBBBBB.',
    '.HHHHHH.',
    '.HDDDDH.',
    '..SSSS..',
    '.CCCCCC.',
    '.CCCCCC.',
    '..P..P..',
    '.P....P.',
  ],
  walkB: [
    '..BBBB..',
    '.BBBBBB.',
    '.HHHHHH.',
    '.HDDDDH.',
    '..SSSS..',
    '.CCCCCC.',
    '.CCCCCC.',
    '...PP...',
    '..P..P..',
  ],
  idle: [
    '..BBBB..',
    '.BBBBBB.',
    '.HHHHHH.',
    '.HDDDDH.',
    '..SSSS..',
    '.CCCCCC.',
    '.CCCCCC.',
    '..P..P..',
    '..P..P..',
  ],
  goalNet: [
    'BBBBBBBB',
    'B.C..C.B',
    'B..CC..B',
    'B.C..C.B',
    'B..CC..B',
    'B.C..C.B',
    'B......B',
  ],
};

function drawIceCracks(ctx, width, height) {
  ctx.clearRect(0, 0, width, height);
  const branches = [];
  const seeds = [
    { x: width - 4, y: 2, angle: Math.PI * 0.82, len: Math.min(width * 0.36, 190) },
    { x: width - 22, y: 0, angle: Math.PI * 0.66, len: Math.min(width * 0.24, 120) },
    { x: 4, y: height - 4, angle: -Math.PI * 0.14, len: Math.min(width * 0.26, 130) },
    { x: 2, y: 8, angle: Math.PI * 0.18, len: Math.min(width * 0.2, 100) },
  ];

  function grow(x, y, angle, length, depth) {
    if (depth > 3 || length < 10) return;
    const steps = Math.max(3, Math.floor(length / 18));
    let cx = x;
    let cy = y;
    const pts = [{ x: cx, y: cy }];
    let a = angle;

    for (let i = 0; i < steps; i++) {
      a += (Math.random() - 0.5) * 0.45;
      const seg = length / steps;
      cx += Math.cos(a) * seg;
      cy += Math.sin(a) * seg;
      pts.push({ x: cx, y: cy });
      if (Math.random() < 0.45 && depth < 3) {
        grow(cx, cy, a + (Math.random() > 0.5 ? 0.6 : -0.6), length * 0.55, depth + 1);
      }
    }
    branches.push({ pts, width: Math.max(0.5, 1.5 - depth * 0.35) });
  }

  seeds.forEach((s) => grow(s.x, s.y, s.angle, s.len, 0));

  for (const b of branches) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(215, 244, 255, 0.55)';
    ctx.lineWidth = b.width;
    b.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
}

function drawCreepingIce(ctx, width, height, progress, noiseSeed) {
  ctx.clearRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(32, 86, 128, 0.46)');
  grad.addColorStop(0.5, 'rgba(18, 52, 82, 0.40)');
  grad.addColorStop(1, 'rgba(22, 68, 104, 0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const edgeGrad = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.25,
    width / 2, height / 2, Math.max(width, height) * 0.65
  );
  edgeGrad.addColorStop(0, 'rgba(180, 230, 255, 0)');
  edgeGrad.addColorStop(1, 'rgba(165, 225, 255, 0.28)');
  ctx.fillStyle = edgeGrad;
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
  ctx.strokeStyle = 'rgba(205, 242, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(130, 215, 255, 0.9)';
  ctx.shadowBlur = 8;
  ctx.stroke(path);
  ctx.restore();
}

function createWinterScenes() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rand = (min, max) => min + Math.random() * (max - min);

  return [
    // 1. Ice Skaters
    {
      name: 'skaters',
      duration: 18000,
      init(w, h) {
        this.trails = [];
        const count = 3 + Math.floor(Math.random() * 2);
        this.skaters = Array.from({ length: count }, (_, i) => {
          const fromLeft = Math.random() < 0.5;
          return {
            x: fromLeft ? -20 - i * 35 : w + 20 + i * 35,
            y: h * rand(0.42, 0.78),
            vx: (fromLeft ? 1 : -1) * rand(52, 85),
            phase: rand(0, Math.PI * 2),
            amp: h * rand(0.1, 0.2),
            freq: rand(1.6, 2.5),
            pal: WINTER_PALETTES[i % WINTER_PALETTES.length],
          };
        });
      },
      update(dt, t, w, h) {
        for (const s of this.skaters) {
          s.x += s.vx * dt;
          s.y = Math.max(22, Math.min(h - 8, h * 0.6 + Math.sin(t * s.freq + s.phase) * s.amp));
          this.trails.push({ x: s.x, y: s.y - 1, life: 1 });
          if (s.vx > 0 && s.x > w + 35) s.x = -25;
          if (s.vx < 0 && s.x < -35) s.x = w + 25;
        }
        this.trails.forEach((tr) => (tr.life -= dt * 0.28));
        this.trails = this.trails.filter((tr) => tr.life > 0);
      },
      draw(ctx, t) {
        for (const tr of this.trails) {
          ctx.fillStyle = `rgba(215, 246, 255, ${tr.life * 0.55})`;
          ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 3, 1);
        }
        for (const s of this.skaters) {
          const sp = Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
          drawSprite(ctx, sp, s.pal, s.x, s.y, 2, s.vx < 0);
        }
      },
    },

    // 2. Ice Hockey
    {
      name: 'hockey',
      duration: 20000,
      init(w, h) {
        this.trails = [];
        this.leftGoalX = w * 0.22;
        this.rightGoalX = w * 0.78;
        this.midY = h * 0.62;
        this.puck = { x: w * 0.5, y: this.midY, vx: pick([-1, 1]) * 95, vy: rand(-30, 30) };
        this.players = [
          { x: this.leftGoalX + 18, y: this.midY, pal: WINTER_PALETTES[0], team: -1, homeX: this.leftGoalX + 18, goalie: true },
          { x: this.rightGoalX - 18, y: this.midY, pal: WINTER_PALETTES[1], team: 1, homeX: this.rightGoalX - 18, goalie: true },
          { x: w * 0.38, y: h * 0.48, pal: WINTER_PALETTES[0], team: -1, homeX: w * 0.42 },
          { x: w * 0.62, y: h * 0.72, pal: WINTER_PALETTES[1], team: 1, homeX: w * 0.58 },
          { x: w * 0.48, y: h * 0.75, pal: WINTER_PALETTES[0], team: -1, homeX: w * 0.52 },
        ];
      },
      update(dt, t, w, h, progress) {
        this.puck.x += this.puck.vx * dt;
        this.puck.y += this.puck.vy * dt;
        if (this.puck.x < this.leftGoalX + 12 || this.puck.x > this.rightGoalX - 12) {
          this.puck.vx *= -1;
          this.puck.x = Math.max(this.leftGoalX + 12, Math.min(this.rightGoalX - 12, this.puck.x));
        }
        if (this.puck.y < 24 || this.puck.y > h - 10) {
          this.puck.vy *= -1;
        }

        const exit = progress > 0.85;
        for (const p of this.players) {
          if (exit) {
            p.x += (p.team < 0 ? -90 : 90) * dt;
          } else if (p.goalie) {
            p.y += (Math.max(h * 0.42, Math.min(h * 0.78, this.puck.y)) - p.y) * 3 * dt;
          } else {
            const tx = this.puck.x + p.team * 16;
            const ty = this.puck.y + Math.sin(t * 2 + p.homeX) * 14;
            p.x += (tx - p.x) * 1.8 * dt;
            p.y += (ty - p.y) * 1.8 * dt;
            if (Math.hypot(p.x - this.puck.x, p.y - this.puck.y) < 16) {
              this.puck.vx = -p.team * rand(80, 130);
              this.puck.vy = rand(-55, 55);
            }
          }
          this.trails.push({ x: p.x, y: p.y - 1, life: 1 });
        }
        this.trails.forEach((tr) => (tr.life -= dt * 0.35));
        this.trails = this.trails.filter((tr) => tr.life > 0);
      },
      draw(ctx, t, w, h, progress) {
        const netAlpha = progress < 0.08 ? progress / 0.08 : progress > 0.88 ? (1 - progress) / 0.12 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, netAlpha);
        drawSprite(ctx, WINTER_SPRITES.goalNet, { B: '#ffffff', C: '#e63946' }, this.leftGoalX, this.midY + 6, 2, false);
        drawSprite(ctx, WINTER_SPRITES.goalNet, { B: '#ffffff', C: '#e63946' }, this.rightGoalX, this.midY + 6, 2, true);
        ctx.restore();

        for (const tr of this.trails) {
          ctx.fillStyle = `rgba(215, 245, 255, ${tr.life * 0.45})`;
          ctx.fillRect(Math.round(tr.x), Math.round(tr.y), 2, 1);
        }

        const sp = Math.floor(t * 7) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
        for (const p of this.players) {
          drawSprite(ctx, sp, p.pal, p.x, p.y, 2, p.x > this.puck.x);
        }

        ctx.fillStyle = '#111827';
        ctx.fillRect(Math.round(this.puck.x), Math.round(this.puck.y - 2), 3, 2);
      },
    },

    // 3. Ice Fishing & Lantern (randomized left or right)
    {
      name: 'fishing',
      duration: 18000,
      init(w, h) {
        this.fromLeft = Math.random() < 0.5;
        const dir = this.fromLeft ? 1 : -1;
        this.campX = this.fromLeft ? w * rand(0.14, 0.24) : w * rand(0.76, 0.86);
        this.holeX = this.campX + dir * 24;
        this.y = h * rand(0.68, 0.78);
        this.charX = this.fromLeft ? -20 : w + 20;
        this.targetX = this.campX + dir * 6;
        this.pal = pick(WINTER_PALETTES);
      },
      update(dt, t, w, h, progress) {
        const goal = progress > 0.82 ? (this.fromLeft ? -25 : w + 25) : this.targetX;
        const dx = goal - this.charX;
        if (Math.abs(dx) > 2) this.charX += Math.sign(dx) * 48 * dt;
      },
      draw(ctx, t, w, h, progress) {
        const campAlpha = progress < 0.14 ? 0 : progress < 0.22 ? (progress - 0.14) / 0.08 : progress > 0.84 ? Math.max(0, (0.94 - progress) / 0.1) : 1;
        if (campAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = campAlpha;
          const gx = this.campX - (this.fromLeft ? 10 : -10);
          const grad = ctx.createRadialGradient(gx, this.y - 6, 2, gx, this.y - 6, 28);
          grad.addColorStop(0, 'rgba(255, 200, 90, 0.45)');
          grad.addColorStop(1, 'rgba(255, 160, 50, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(gx - 30, this.y - 34, 60, 42);

          ctx.fillStyle = '#d9e6f2';
          ctx.fillRect(Math.round(gx - 8), Math.round(this.y - 8), 14, 8);
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(Math.round(gx + (this.fromLeft ? 6 : -8)), Math.round(this.y - 6), 3, 4);

          ctx.fillStyle = '#0c4a6e';
          ctx.fillRect(Math.round(this.holeX - 5), Math.round(this.y - 3), 10, 4);
          ctx.strokeStyle = '#7dd3fc';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(this.holeX - 6), Math.round(this.y - 4), 12, 6);

          const bob = Math.sin(t * 3) * 1.5;
          ctx.strokeStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(Math.round(this.charX), Math.round(this.y - 10));
          ctx.lineTo(Math.round(this.holeX), Math.round(this.y - 14 + bob));
          ctx.lineTo(Math.round(this.holeX), Math.round(this.y - 1));
          ctx.stroke();
          ctx.restore();
        }

        const moving = Math.abs(this.charX - this.targetX) > 3;
        const sp = moving ? (Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB) : WINTER_SPRITES.idle;
        const faceLeft = progress > 0.82 ? this.fromLeft : !this.fromLeft;
        drawSprite(ctx, sp, this.pal, this.charX, this.y, 2, faceLeft);
      },
    },

    // 4. Kiting (randomized left or right)
    {
      name: 'kiting',
      duration: 16000,
      init(w, h) {
        this.fromLeft = Math.random() < 0.5;
        const base = this.fromLeft ? w * rand(0.18, 0.30) : w * rand(0.70, 0.82);
        this.flyers = [
          { x: this.fromLeft ? -20 : w + 20, tx: base - 14, y: h * 0.72, pal: WINTER_PALETTES[0], kiteColor: '#ff595e', phase: 0 },
          { x: this.fromLeft ? -45 : w + 45, tx: base + 16, y: h * 0.76, pal: WINTER_PALETTES[2], kiteColor: '#4cc9f0', phase: 1.5 },
        ];
      },
      update(dt, t, w, h, progress) {
        const leave = progress > 0.82;
        for (const f of this.flyers) {
          const goal = leave ? (this.fromLeft ? -30 : w + 30) : f.tx;
          const dx = goal - f.x;
          if (Math.abs(dx) > 2) f.x += Math.sign(dx) * 52 * dt;
        }
      },
      draw(ctx, t, w, h, progress) {
        for (const f of this.flyers) {
          const moving = Math.abs(f.x - f.tx) > 3;
          const sp = moving ? (Math.floor(t * 6) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB) : WINTER_SPRITES.idle;
          drawSprite(ctx, sp, f.pal, f.x, f.y, 2, progress > 0.82 ? this.fromLeft : !this.fromLeft);

          if (progress > 0.12 && progress < 0.88) {
            const windDir = this.fromLeft ? -1 : 1;
            const kx = f.x + windDir * 24 + Math.sin(t * 2.4 + f.phase) * 9;
            const ky = 14 + Math.cos(t * 3.1 + f.phase) * 5;

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(Math.round(f.x), Math.round(f.y - 10));
            ctx.lineTo(Math.round(kx), Math.round(ky));
            ctx.stroke();

            ctx.fillStyle = f.kiteColor;
            ctx.beginPath();
            ctx.moveTo(kx, ky - 7);
            ctx.lineTo(kx + 6, ky);
            ctx.lineTo(kx, ky + 8);
            ctx.lineTo(kx - 6, ky);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }
        }
      },
    },

    // 5. Snowball Fight
    {
      name: 'snowball-fight',
      duration: 16000,
      init(w, h) {
        this.groundY = h * 0.78;
        this.leftTeam = [
          { x: -20, tx: w * rand(0.24, 0.32), y: this.groundY, pal: WINTER_PALETTES[0], cd: 0.5 },
          { x: -45, tx: w * rand(0.34, 0.40), y: this.groundY - 8, pal: WINTER_PALETTES[2], cd: 1.2 },
        ];
        this.rightTeam = [
          { x: w + 20, tx: w * rand(0.66, 0.74), y: this.groundY, pal: WINTER_PALETTES[1], cd: 0.8 },
          { x: w + 45, tx: w * rand(0.75, 0.82), y: this.groundY - 6, pal: WINTER_PALETTES[3], cd: 1.5 },
        ];
        this.snowballs = [];
        this.puffs = [];
      },
      update(dt, t, w, h, progress) {
        const retreat = progress > 0.82;
        const stepTeam = (team, dir) => {
          for (const m of team) {
            const goal = retreat ? (dir > 0 ? -30 : w + 30) : m.tx;
            const dx = goal - m.x;
            if (Math.abs(dx) > 2) m.x += Math.sign(dx) * 62 * dt;
            else if (!retreat) {
              m.cd -= dt;
              if (m.cd <= 0) {
                m.cd = rand(0.9, 1.9);
                this.snowballs.push({
                  x: m.x + dir * 8,
                  y: m.y - 10,
                  vx: dir * rand(125, 175),
                  vy: -rand(30, 50),
                });
              }
            }
          }
        };
        stepTeam(this.leftTeam, 1);
        stepTeam(this.rightTeam, -1);

        for (const b of this.snowballs) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy += 95 * dt;
          if (b.y >= this.groundY) {
            b.dead = true;
            for (let i = 0; i < 4; i++) {
              this.puffs.push({ x: b.x, y: b.y, vx: rand(-25, 25), vy: -rand(10, 35), life: 0.45 });
            }
          }
        }
        this.snowballs = this.snowballs.filter((b) => !b.dead && b.x > -10 && b.x < w + 10);
        this.puffs.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        this.puffs = this.puffs.filter((p) => p.life > 0);
      },
      draw(ctx, t) {
        const sp = Math.floor(t * 7) % 2 === 0 ? WINTER_SPRITES.walkA : WINTER_SPRITES.walkB;
        this.leftTeam.forEach((m) => drawSprite(ctx, sp, m.pal, m.x, m.y, 2, false));
        this.rightTeam.forEach((m) => drawSprite(ctx, sp, m.pal, m.x, m.y, 2, true));
        ctx.fillStyle = '#ffffff';
        this.snowballs.forEach((b) => ctx.fillRect(Math.round(b.x), Math.round(b.y), 3, 3));
        this.puffs.forEach((p) => {
          ctx.fillStyle = `rgba(255,255,255,${p.life * 2})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
        });
      },
    },
  ];
}

// ============================================================================
// Theme Registry API
// ============================================================================

export function registerTheme(theme) {
  if (!theme || !theme.id || typeof theme.createScenes !== 'function') {
    throw new Error('registerTheme: theme must have an "id" and "createScenes()"');
  }
  THEMES.set(theme.id, theme);
}

export function getRegisteredThemes() {
  return Array.from(THEMES.keys());
}

registerTheme({
  id: 'winter',
  drawTransition: drawCreepingIce,
  drawBackdrop: drawIceCracks,
  createScenes: createWinterScenes,
});

// ============================================================================
// Core Idle Engine
// ============================================================================

export function attachChatboxIdle(targetElement, userOptions = {}) {
  if (!targetElement) throw new Error('attachChatboxIdle: targetElement is required');
  injectStyles();

  const options = {
    theme: 'winter',
    idleTimeoutMs: 12000,
    freezeDurationMs: 3600,
    snowflakes: 26,
    hoverThaw: true,
    requireEmpty: true,
    isEmpty: null,
    scenes: null,
    onStateChange: null,
    ...userOptions,
  };

  const resolvedTheme =
    typeof options.theme === 'string'
      ? THEMES.get(options.theme) || THEMES.get('winter')
      : options.theme;

  injectThemeStyle(resolvedTheme);
  targetElement.classList.add('cb-afk-host');

  const overlay = document.createElement('div');
  overlay.className = 'cb-afk-overlay';
  overlay.dataset.state = 'active';
  overlay.dataset.theme = resolvedTheme.id || 'custom';

  const transitionCanvas = document.createElement('canvas');
  transitionCanvas.className = 'cb-afk-canvas cb-afk-transition-canvas';

  const backdropCanvas = document.createElement('canvas');
  backdropCanvas.className = 'cb-afk-canvas cb-afk-backdrop-canvas';

  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.className = 'cb-afk-canvas cb-afk-scene-canvas';

  overlay.append(transitionCanvas, backdropCanvas, sceneCanvas);
  targetElement.appendChild(overlay);

  const transitionCtx = transitionCanvas.getContext('2d');
  const backdropCtx = backdropCanvas.getContext('2d');
  const sceneCtx = sceneCanvas.getContext('2d');

  let width = 0;
  let height = 0;
  let state = 'active'; // 'active' | 'freezing' | 'frozen' | 'hover-thawed'
  let isHovered = false;
  let idleTimer = null;
  let rafId = null;
  let lastTime = 0;
  let transitionProgress = 0;
  let transitionSeed = Math.random() * 100;

  const scenes = options.scenes || resolvedTheme.createScenes();
  const nextRandomSceneIndex = createShuffleBag(scenes.length);
  let sceneIndex = nextRandomSceneIndex();
  let sceneElapsed = 0;
  let particles = [];

  function checkIsEmpty() {
    if (!options.requireEmpty) return true;
    return options.isEmpty ? options.isEmpty(targetElement) : defaultIsChatboxEmpty(targetElement);
  }

  function initParticles() {
    particles = Array.from({ length: options.snowflakes }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 10 + Math.random() * 16,
      vx: (Math.random() - 0.5) * 10,
      size: Math.random() > 0.7 ? 2 : 1,
    }));
  }

  function redrawBackdrop() {
    if (!width || !height) return;
    backdropCtx.clearRect(0, 0, width, height);
    resolvedTheme.drawBackdrop?.(backdropCtx, width, height);
  }

  function resize() {
    const rect = targetElement.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    [transitionCanvas, backdropCanvas, sceneCanvas].forEach((c) => {
      c.width = width;
      c.height = height;
    });
    sceneCtx.imageSmoothingEnabled = false;
    redrawBackdrop();
    initParticles();

    if (state === 'frozen' || state === 'hover-thawed') {
      resolvedTheme.drawTransition?.(transitionCtx, width, height, 1, transitionSeed);
      scenes[sceneIndex]?.init?.(width, height);
    }
  }

  function startLoop() {
    if (rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function setState(nextState) {
    if (state === nextState) return;
    state = nextState;
    overlay.dataset.state = state;
    options.onStateChange?.(state);

    if (state === 'freezing') {
      transitionProgress = 0;
      transitionSeed = Math.random() * 100;
      backdropCanvas.style.opacity = '0.25';
      startLoop();
    } else if (state === 'frozen') {
      backdropCanvas.style.opacity = '';
      resolvedTheme.drawTransition?.(transitionCtx, width, height, 1, transitionSeed);
      startLoop();
    } else if (state === 'active') {
      sceneCtx.clearRect(0, 0, width, height);
      transitionCtx.clearRect(0, 0, width, height);
    }
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now / 1000;

    if (state === 'freezing') {
      transitionProgress = Math.min(1, transitionProgress + (dt * 1000) / options.freezeDurationMs);
      resolvedTheme.drawTransition?.(transitionCtx, width, height, transitionProgress, transitionSeed);
      backdropCanvas.style.opacity = String(0.25 + transitionProgress * 0.75);
      overlay.style.setProperty('--cb-blur', `${(transitionProgress * 4.5).toFixed(2)}px`);

      if (transitionProgress >= 1) {
        sceneIndex = nextRandomSceneIndex();
        sceneElapsed = 0;
        scenes[sceneIndex].init(width, height);
        setState(isHovered && options.hoverThaw ? 'hover-thawed' : 'frozen');
      }
    }

    if (state === 'frozen' || state === 'hover-thawed') {
      sceneCtx.clearRect(0, 0, width, height);

      sceneCtx.fillStyle = 'rgba(235, 248, 255, 0.7)';
      for (const fl of particles) {
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        if (fl.y > height) { fl.y = -2; fl.x = Math.random() * width; }
        if (fl.x < 0) fl.x = width;
        if (fl.x > width) fl.x = 0;
        sceneCtx.fillRect(Math.round(fl.x), Math.round(fl.y), fl.size, fl.size);
      }

      const current = scenes[sceneIndex];
      sceneElapsed += dt * 1000;
      const progress = Math.min(1, sceneElapsed / current.duration);
      current.update(dt, t, width, height, progress);
      current.draw(sceneCtx, t, width, height, progress);

      if (sceneElapsed >= current.duration) {
        sceneElapsed = 0;
        sceneIndex = nextRandomSceneIndex();
        scenes[sceneIndex].init(width, height);
      }
    }

    if (state !== 'active') {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (!checkIsEmpty()) return;
    idleTimer = setTimeout(() => {
      if (!checkIsEmpty()) return;
      setState('freezing');
    }, options.idleTimeoutMs);
  }

  const onEnter = () => {
    isHovered = true;
    if (options.hoverThaw && state === 'frozen') setState('hover-thawed');
  };

  const onLeave = () => {
    isHovered = false;
    if (state === 'hover-thawed') setState('frozen');
  };

  const onBreak = () => {
    if (state !== 'active') setState('active');
    resetIdleTimer();
  };

  const onInput = () => {
    if (!checkIsEmpty()) {
      clearTimeout(idleTimer);
      if (state !== 'active') setState('active');
    } else {
      resetIdleTimer();
    }
  };

  const onGlobalActivity = () => {
    if (state === 'active') resetIdleTimer();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(targetElement);
  resize();

  targetElement.addEventListener('mouseenter', onEnter);
  targetElement.addEventListener('mouseleave', onLeave);
  targetElement.addEventListener('pointerdown', onBreak);
  targetElement.addEventListener('focusin', onBreak);
  targetElement.addEventListener('input', onInput);
  targetElement.addEventListener('keydown', onBreak);
  window.addEventListener('keydown', onGlobalActivity, { passive: true });
  window.addEventListener('pointermove', onGlobalActivity, { passive: true });

  resetIdleTimer();

  return {
    freezeNow() {
      if (!checkIsEmpty()) return false;
      clearTimeout(idleTimer);
      setState('freezing');
      return true;
    },
    thawNow() {
      setState('active');
      resetIdleTimer();
    },
    destroy() {
      clearTimeout(idleTimer);
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      targetElement.removeEventListener('mouseenter', onEnter);
      targetElement.removeEventListener('mouseleave', onLeave);
      targetElement.removeEventListener('pointerdown', onBreak);
      targetElement.removeEventListener('focusin', onBreak);
      targetElement.removeEventListener('input', onInput);
      targetElement.removeEventListener('keydown', onBreak);
      window.removeEventListener('keydown', onGlobalActivity);
      window.removeEventListener('pointermove', onGlobalActivity);
      targetElement.classList.remove('cb-afk-host');
      overlay.remove();
    },
  };
}

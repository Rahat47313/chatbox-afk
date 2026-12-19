import { createShuffleBag } from './utils.js';
import winterTheme from './themes/winter.js';

export { drawSprite, createShuffleBag } from './utils.js';

const STYLE_ID = 'chatbox-afk-styles';
const THEMES = new Map();

function injectBaseStyles() {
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
      transition: opacity 0.8s ease, box-shadow 0.4s ease, backdrop-filter 0.4s ease;
    }
    .cb-afk-overlay[data-state="freezing"],
    .cb-afk-overlay[data-state="frozen"],
    .cb-afk-overlay[data-state="hover-thawed"] {
      opacity: 1;
    }
    .cb-afk-overlay[data-state="active"] {
      opacity: 0;
      transition: opacity 0.9s ease, backdrop-filter 0.5s ease;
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
      opacity: 0.5;
    }
  `;
  document.head.appendChild(style);
}

function injectThemeStyle(theme) {
  if (typeof document === 'undefined' || !theme?.overlayStyle) return;
  const id = `${STYLE_ID}-theme-${theme.id}`;
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = theme.overlayStyle;
  document.head.appendChild(style);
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

registerTheme(winterTheme);

// ============================================================================
// Core Idle Engine
// ============================================================================

export function attachChatboxIdle(targetElement, userOptions = {}) {
  if (!targetElement) throw new Error('attachChatboxIdle: targetElement is required');
  injectBaseStyles();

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
  let dpr = 1;
  let state = 'active';
  let isHovered = false;
  let idleTimer = null;
  let rafId = null;
  let lastTime = 0;
  let transitionProgress = 0;
  let transitionSeed = Math.random() * 100;

  const scenes = options.scenes || resolvedTheme.createScenes();
  const nextRandomSceneIndex = createShuffleBag(scenes.length);
  let sceneIndex = nextRandomSceneIndex();

  const themeInstance = resolvedTheme.createInstance?.(overlay, options) || null;

  function checkIsEmpty() {
    if (!options.requireEmpty) return true;
    return options.isEmpty ? options.isEmpty(targetElement) : defaultIsChatboxEmpty(targetElement);
  }

  function redrawBackdrop() {
    if (!width || !height) return;
    backdropCtx.clearRect(0, 0, width + 1, height + 1);
    resolvedTheme.drawBackdrop?.(backdropCtx, width, height);
  }

  function resize() {
    const rect = targetElement.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

    [
      [transitionCanvas, transitionCtx],
      [backdropCanvas, backdropCtx],
      [sceneCanvas, sceneCtx],
    ].forEach(([canvas, ctx]) => {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });

    sceneCtx.imageSmoothingEnabled = false;
    redrawBackdrop();
    themeInstance?.onResize?.(width, height);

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
    themeInstance?.onStateChange?.(state, overlay, transitionProgress);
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
      sceneCtx.clearRect(0, 0, width + 1, height + 1);
      transitionCtx.clearRect(0, 0, width + 1, height + 1);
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
      themeInstance?.onTransitionStep?.(transitionProgress, overlay);

      if (transitionProgress >= 1) {
        sceneIndex = nextRandomSceneIndex();
        scenes[sceneIndex].init(width, height);
        setState(isHovered && options.hoverThaw ? 'hover-thawed' : 'frozen');
      }
    }

    if (state === 'frozen' || state === 'hover-thawed') {
      sceneCtx.clearRect(0, 0, width + 1, height + 1);
      themeInstance?.onFrame?.(sceneCtx, dt, t, width, height);

      const current = scenes[sceneIndex];
      const finished = current.update(dt, t, width, height);
      current.draw(sceneCtx, t, width, height);

      if (finished) {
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
      themeInstance?.onDestroy?.();
      targetElement.classList.remove('cb-afk-host');
      overlay.remove();
    },
  };
}
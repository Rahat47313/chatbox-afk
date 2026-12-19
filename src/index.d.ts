export type ChatboxIdleState = 'active' | 'freezing' | 'frozen' | 'hover-thawed';

export interface ChatboxScene {
  name: string;
  duration: number;
  init(width: number, height: number): void;
  update(dt: number, timeSec: number, width: number, height: number, progress: number): void;
  draw(ctx: CanvasRenderingContext2D, timeSec: number, width: number, height: number, progress: number): void;
}

export interface ChatboxTheme {
  id: string;
  overlayStyle?: string; // Optional extra CSS for this theme
  drawTransition?(ctx: CanvasRenderingContext2D, width: number, height: number, progress: number, seed: number): void;
  drawBackdrop?(ctx: CanvasRenderingContext2D, width: number, height: number): void;
  createScenes(): ChatboxScene[];
}

export interface ChatboxIdleOptions {
  theme?: string | ChatboxTheme;
  idleTimeoutMs?: number;
  freezeDurationMs?: number;
  snowflakes?: number;
  hoverThaw?: boolean;
  requireEmpty?: boolean;
  isEmpty?: (host: HTMLElement) => boolean;
  scenes?: ChatboxScene[];
  onStateChange?: (state: ChatboxIdleState) => void;
}

export interface ChatboxIdleController {
  freezeNow(): boolean;
  thawNow(): void;
  destroy(): void;
}

export function attachChatboxIdle(
  targetElement: HTMLElement,
  options?: ChatboxIdleOptions
): ChatboxIdleController;


import type { RefObject } from 'react';
import type { ChatboxIdleController, ChatboxIdleOptions } from './index.js';

export function useChatboxIdle<T extends HTMLElement = HTMLDivElement>(
  options?: ChatboxIdleOptions
): {
  ref: RefObject<T | null>;
  controller: RefObject<ChatboxIdleController | null>;
};
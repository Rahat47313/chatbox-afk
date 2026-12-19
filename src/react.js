import { useEffect, useRef } from 'react';
import { attachChatboxIdle } from './index.js';

export function useChatboxIdle(options = {}) {
  const ref = useRef(null);
  const controllerRef = useRef(null);
  const onStateChangeRef = useRef(options.onStateChange);
  const isEmptyRef = useRef(options.isEmpty);

  onStateChangeRef.current = options.onStateChange;
  isEmptyRef.current = options.isEmpty;

  useEffect(() => {
    if (!ref.current) return;
    controllerRef.current = attachChatboxIdle(ref.current, {
      ...options,
      onStateChange: (state) => onStateChangeRef.current?.(state),
      isEmpty: isEmptyRef.current ? (el) => isEmptyRef.current(el) : null,
    });
    return () => controllerRef.current?.destroy();
  }, [
    options.theme,
    options.idleTimeoutMs,
    options.freezeDurationMs,
    options.hoverThaw,
    options.requireEmpty,
  ]);

  return { ref, controller: controllerRef };
}
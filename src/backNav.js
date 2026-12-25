import { useCallback, useEffect, useRef, useState } from 'react';

const layerStack = []; // [{ id, onBack, popped }]
let nextLayerId = 1;
let pushedDepth = 0;
let syncQueued = false;
let listenerAttached = false;

function ensureListener() {
  if (listenerAttached || typeof window === 'undefined') return;
  listenerAttached = true;
  window.addEventListener('popstate', (event) => {
    const stateDepth = Number(event.state?.fcNavDepth || 0);
    pushedDepth = Math.max(0, stateDepth);
    while (layerStack.length > stateDepth) {
      const top = layerStack.pop();
      if (top) {
        top.popped = true;
        top.onBack?.();
      }
    }
  });
}

function scheduleSync() {
  if (syncQueued || typeof window === 'undefined') return;
  syncQueued = true;
  queueMicrotask(() => {
    syncQueued = false;
    const target = layerStack.length;
    if (target > pushedDepth) {
      while (pushedDepth < target) {
        pushedDepth += 1;
        window.history.pushState({ fcNavDepth: pushedDepth }, '');
      }
    } else if (target < pushedDepth) {
      const diff = pushedDepth - target;
      pushedDepth = target;
      window.history.go(-diff);
    }
  });
}

/**
 * Registers a hardware/browser Back button handler while `isActive` is true.
 * Works for modals, drawers, and non-root views.
 */
export function useBackHandler(isActive, onBack) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!isActive || typeof window === 'undefined') return undefined;
    ensureListener();
    const entry = {
      id: nextLayerId++,
      popped: false,
      onBack: () => onBackRef.current?.(),
    };
    layerStack.push(entry);
    scheduleSync();

    return () => {
      if (!entry.popped) {
        const idx = layerStack.indexOf(entry);
        if (idx !== -1) {
          layerStack.splice(idx, 1);
          scheduleSync();
        }
      }
    };
  }, [isActive]);
}

/**
 * Registers `depth` back-button steps for a multi-page or tab history stack.
 * Pressing Back invokes `onPopStep` once per step.
 */
export function useBackStack(depth, onPopStep) {
  const onPopRef = useRef(onPopStep);
  onPopRef.current = onPopStep;
  const entriesRef = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    ensureListener();
    const target = Math.max(0, Number(depth) || 0);
    const current = entriesRef.current;

    while (current.length > 0 && current[current.length - 1].popped) {
      current.pop();
    }

    if (current.length < target) {
      while (current.length < target) {
        const entry = {
          id: nextLayerId++,
          popped: false,
          onBack: () => onPopRef.current?.(),
        };
        current.push(entry);
        layerStack.push(entry);
      }
      scheduleSync();
    } else if (current.length > target) {
      while (current.length > target) {
        const removed = current.pop();
        if (removed && !removed.popped) {
          const idx = layerStack.indexOf(removed);
          if (idx !== -1) layerStack.splice(idx, 1);
        }
      }
      scheduleSync();
    }
  }, [depth]);

  useEffect(() => {
    return () => {
      const current = entriesRef.current;
      let changed = false;
      while (current.length > 0) {
        const removed = current.pop();
        if (removed && !removed.popped) {
          const idx = layerStack.indexOf(removed);
          if (idx !== -1) {
            layerStack.splice(idx, 1);
            changed = true;
          }
        }
      }
      if (changed) scheduleSync();
    };
  }, []);
}

/**
 * Manages a tab history stack synced with the phone/browser Back button.
 */
export function useTabHistory(initialTab) {
  const [history, setHistory] = useState([initialTab]);
  const tab = history[history.length - 1];

  const navigateTab = useCallback(
    (nextTab) => {
      setHistory((prev) => {
        if (prev[prev.length - 1] === nextTab) return prev;
        if (nextTab === initialTab) return [initialTab];
        return [...prev, nextTab];
      });
    },
    [initialTab]
  );

  const replaceTab = useCallback((nextTab) => {
    setHistory([nextTab]);
  }, []);

  const goBackTab = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  useBackStack(history.length - 1, goBackTab);

  return [tab, navigateTab, goBackTab, replaceTab];
}

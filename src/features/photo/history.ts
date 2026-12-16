import type { PhotoFit } from "./analyze";

export type Revisions = { past: PhotoFit[]; future: PhotoFit[]; gesture?: string };
export const emptyHistory: Revisions = { past: [], future: [] };

// All revisions share the same two canvases. Drop references immediately when
// either image changes. One drag of a range control produces one undo step.
export function record(history: Revisions, current: PhotoFit, next: PhotoFit, gesture?: string): Revisions {
  if (current.id !== next.id || current.front !== next.front || current.back !== next.back) return emptyHistory;
  if (gesture && history.gesture === gesture) return history;
  return { past: [...history.past.slice(-19), current], future: [], gesture };
}

export function step(history: Revisions, current: PhotoFit, direction: "undo" | "redo") {
  const { past, future } = history;
  const undo = direction === "undo";
  const target = (undo ? past : future).at(-1);
  if (!target) return;
  return {
    fit: target,
    history: undo ? { past: past.slice(0, -1), future: [...future, current] }
      : { past: [...past, current], future: future.slice(0, -1) },
  };
}

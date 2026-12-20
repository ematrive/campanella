// What the user is looking at (for the «Assistente»), and the windows it asks to open: the
// components say what they show, the assistant reads it when a question leaves.
import { useEffect } from "react";

export interface PageContext {
  view: "data" | "drafts" | "final";
  year: number | null;
  draft: number | null;
  teacher: string | null;
}

let current: PageContext = { view: "data", year: null, draft: null, teacher: null };

export const setPage = (p: Partial<PageContext>) => {
  current = { ...current, ...p };
};
export const page = () => current;

/** Windows the assistant can open: «Risolvi gli avvisi», the comparison of drafts. */
export type Request = "remedies" | "compare";
const pending = new Set<Request>();
const EVENT = "campanella:open";

/** Asks for a window; the component that shows it takes the request now or when it mounts. */
export function requestOpen(r: Request) {
  pending.add(r);
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** In the component that can open `r` (with `ready`: when it has what it needs). */
export function useOpenRequest(r: Request, open: () => void, ready = true) {
  useEffect(() => {
    if (!ready) return;
    const take = () => {
      if (pending.delete(r)) open();
    };
    take();
    window.addEventListener(EVENT, take);
    return () => window.removeEventListener(EVENT, take);
  }, [r, open, ready]);
}

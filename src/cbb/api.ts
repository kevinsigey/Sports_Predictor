import type { CbbSnapshot } from "./types";

export const CBB_SNAPSHOT_URL: string = import.meta.env.VITE_CBB_SNAPSHOT_URL ?? "/api/cbb/cbb.json";

let pending: Promise<CbbSnapshot> | null = null;

/** The one CBB request. Cached for the page's life; a failure is not cached, so a retry refetches. */
export function loadCbbSnapshot(): Promise<CbbSnapshot> {
  if (!pending) {
    pending = fetch(CBB_SNAPSHOT_URL).then((res) => {
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return res.json() as Promise<CbbSnapshot>;
    });
    pending.catch(() => { pending = null; });
  }
  return pending;
}

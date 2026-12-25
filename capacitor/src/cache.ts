import type { OC, Rewrite } from "./imagine";
import type { HUD } from "./runtime";
export type Entry = {
  key: string;
  label: string;
  source?: string;
  views?: number;
  created: number;
  studio: boolean;
  actor?: OC;
  patch?: Rewrite & { hud?: HUD };
  ride?: boolean;
};
export async function identity(
  engine: string,
  studio: boolean,
  text: string,
  images: string[],
) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([4, engine, studio, text, images]),
  );
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
function access<T>(action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("aether-runtime-v3", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("bundles");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction("bundles", "readwrite");
      const r = action(tx.objectStore("bundles"));
      tx.oncomplete = () => {
        db.close();
        resolve(r.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
export const getEntry = (key: string): Promise<Entry | undefined> =>
  access((s) => s.get(key));
export const remember = (e: Entry) => access((s) => s.put(e, e.key));
export const history = async (): Promise<Entry[]> =>
  (await access((s) => s.getAll()))
    .filter((e) => e.key)
    .sort((a, b) => b.created - a.created);
export const wallpaper = (v?: string): Promise<any> =>
  access((s) => (v === undefined ? s.get("wallpaper") : s.put(v, "wallpaper")));
export const forget = (key: string) => access((s) => s.delete(key));

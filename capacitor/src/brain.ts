import WorkerBrain from "./brain.worker?worker&inline";
import { useSyncExternalStore } from "react";
export type Prediction = {
  labels: string[];
  intent: string;
  score: number;
  blueprint?: any;
};
type State = {
  label: string;
  fraction: number;
  phase: "idle" | "loading" | "ready";
  persistent?: boolean;
};
let state: State = { label: "Instant synthesis", fraction: 0, phase: "idle" };
let worker: Worker | undefined,
  serial = 0,
  active = false;
const events = new Set<() => void>();
const saved = "blade-brain-v1";
function update(p: Partial<State>) {
  state = { ...state, ...p };
  events.forEach((fn) => fn());
}
export const useBrain = () =>
  useSyncExternalStore(
    (fn) => {
      events.add(fn);
      return () => {
        events.delete(fn);
      };
    },
    () => state,
  );
const pending = new Map<number, (result?: Prediction) => void>();
export function stop(label = "Instant synthesis") {
  if (label.startsWith("Memory released")) {
    try {
      localStorage.removeItem(saved);
    } catch {}
  }
  worker?.terminate();
  worker = undefined;
  active = false;
  pending.forEach((fn) => fn());
  pending.clear();
  update({ phase: "idle", fraction: 0, label });
}
export function download(restore = false, compact = false) {
  if (worker) return;
  update({
    phase: "loading",
    fraction: 0,
    label: restore ? "Opening saved models" : "Preparing storage",
  });
  if (!restore)
    navigator.storage
      ?.persist?.()
      .then((persistent) => update({ persistent }))
      .catch(() => update({ persistent: false }));
  const fail = () => stop("Models unavailable · Instant synthesis active");
  try {
    worker = new WorkerBrain();
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.id) {
        active = false;
        pending.get(data.id)?.(data.result);
        pending.delete(data.id);
        return;
      }
      if (data.failure) {
        console.warn(data.failure);
        fail();
        return;
      }
      if (data.ready) {
        update({ label: data.label, phase: "ready", fraction: 1 });
        try {
          localStorage.setItem(saved, data.compact ? "compact" : "full");
        } catch {}
      } else
        update({
          label: data.label,
          fraction: Math.max(state.fraction, Math.min(1, data.fraction)),
        });
    };
    worker.postMessage({ load: true, restore, compact });
  } catch {
    fail();
  }
}
export function restoreBrain() {
  try {
    const v = localStorage.getItem(saved);
    if (v) download(true, v === "compact");
  } catch {}
}
export function predict(
  text: string,
  images: string[],
  studio: boolean,
  signal: AbortSignal,
): Promise<Prediction | undefined> {
  if (!worker || active || state.phase !== "ready")
    return Promise.resolve(undefined);
  const id = ++serial;
  active = true;
  return new Promise((resolve) => {
    const done = (p?: Prediction) => {
      clearTimeout(timer);
      pending.delete(id);
      resolve(p);
    };
    const timer = setTimeout(() => {
      done();
      stop("Inference timed out · Instant synthesis active");
    }, 90000);
    pending.set(id, done);
    signal.addEventListener(
      "abort",
      () => {
        if (pending.has(id)) done();
      },
      { once: true },
    );
    worker!.postMessage({ id, text, images, studio });
  });
}

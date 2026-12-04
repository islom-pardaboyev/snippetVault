import { useCallback, useSyncExternalStore } from "react";

/* Device preferences from Settings → "Appearance & editor": code font size, line numbers, wrapping,
   whether deleting asks first, and whether the library's quick tip is still showing. They live in
   localStorage, so they're per device, and every component reading one re-renders when it changes. */
export interface Prefs { codeSize: 12 | 13 | 14 | 16; lineNumbers: boolean; wrap: boolean; confirmDelete: boolean; showTip: boolean; }
const KEY = "sv:prefs";
const DEFAULTS: Prefs = { codeSize: 13, lineNumbers: true, wrap: false, confirmDelete: true, showTip: true };

function read(): Prefs {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return DEFAULTS; }
}
let current = read();
const subs = new Set<() => void>();
const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  current = { ...current, [k]: v };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}

export function usePrefs(): [Prefs, typeof setPref] {
  const prefs = useSyncExternalStore(subscribe, () => current, () => DEFAULTS);
  return [prefs, useCallback(setPref, [])];
}

/** The current preferences, for a one-off read outside render (initial state). */
export const getPrefs = () => current;

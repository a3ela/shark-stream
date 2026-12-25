"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGE_EVENT = "sharkstream:preferences-changed";
const memory = new Map<string, string>();
const volatileKeys = new Set<string>();

export function readPreference(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  if (volatileKeys.has(key)) return memory.get(key) ?? fallback;
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return memory.get(key) ?? fallback;
  }
}

export function writePreference(key: string, value: string): void {
  if (typeof window === "undefined") return;
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
    volatileKeys.delete(key);
  } catch {
    // Keep the preference in memory when browser storage is unavailable.
    volatileKeys.add(key);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function usePreference(key: string, fallback: string): string {
  const subscribe = useCallback((notify: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null) volatileKeys.clear();
      else volatileKeys.delete(event.key);
      if (event.key === key || event.key === null) notify();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHANGE_EVENT, notify);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHANGE_EVENT, notify);
    };
  }, [key]);
  const getSnapshot = useCallback(() => readPreference(key, fallback), [key, fallback]);
  const getServerSnapshot = useCallback(() => fallback, [fallback]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

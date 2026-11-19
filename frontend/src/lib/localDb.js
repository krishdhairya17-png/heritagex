/**
 * HeritageX — tiny persistent store used when Supabase is not configured.
 * Data is kept in localStorage so every role/shop opened in the same browser sees the same
 * memos, conversations, notifications and calendar. A change event keeps open screens in sync.
 */
import { useCallback, useEffect, useState } from "react";

const PREFIX = "heritagex:";
const EVENT = "heritagex:store";

export function load(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

export function save(key, value) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.warn("HeritageX local store is full or unavailable", err);
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
}

export function subscribeStore(key, callback) {
  const onLocal = (e) => { if (!key || e.detail === key) callback(); };
  const onStorage = (e) => { if (!key || e.key === PREFIX + key) callback(); };
  window.addEventListener(EVENT, onLocal);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVENT, onLocal); window.removeEventListener("storage", onStorage); };
}

/** useState-like hook backed by the persistent store. The seed is used until the first update is saved. */
export function useStored(key, seed) {
  const [value, setValue] = useState(() => load(key, seed));
  useEffect(() => {
    setValue(load(key, seed));
    return subscribeStore(key, () => setValue(load(key, seed)));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const update = useCallback((next) => {
    const resolved = typeof next === "function" ? next(load(key, seed)) : next;
    save(key, resolved);
    setValue(resolved);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, update];
}

export const newId = (prefix = "id") => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ---------- Attachment blobs (IndexedDB, so photos/PDFs do not fill localStorage) ---------- */
function openDb() {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open("heritagex-files", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function putBlob(id, blob) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.objectStore("files").put(blob, id);
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error);
  });
}
export async function getBlob(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction("files").objectStore("files").get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

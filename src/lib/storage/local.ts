"use client";

import { createStore, get, set } from "idb-keyval";
import type { Design } from "@/lib/qr/design";
import { normalizeDesign } from "@/lib/qr/design";
import type { Values } from "@/lib/qr/registry";
import { randomId } from "@/lib/utils";

/**
 * Everything personal stays in this browser (IndexedDB). Nothing here is
 * ever sent to a server.
 */
const store = typeof indexedDB !== "undefined" ? createStore("qr-studio", "kv") : undefined;

async function read<T>(key: string, fallback: T): Promise<T> {
  if (!store) return fallback;
  try {
    return ((await get<T>(key, store)) ?? fallback) as T;
  } catch {
    return fallback;
  }
}

async function write<T>(key: string, value: T): Promise<void> {
  if (!store) return;
  await set(key, value, store);
  window.dispatchEvent(new CustomEvent("qr-studio:storage", { detail: key }));
}

// ------------------------------------------------------------------ history

export interface HistoryEntry {
  id: string;
  typeId: string;
  values: Values;
  design: Design;
  payload: string;
  label: string;
  /** Small PNG data URL preview. */
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
}

const HISTORY_KEY = "history";
const HISTORY_LIMIT = 100;

export async function listHistory(): Promise<HistoryEntry[]> {
  const items = await read<HistoryEntry[]>(HISTORY_KEY, []);
  return items
    .map((item) => ({ ...item, design: normalizeDesign(item.design) }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function addHistory(entry: Omit<HistoryEntry, "id" | "createdAt" | "updatedAt">): Promise<HistoryEntry> {
  const items = await read<HistoryEntry[]>(HISTORY_KEY, []);
  const now = Date.now();
  const fingerprint = JSON.stringify([entry.payload, entry.design]);
  const existing = items.find((i) => JSON.stringify([i.payload, i.design]) === fingerprint);
  let saved: HistoryEntry;
  if (existing) {
    saved = { ...existing, ...entry, updatedAt: now };
    Object.assign(existing, saved);
  } else {
    saved = { ...entry, id: randomId(), createdAt: now, updatedAt: now };
    items.unshift(saved);
  }
  items.sort((a, b) => b.updatedAt - a.updatedAt);
  await write(HISTORY_KEY, items.slice(0, HISTORY_LIMIT));
  return saved;
}

export async function removeHistory(id: string): Promise<void> {
  const items = await read<HistoryEntry[]>(HISTORY_KEY, []);
  await write(
    HISTORY_KEY,
    items.filter((i) => i.id !== id),
  );
}

export async function clearHistory(): Promise<void> {
  await write(HISTORY_KEY, []);
}

// ------------------------------------------------------------------ presets

export interface Preset {
  id: string;
  name: string;
  design: Design;
  createdAt: number;
}

const PRESETS_KEY = "presets";

export async function listPresets(): Promise<Preset[]> {
  const items = await read<Preset[]>(PRESETS_KEY, []);
  return items.map((p) => ({ ...p, design: normalizeDesign(p.design) })).sort((a, b) => b.createdAt - a.createdAt);
}

export async function savePreset(name: string, design: Design): Promise<Preset> {
  const items = await read<Preset[]>(PRESETS_KEY, []);
  const preset: Preset = {
    id: randomId(),
    name: name.trim().slice(0, 40) || "Untitled",
    design,
    createdAt: Date.now(),
  };
  await write(PRESETS_KEY, [preset, ...items].slice(0, 50));
  return preset;
}

export async function removePreset(id: string): Promise<void> {
  const items = await read<Preset[]>(PRESETS_KEY, []);
  await write(
    PRESETS_KEY,
    items.filter((p) => p.id !== id),
  );
}

// ------------------------------------------------------------------ dynamic codes

export interface DynamicCodeRef {
  slug: string;
  token: string;
  title: string;
  createdAt: number;
}

const DYNAMIC_KEY = "dynamic-codes";

export async function listDynamicRefs(): Promise<DynamicCodeRef[]> {
  return (await read<DynamicCodeRef[]>(DYNAMIC_KEY, [])).sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveDynamicRef(ref: DynamicCodeRef): Promise<void> {
  const items = await read<DynamicCodeRef[]>(DYNAMIC_KEY, []);
  const rest = items.filter((i) => i.slug !== ref.slug);
  await write(DYNAMIC_KEY, [ref, ...rest]);
}

export async function removeDynamicRef(slug: string): Promise<void> {
  const items = await read<DynamicCodeRef[]>(DYNAMIC_KEY, []);
  await write(
    DYNAMIC_KEY,
    items.filter((i) => i.slug !== slug),
  );
}

// ------------------------------------------------------------------ studio draft & handoff

export interface StudioState {
  typeId: string;
  values: Values;
  design: Design;
}

const DRAFT_KEY = "studio-draft";
const HANDOFF_KEY = "qr-studio:handoff";

export async function loadDraft(): Promise<StudioState | null> {
  const draft = await read<StudioState | null>(DRAFT_KEY, null);
  return draft ? { ...draft, design: normalizeDesign(draft.design) } : null;
}

export async function saveDraft(state: StudioState): Promise<void> {
  if (!store) return;
  await set(DRAFT_KEY, state, store);
}

export async function loadDesignDraft(): Promise<Design | null> {
  const draft = await loadDraft();
  return draft?.design ?? null;
}

/** Passes a QR from another page (history, dynamic, bulk) into the studio. */
export function handoffToStudio(state: Partial<StudioState>) {
  sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(state));
}

export function takeHandoff(): Partial<StudioState> | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(HANDOFF_KEY);
    const parsed = JSON.parse(raw) as Partial<StudioState>;
    return { ...parsed, design: parsed.design ? normalizeDesign(parsed.design) : undefined };
  } catch {
    return null;
  }
}

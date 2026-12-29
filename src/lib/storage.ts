import type { ModelKey, Resolution } from "./models";

export type StorageMode = "local" | "session";
export type ProviderMode = "kie" | "custom";

export interface ByokSettings {
  provider: ProviderMode;
  apiKey: string;
  customBaseUrl: string;
  modelId: ModelKey;
  customModelId: string;
  customRatePerSec: number;
  storageMode: StorageMode;
  upscaleTo1080p: boolean;
  keepOriginalAudio: boolean;
}

const STORAGE_KEY = "anglecut_byok_settings_v1";

export const DEFAULT_SETTINGS: ByokSettings = {
  provider: "kie",
  apiKey: "",
  customBaseUrl: "",
  modelId: "muse/video-2-0",
  customModelId: "",
  customRatePerSec: 0.04,
  storageMode: "local",
  upscaleTo1080p: false,
  keepOriginalAudio: true,
};

export function loadByokSettings(): ByokSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const rawSession = window.sessionStorage.getItem(STORAGE_KEY);
    if (rawSession) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(rawSession), storageMode: "session" };
    }
    const rawLocal = window.localStorage.getItem(STORAGE_KEY);
    if (rawLocal) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(rawLocal), storageMode: "local" };
    }
  } catch {
    // Ignore storage access errors in private contexts
  }
  return DEFAULT_SETTINGS;
}

export function saveByokSettings(settings: ByokSettings): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(settings);
    if (settings.storageMode === "session") {
      window.sessionStorage.setItem(STORAGE_KEY, serialized);
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function clearByokKey(current: ByokSettings): ByokSettings {
  const next = { ...current, apiKey: "" };
  saveByokSettings(next);
  return next;
}

export interface TimelineSegment {
  id: string;
  presetId: string;
  startSec: number;
  endSec: number;
  mode: "ai" | "free";
  customNote?: string;
}

export type SegmentJobStatus =
  | "idle"
  | "ready-free"
  | "uploading"
  | "queued"
  | "processing"
  | "completed"
  | "failed";

export interface SegmentJobState {
  segmentId: string;
  status: SegmentJobStatus;
  taskId?: string;
  outputUrl?: string;
  error?: string;
  resolution?: Resolution;
}

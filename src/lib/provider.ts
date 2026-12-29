import { getEffectiveResolution, getModelSpec, type Elevation, type Resolution } from "./models";
import { buildAnglePrompt, getAnglePreset } from "./presets";
import type { ByokSettings, TimelineSegment } from "./storage";

export interface KieTaskPayload {
  model: string;
  input: Record<string, unknown>;
}

/**
 * Builds the exact JSON payload expected by Kie.ai POST /api/v1/jobs/createTask
 * (schema verified per model family so users get zero 422 validation errors).
 */
export function buildKieTaskPayload(params: {
  settings: ByokSettings;
  segment: TimelineSegment;
  elevation: Elevation;
  resolution: Resolution;
  videoUrl: string;
}): KieTaskPayload {
  const spec = getModelSpec(params.settings.modelId);
  const effRes = getEffectiveResolution(spec, params.resolution);
  const duration = Math.max(4, Math.min(spec.maxDurationSec, Math.round(params.segment.endSec - params.segment.startSec)));
  const resolvedModel =
    params.settings.modelId === "custom"
      ? params.settings.customModelId.trim() || "muse/video-2-0"
      : params.settings.modelId;

  const prompt = buildAnglePrompt({
    presetId: params.segment.presetId,
    elevation: params.elevation,
    modelId: resolvedModel,
    customNote: params.segment.customNote,
  });

  if (resolvedModel === "happywan/video" || resolvedModel === "happywan/video-prime") {
    return {
      model: resolvedModel,
      input: {
        prompt,
        reference_task_type: "edit",
        reference_video_urls: [params.videoUrl],
        resolution: effRes.toUpperCase(), // HappyWan requires uppercase 480P/720P/1080P
        aspect_ratio: "adaptive",
        duration: -1,
        audio: !params.settings.keepOriginalAudio,
      },
    };
  }

  if (resolvedModel === "magi-2/reference-to-video") {
    return {
      model: resolvedModel,
      input: {
        prompt,
        reference_video_urls: [params.videoUrl],
        duration,
        resolution: "1080p",
        aspect_ratio: "16:9",
        generate_audio: !params.settings.keepOriginalAudio,
      },
    };
  }

  if (resolvedModel === "bytedance/seedance-2-mini") {
    return {
      model: resolvedModel,
      input: {
        prompt,
        reference_video_urls: [params.videoUrl],
        duration: Math.min(15, duration),
        resolution: effRes === "1080p" ? "720p" : effRes,
      },
    };
  }

  if (resolvedModel === "google/gemini-omni-flash-1-2") {
    return {
      model: resolvedModel,
      input: {
        prompt,
        reference_video_urls: [params.videoUrl],
        duration: Math.min(15, duration),
        resolution: effRes === "480p" ? "360p" : effRes,
      },
    };
  }

  // Default: Meta Muse Video 2.0 (muse/video-2-0) and generic custom Kie.ai models
  return {
    model: resolvedModel,
    input: {
      prompt,
      reference_videos: [params.videoUrl],
      duration,
      ratio: "auto",
      resolution: "720p",
    },
  };
}

/**
 * Clean Phase-2-ready provider interface.
 * Phase 1 uses KieByokProvider (stateless Next.js proxy forwarding the user's own key).
 * Phase 2 can drop in ManagedSaasProvider (server key + Stripe/Razorpay + webhook) without UI rewrites.
 */
export interface VideoProvider {
  testConnection(): Promise<{ ok: boolean; message: string; credits?: number }>;
  uploadMedia(file: File | Blob, fileName: string): Promise<string>;
  createTask(payload: KieTaskPayload): Promise<string>;
  getTaskStatus(taskId: string): Promise<{
    state: "waiting" | "queuing" | "generating" | "success" | "fail";
    resultUrl?: string;
    error?: string;
  }>;
}

export class KieByokProvider implements VideoProvider {
  constructor(private readonly settings: ByokSettings) {}

  private headers(extra?: Record<string, string>): HeadersInit {
    return {
      "x-kie-api-key": this.settings.apiKey.trim(),
      ...extra,
    };
  }

  async testConnection() {
    if (!this.settings.apiKey.trim()) {
      return { ok: false, message: "Paste your API key first." };
    }

    if (this.settings.provider === "custom") {
      return { ok: true, message: "Custom endpoint configured (skipping Kie.ai credit check)." };
    }

    const res = await fetch("/api/kie/credits", {
      method: "GET",
      headers: this.headers(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: data.error || `Request failed (${res.status}).` };
    }
    return {
      ok: true,
      credits: typeof data.credits === "number" ? data.credits : undefined,
      message:
        typeof data.credits === "number"
          ? `Connected — ${data.credits} credits (~$${(data.credits * 0.005).toFixed(2)})`
          : "API key accepted by Kie.ai.",
    };
  }

  async uploadMedia(file: File | Blob, fileName: string): Promise<string> {
    const form = new FormData();
    form.append("file", file, fileName);
    form.append("fileName", fileName);

    const res = await fetch("/api/kie/upload", {
      method: "POST",
      headers: this.headers(),
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.downloadUrl) {
      throw new Error(data.error || `Upload failed (${res.status}).`);
    }
    return data.downloadUrl as string;
  }

  async createTask(payload: KieTaskPayload): Promise<string> {
    if (this.settings.provider === "custom" && this.settings.customBaseUrl.trim()) {
      const target = this.settings.customBaseUrl.trim().replace(/\/$/, "");
      const res = await fetch(target, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.settings.apiKey.trim()}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      const id = data?.data?.taskId ?? data?.taskId ?? data?.id;
      if (!res.ok || !id) {
        throw new Error(data?.msg || data?.error || `Custom endpoint error (${res.status}).`);
      }
      return String(id);
    }

    const res = await fetch("/api/kie/create", {
      method: "POST",
      headers: this.headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.taskId) {
      throw new Error(data.error || `Task creation failed (${res.status}).`);
    }
    return data.taskId as string;
  }

  async getTaskStatus(taskId: string) {
    const res = await fetch(`/api/kie/status?taskId=${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers: this.headers(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { state: "fail" as const, error: data.error || `Polling failed (${res.status})` };
    }
    return data as {
      state: "waiting" | "queuing" | "generating" | "success" | "fail";
      resultUrl?: string;
      error?: string;
    };
  }
}

/** Generates a copy-paste FFmpeg command showing how Phase 1 splices only the edited cuts while keeping original audio */
export function buildFfmpegCommand(segments: TimelineSegment[]): string {
  const sorted = [...segments].sort((a, b) => a.startSec - b.startSec);
  const parts: string[] = [];
  parts.push("# 1. Slice only the angled cuts (keeps 30s generation cost minimal):");
  sorted.forEach((seg, idx) => {
    const dur = (seg.endSec - seg.startSec).toFixed(1);
    const preset = getAnglePreset(seg.presetId);
    if (seg.mode === "free" && preset.ffmpegFilter) {
      parts.push(
        `ffmpeg -ss ${seg.startSec.toFixed(1)} -t ${dur} -i input.mp4 -vf "${preset.ffmpegFilter}" -an cut_${idx + 1}.mp4`
      );
    } else {
      parts.push(
        `ffmpeg -ss ${seg.startSec.toFixed(1)} -t ${dur} -i input.mp4 -c:v libx264 -an cut_${idx + 1}.mp4`
      );
    }
  });
  parts.push("");
  parts.push("# 2. Re-attach original crisp audio track after swapping AI outputs:");
  parts.push(`ffmpeg -i merged_video.mp4 -i input.mp4 -map 0:v -map 1:a -c copy -shortest final_angle_edit.mp4`);
  return parts.join("\n");
}

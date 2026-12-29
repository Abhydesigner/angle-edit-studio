export type Resolution = "480p" | "720p" | "1080p";
export type Elevation = "low" | "eye" | "high";
export type AspectRatio = "16:9" | "9:16";

export type ModelKey =
  | "muse/video-2-0"
  | "happywan/video"
  | "magi-2/reference-to-video"
  | "google/gemini-omni-flash-1-2"
  | "bytedance/seedance-2-mini"
  | "custom";

export interface VideoModelSpec {
  id: ModelKey;
  name: string;
  provider: string;
  badge?: string;
  tagline: string;
  maxDurationSec: number;
  supportedResolutions: Resolution[];
  /** USD per output second by resolution */
  ratePerSec: Record<Resolution, number>;
  /** Whether input reference video seconds are also billed at the same rate */
  billsInputVideo: boolean;
  /** Whether this model supports native edit vs reference-to-video */
  editMode: "video-edit" | "reference" | "custom";
  p50LatencyLabel: string;
  /** Short note shown in cost breakdown */
  billingNote: string;
}

export const KIE_UPSCALE_1080P_PER_SEC = 0.0075;

/** Baseline Seedance 2.5 full-30s rates for honest savings comparison */
export const SEEDANCE_25_BASELINE_PER_SEC: Record<Resolution, number> = {
  "480p": 0.14,
  "720p": 0.315,
  "1080p": 0.79,
};

export const VIDEO_MODELS: VideoModelSpec[] = [
  {
    id: "muse/video-2-0",
    name: "Muse Video 2.0",
    provider: "Meta via Kie.ai",
    badge: "Default · Best Value",
    tagline: "Lowest cost 720p video edit up to 30s with native audio & @Video1 referencing.",
    maxDurationSec: 30,
    supportedResolutions: ["720p"],
    ratePerSec: { "480p": 0.03, "720p": 0.03, "1080p": 0.03 },
    billsInputVideo: false,
    editMode: "video-edit",
    p50LatencyLabel: "~2 min",
    billingNote: "Output billed at $0.03/s (720p). Verify whether ref video input adds fees on a 4s test.",
  },
  {
    id: "happywan/video",
    name: "HappyWan",
    provider: "Alibaba via Kie.ai",
    badge: "Strongest Edit",
    tagline: "Dedicated reference_task_type: edit mode up to 45s. Preserves motion closely.",
    maxDurationSec: 45,
    supportedResolutions: ["480p", "720p", "1080p"],
    ratePerSec: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 },
    billsInputVideo: true,
    editMode: "video-edit",
    p50LatencyLabel: "~5 min",
    billingNote: "Bills both input clip seconds AND output seconds at the same rate.",
  },
  {
    id: "magi-2/reference-to-video",
    name: "MAGI-2",
    provider: "Sand AI via Kie.ai",
    badge: "Native 1080p",
    tagline: "Full 1080p output up to 30s with synced sound at one flat rate.",
    maxDurationSec: 30,
    supportedResolutions: ["1080p"],
    ratePerSec: { "480p": 0.088, "720p": 0.088, "1080p": 0.088 },
    billsInputVideo: false,
    editMode: "reference",
    p50LatencyLabel: "~3 min",
    billingNote: "Flat $0.088/s at 1080p (audio included). Reference mode may drift timing slightly.",
  },
  {
    id: "google/gemini-omni-flash-1-2",
    name: "Gemini Omni 1.2 Flash",
    provider: "Google via Kie.ai",
    badge: "Cheap Short Cuts",
    tagline: "Fast edits up to 15s starting at $0.02/s (360p draft) up to $0.05/s (1080p).",
    maxDurationSec: 15,
    supportedResolutions: ["480p", "720p", "1080p"],
    ratePerSec: { "480p": 0.02, "720p": 0.045, "1080p": 0.05 },
    billsInputVideo: false,
    editMode: "video-edit",
    p50LatencyLabel: "~1 min",
    billingNote: "Billed on input clip length (360p mapped to Draft/480p tier = $0.02/s).",
  },
  {
    id: "bytedance/seedance-2-mini",
    name: "Seedance 2.0 Mini",
    provider: "ByteDance via Kie.ai",
    badge: "Budget Seedance",
    tagline: "Compact Seedance tier up to 15s for ultra-cheap 480p talking-head cuts.",
    maxDurationSec: 15,
    supportedResolutions: ["480p", "720p"],
    ratePerSec: { "480p": 0.012, "720p": 0.032, "1080p": 0.032 },
    billsInputVideo: false,
    editMode: "reference",
    p50LatencyLabel: "~90s",
    billingNote: "From $0.012/s at 480p with video input. Max 15s total reference video.",
  },
  {
    id: "custom",
    name: "Custom Model ID",
    provider: "Open / Any Kie.ai model",
    badge: "BYO Model",
    tagline: "Paste any Kie.ai model slug (e.g. wan/3-0-video, pixverse-v7) in API Settings.",
    maxDurationSec: 30,
    supportedResolutions: ["480p", "720p", "1080p"],
    ratePerSec: { "480p": 0.04, "720p": 0.06, "1080p": 0.1 },
    billsInputVideo: false,
    editMode: "custom",
    p50LatencyLabel: "Varies",
    billingNote: "Using your custom rate estimate. Update $/s inside API Settings.",
  },
];

export function getModelSpec(modelId: ModelKey): VideoModelSpec {
  return VIDEO_MODELS.find((m) => m.id === modelId) ?? VIDEO_MODELS[0];
}

export function getEffectiveResolution(spec: VideoModelSpec, requested: Resolution): Resolution {
  if (spec.supportedResolutions.includes(requested)) return requested;
  return spec.supportedResolutions[spec.supportedResolutions.length - 1];
}

export interface CostBreakdown {
  model: VideoModelSpec;
  effectiveResolution: Resolution;
  aiSeconds: number;
  freeSeconds: number;
  generationCost: number;
  upscaleCost: number;
  totalCost: number;
  estimatedCredits: number;
  fullClipSameModelCost: number;
  seedanceBaselineCost: number;
  savingsVsSeedancePct: number;
  needsUpscale: boolean;
}

export function estimateCost(params: {
  modelId: ModelKey;
  customRatePerSec?: number;
  resolution: Resolution;
  videoDurationSec: number;
  aiSeconds: number;
  freeSeconds: number;
  upscaleTo1080p: boolean;
}): CostBreakdown {
  const model = getModelSpec(params.modelId);
  const effectiveResolution = getEffectiveResolution(model, params.resolution);

  const unitRate =
    params.modelId === "custom" && typeof params.customRatePerSec === "number" && params.customRatePerSec >= 0
      ? params.customRatePerSec
      : model.ratePerSec[effectiveResolution];

  const billingMultiplier = model.billsInputVideo ? 2 : 1;
  const generationCost = params.aiSeconds * unitRate * billingMultiplier;

  const needsUpscale = params.upscaleTo1080p && effectiveResolution !== "1080p";
  const upscaleCost = needsUpscale ? params.aiSeconds * KIE_UPSCALE_1080P_PER_SEC : 0;

  const totalCost = generationCost + upscaleCost;
  const estimatedCredits = Math.ceil(totalCost / 0.005);

  const fullClipSameModelCost = params.videoDurationSec * unitRate * billingMultiplier;
  const seedanceRate = SEEDANCE_25_BASELINE_PER_SEC[params.resolution];
  const seedanceBaselineCost = params.videoDurationSec * seedanceRate;

  const savingsVsSeedancePct =
    seedanceBaselineCost > 0
      ? Math.max(0, Math.round(((seedanceBaselineCost - totalCost) / seedanceBaselineCost) * 100))
      : 0;

  return {
    model,
    effectiveResolution,
    aiSeconds: Number(params.aiSeconds.toFixed(1)),
    freeSeconds: Number(params.freeSeconds.toFixed(1)),
    generationCost,
    upscaleCost,
    totalCost,
    estimatedCredits,
    fullClipSameModelCost,
    seedanceBaselineCost,
    savingsVsSeedancePct,
    needsUpscale,
  };
}

export function formatUsd(amount: number): string {
  if (amount === 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(2)}`;
}

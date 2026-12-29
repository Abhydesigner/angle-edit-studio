import type { Elevation } from "./models";

export interface AnglePreset {
  id: string;
  label: string;
  dotColor: string;
  thumbnail: string;
  shortHint: string;
  promptTemplate: string;
  /** Which elevation filter tabs should display this angle */
  elevations: Elevation[];
  /** Whether this cut can run at $0 via local FFmpeg crop/rotate instead of AI */
  supportsFreeCrop: boolean;
  /** Preview CSS transform when running in Free Digital mode */
  previewTransform?: string;
  ffmpegFilter?: string;
}

export const ELEVATION_LABELS: Record<Elevation, { label: string; promptClause: string }> = {
  low: {
    label: "Low",
    promptClause: "camera positioned low looking gently upward",
  },
  eye: {
    label: "Eye level",
    promptClause: "camera positioned at natural eye level",
  },
  high: {
    label: "High",
    promptClause: "camera positioned high looking gently downward",
  },
};

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const asset = (path: string) => `${BASE_PATH}${path}`;

export const HERO_CAMERA_ICON = asset("/icons/hero-camera-3d.jpg");

export const ANGLE_PRESETS: AnglePreset[] = [
  {
    id: "top-down",
    label: "Top down",
    dotColor: "#7dd3fc",
    thumbnail: asset("/angles/top-down.jpg"),
    shortHint: "Overhead birds-eye desk view",
    promptTemplate:
      "Reframe the talking-head subject from a direct overhead top-down birds-eye camera angle looking straight down at the desk and speaker",
    elevations: ["high"],
    supportsFreeCrop: false,
  },
  {
    id: "three-quarter",
    label: "Three-quarter",
    dotColor: "#a7f3d0",
    thumbnail: asset("/angles/three-quarter.jpg"),
    shortHint: "45° classic podcast B-cam",
    promptTemplate:
      "Shift the camera 45 degrees to a cinematic three-quarter side angle keeping the same speaker, outfit, lighting, microphone, and lip movement",
    elevations: ["eye"],
    supportsFreeCrop: false,
  },
  {
    id: "side-shot",
    label: "Side shot",
    dotColor: "#fcd34d",
    thumbnail: asset("/angles/side-shot.jpg"),
    shortHint: "90° clean profile shot",
    promptTemplate:
      "Shift the camera to a crisp 90-degree side profile shot of the speaker talking into the microphone while keeping lighting and timing identical",
    elevations: ["eye"],
    supportsFreeCrop: false,
  },
  {
    id: "low-angle",
    label: "Low angle",
    dotColor: "#fca5a5",
    thumbnail: asset("/angles/low-angle.jpg"),
    shortHint: "Heroic upward perspective",
    promptTemplate:
      "Move the camera lower near desk level tilting upward for a dramatic low-angle shot of the speaker delivering the exact same performance",
    elevations: ["low"],
    supportsFreeCrop: false,
  },
  {
    id: "high-angle",
    label: "High angle",
    dotColor: "#93c5fd",
    thumbnail: asset("/angles/high-angle.jpg"),
    shortHint: "Elevated downward B-cam",
    promptTemplate:
      "Raise the camera above head height angled downward toward the speaker and desk while preserving identical expression, speech timing, and room light",
    elevations: ["high"],
    supportsFreeCrop: false,
  },
  {
    id: "close-up",
    label: "Close-up",
    dotColor: "#f9a8d4",
    thumbnail: asset("/angles/close-up.jpg"),
    shortHint: "Tight 85mm punch-in framing",
    promptTemplate:
      "Cut to a tight cinematic close-up portrait framing the speaker's face and shoulders with shallow depth of field while keeping lip-sync exact",
    elevations: ["eye"],
    supportsFreeCrop: true,
    previewTransform: "scale(1.38) translateY(4%)",
    ffmpegFilter: "crop=iw/1.38:ih/1.38:(iw-iw/1.38)/2:(ih-ih/1.38)*0.32,scale=iw:ih",
  },
  {
    id: "wide",
    label: "Wide",
    dotColor: "#6ee7b7",
    thumbnail: asset("/angles/wide.jpg"),
    shortHint: "Establishing room shot",
    promptTemplate:
      "Pull the camera back to a wide establishing studio shot showing more of the desk, room walls, and natural lighting while keeping the speaker identical",
    elevations: ["low", "eye", "high"],
    supportsFreeCrop: false,
  },
  {
    id: "behind-shoulder",
    label: "Behind the shoulder",
    dotColor: "#fdba74",
    thumbnail: asset("/angles/behind-shoulder.jpg"),
    shortHint: "Over-the-shoulder cutaway",
    promptTemplate:
      "Reposition the camera behind the speaker's shoulder looking toward the desk, microphone, and studio space while preserving lighting and continuity",
    elevations: ["eye", "high"],
    supportsFreeCrop: false,
  },
  {
    id: "dutch-angle",
    label: "Dutch angle",
    dotColor: "#fde047",
    thumbnail: asset("/angles/dutch-angle.jpg"),
    shortHint: "Tilted horizon energy cut",
    promptTemplate:
      "Apply a dynamic 12-degree Dutch angle horizon tilt to the camera framing for visual emphasis while keeping the speaker and audio synchronized",
    elevations: ["low", "eye"],
    supportsFreeCrop: true,
    previewTransform: "rotate(-7deg) scale(1.22)",
    ffmpegFilter: "rotate=-7*PI/180,crop=iw/1.22:ih/1.22",
  },
  {
    id: "extreme-close-up",
    label: "Extreme close-up",
    dotColor: "#cbd5e1",
    thumbnail: asset("/angles/extreme-close-up.jpg"),
    shortHint: "Macro punch-in on eyes & expression",
    promptTemplate:
      "Cut to an intimate extreme close-up focused tightly on the speaker's eyes and facial expression with rich cinema depth of field",
    elevations: ["eye"],
    supportsFreeCrop: true,
    previewTransform: "scale(1.85) translateY(8%)",
    ffmpegFilter: "crop=iw/1.85:ih/1.85:(iw-iw/1.85)/2:(ih-ih/1.85)*0.24,scale=iw:ih",
  },
];

export function getAnglePreset(id: string): AnglePreset {
  return ANGLE_PRESETS.find((p) => p.id === id) ?? ANGLE_PRESETS[1];
}

export function buildAnglePrompt(params: {
  presetId: string;
  elevation: Elevation;
  modelId: string;
  customNote?: string;
}): string {
  const preset = getAnglePreset(params.presetId);
  const elev = ELEVATION_LABELS[params.elevation];
  const refToken = params.modelId === "happywan/video" ? "Video1" : "@Video1";
  const parts = [
    `Edit ${refToken} as one continuous shot with no extra cuts.`,
    `${preset.promptTemplate}, ${elev.promptClause}.`,
    "Keep the exact same person, clothing, voice, gestures, background style, and natural lighting.",
  ];
  if (params.customNote?.trim()) {
    parts.push(params.customNote.trim());
  }
  return parts.join(" ");
}

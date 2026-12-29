"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  ExternalLink,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RectangleHorizontal,
  RectangleVertical,
  Trash2,
  Upload,
} from "lucide-react";
import {
  estimateCost,
  formatUsd,
  getEffectiveResolution,
  getModelSpec,
  VIDEO_MODELS,
  type AspectRatio,
  type Elevation,
  type ModelKey,
  type Resolution,
} from "@/lib/models";
import {
  ANGLE_PRESETS,
  buildAnglePrompt,
  ELEVATION_LABELS,
  getAnglePreset,
  type AnglePreset,
} from "@/lib/presets";
import { buildFfmpegCommand, buildKieTaskPayload, KieByokProvider } from "@/lib/provider";
import {
  DEFAULT_SETTINGS,
  loadByokSettings,
  saveByokSettings,
  type ByokSettings,
  type SegmentJobState,
  type TimelineSegment,
} from "@/lib/storage";
import { ApiKeyModal } from "./ApiKeyModal";
import { AngleLightbox } from "./AngleLightbox";
import { PayloadModal } from "./PayloadModal";
import { TimelineEditor } from "./TimelineEditor";
import styles from "@/app/studio.module.css";

const EXAMPLE_SEGMENTS: TimelineSegment[] = [
  { id: "example-1", presetId: "close-up", startSec: 1, endSec: 5, mode: "free" },
  { id: "example-2", presetId: "three-quarter", startSec: 10, endSec: 14, mode: "ai" },
  { id: "example-3", presetId: "side-shot", startSec: 21, endSec: 25, mode: "ai" },
];

const PROJECT_NAME_KEY = "reangle_project_name_v1";
const ASPECT_RATIO_KEY = "reangle_aspect_ratio_v1";

export function StudioApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [settings, setSettings] = useState<ByokSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  const [projectName, setProjectName] = useState<string>("Untitled project");
  const [elevationFilter, setElevationFilter] = useState<"all" | Elevation>("all");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [resolution, setResolution] = useState<Resolution>("720p");

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(30);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [dropActive, setDropActive] = useState(false);

  const [segments, setSegments] = useState<TimelineSegment[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [lightboxPreset, setLightboxPreset] = useState<AnglePreset | null>(null);

  const [generating, setGenerating] = useState(false);
  const [jobs, setJobs] = useState<Record<string, SegmentJobState>>({});
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  const elevation: Elevation = elevationFilter === "all" ? "eye" : elevationFilter;

  const filteredPresets = useMemo(() => {
    if (elevationFilter === "all") return ANGLE_PRESETS;
    return ANGLE_PRESETS.filter((p) => p.elevations.includes(elevationFilter));
  }, [elevationFilter]);

  useEffect(() => {
    const loaded = loadByokSettings();
    setSettings(loaded);
    const spec = getModelSpec(loaded.modelId);
    setResolution((prev) => getEffectiveResolution(spec, prev));
    try {
      const savedName = window.localStorage.getItem(PROJECT_NAME_KEY);
      if (savedName !== null) setProjectName(savedName);
      const savedRatio = window.localStorage.getItem(ASPECT_RATIO_KEY);
      if (savedRatio === "16:9" || savedRatio === "9:16") setAspectRatio(savedRatio);
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  const handleProjectNameChange = (value: string) => {
    setProjectName(value);
    try {
      window.localStorage.setItem(PROJECT_NAME_KEY, value);
    } catch {
      // ignore storage errors
    }
  };

  const handleAspectRatioChange = (next: AspectRatio) => {
    setAspectRatio(next);
    try {
      window.localStorage.setItem(ASPECT_RATIO_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleSaveSettings = (next: ByokSettings) => {
    setSettings(next);
    saveByokSettings(next);
    const spec = getModelSpec(next.modelId);
    setResolution((prev) => getEffectiveResolution(spec, prev));
    setGlobalNotice(null);
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file || !file.type.startsWith("video/")) {
      setGlobalNotice("Please choose an MP4, MOV, or WebM video file.");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(url);
    setIsPlaying(false);
    setPlayheadSec(0);
    setJobs({});
    setGlobalNotice(null);
  };

  const handleVideoLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur =
      Number.isFinite(vid.duration) && vid.duration > 0
        ? Math.min(120, Math.round(vid.duration * 10) / 10)
        : 30;
    setVideoDuration(dur);
    setVideoDims({ w: vid.videoWidth, h: vid.videoHeight });
    setSegments((prev) =>
      prev
        .filter((s) => s.startSec < dur)
        .map((s) => ({ ...s, endSec: Math.min(dur, s.endSec) }))
    );
  };

  const handleSeek = (sec: number) => {
    setPlayheadSec(sec);
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const addSegmentAt = (presetId: string, startSec: number) => {
    const preset = getAnglePreset(presetId);
    const safeStart = Math.max(0, Math.min(videoDuration - 2, Math.round(startSec * 2) / 2));
    const safeEnd = Math.min(videoDuration, safeStart + 4);
    const newSeg: TimelineSegment = {
      id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      presetId,
      startSec: safeStart,
      endSec: safeEnd,
      mode: preset.supportsFreeCrop ? "free" : "ai",
    };
    setSegments((prev) => [...prev, newSeg].sort((a, b) => a.startSec - b.startSec));
    setSelectedId(newSeg.id);
    setPlayheadSec(safeStart);
  };

  const updateSegment = (id: string, patch: Partial<TimelineSegment>) => {
    setSegments((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeSegment = (id: string) => {
    setSegments((prev) => prev.filter((s) => s.id !== id));
    setSelectedId((cur) => (cur === id ? null : cur));
  };

  const activeModel = getModelSpec(settings.modelId);
  const selectedSegment = segments.find((s) => s.id === selectedId) ?? null;

  const playheadSegment = useMemo(
    () => segments.find((s) => playheadSec >= s.startSec && playheadSec <= s.endSec) ?? null,
    [segments, playheadSec]
  );

  const liveVideoTransform = useMemo(() => {
    if (!playheadSegment || playheadSegment.mode !== "free") return "none";
    return getAnglePreset(playheadSegment.presetId).previewTransform ?? "none";
  }, [playheadSegment]);

  const { aiSeconds, freeSeconds } = useMemo(() => {
    let ai = 0;
    let free = 0;
    for (const seg of segments) {
      const len = Math.max(0, seg.endSec - seg.startSec);
      if (seg.mode === "free") free += len;
      else ai += len;
    }
    return { aiSeconds: ai, freeSeconds: free };
  }, [segments]);

  const cost = useMemo(
    () =>
      estimateCost({
        modelId: settings.modelId,
        customRatePerSec: settings.customRatePerSec,
        resolution,
        videoDurationSec: videoDuration,
        aiSeconds,
        freeSeconds,
        upscaleTo1080p: settings.upscaleTo1080p,
      }),
    [
      settings.modelId,
      settings.customRatePerSec,
      resolution,
      videoDuration,
      aiSeconds,
      freeSeconds,
      settings.upscaleTo1080p,
    ]
  );

  const samplePayload = useMemo(() => {
    const target = selectedSegment ?? segments.find((s) => s.mode === "ai") ?? segments[0];
    if (!target) {
      return JSON.stringify(
        { info: "Add an angle cut to the timeline to preview the exact Kie.ai payload." },
        null,
        2
      );
    }
    const payload = buildKieTaskPayload({
      settings,
      segment: target,
      elevation,
      resolution: cost.effectiveResolution,
      aspectRatio,
      videoUrl: "https://tempfile.redpandaai.co/kieai/uploaded/segment_cut.mp4",
    });
    return JSON.stringify(payload, null, 2);
  }, [selectedSegment, segments, settings, elevation, cost.effectiveResolution, aspectRatio]);

  const ffmpegCommand = useMemo(() => buildFfmpegCommand(segments), [segments]);

  const hasApiKey = hydrated && settings.apiKey.trim().length > 0;
  const aiSegments = segments.filter((s) => s.mode === "ai");

  const handleGenerate = async () => {
    setGlobalNotice(null);

    if (segments.length === 0) {
      setGlobalNotice("Add at least one angle cut onto the timeline first.");
      return;
    }

    if (aiSegments.length === 0) {
      setGlobalNotice(
        "All cuts are set to Free Crop ($0). Open API & FFmpeg to copy your local slice commands."
      );
      setPayloadOpen(true);
      return;
    }

    if (!hasApiKey) {
      setApiModalOpen(true);
      return;
    }

    if (!videoFile) {
      setGlobalNotice("Upload a talking-head video first to run Kie.ai angle generation.");
      fileInputRef.current?.click();
      return;
    }

    setGenerating(true);
    const provider = new KieByokProvider(settings);

    const initialJobs: Record<string, SegmentJobState> = {};
    for (const seg of segments) {
      initialJobs[seg.id] = {
        segmentId: seg.id,
        status: seg.mode === "free" ? "ready-free" : "uploading",
        resolution: cost.effectiveResolution,
      };
    }
    setJobs(initialJobs);

    try {
      const uploadedUrl = await provider.uploadMedia(videoFile, videoFile.name);

      await Promise.all(
        aiSegments.map(async (seg) => {
          try {
            setJobs((prev) => ({
              ...prev,
              [seg.id]: { ...prev[seg.id], status: "queued" },
            }));
            const payload = buildKieTaskPayload({
              settings,
              segment: seg,
              elevation,
              resolution: cost.effectiveResolution,
              aspectRatio,
              videoUrl: uploadedUrl,
            });
            const taskId = await provider.createTask(payload);
            setJobs((prev) => ({
              ...prev,
              [seg.id]: { ...prev[seg.id], status: "processing", taskId },
            }));

            const maxPolls = 144;
            for (let i = 0; i < maxPolls; i++) {
              await new Promise((r) => setTimeout(r, 5000));
              const status = await provider.getTaskStatus(taskId);
              if (status.state === "success") {
                setJobs((prev) => ({
                  ...prev,
                  [seg.id]: {
                    ...prev[seg.id],
                    status: "completed",
                    outputUrl: status.resultUrl,
                  },
                }));
                return;
              }
              if (status.state === "fail") {
                throw new Error(status.error || "Task failed on provider (0 credits charged).");
              }
            }
            throw new Error("Polling timed out. Check your Kie.ai task history using the Task ID.");
          } catch (err) {
            setJobs((prev) => ({
              ...prev,
              [seg.id]: {
                ...prev[seg.id],
                status: "failed",
                error: err instanceof Error ? err.message : "Unknown error",
              },
            }));
          }
        })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setGlobalNotice(msg);
      setJobs((prev) => {
        const next = { ...prev };
        for (const seg of aiSegments) {
          next[seg.id] = { ...next[seg.id], status: "failed", error: msg };
        }
        return next;
      });
    } finally {
      setGenerating(false);
    }
  };

  const step1Done = Boolean(videoFile);
  const step2Done = segments.length > 0;
  const activeJobsList = Object.values(jobs);
  const upscaleDisabled = cost.effectiveResolution === "1080p";

  return (
    <div className={styles.appShell}>
      {/* Single-row Studio Toolbar */}
      <header className={styles.header}>
        <div className={styles.brandGroup}>
          <Link href="/" className={styles.brandLink} aria-label="Back to AngleCut home">
            <span className={styles.brandMark} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>AngleCut</span>
          </Link>
          <span className={styles.crumbSlash} aria-hidden="true">
            /
          </span>
          <input
            type="text"
            id="project-name-input"
            className={styles.projectNameInput}
            value={projectName}
            onChange={(e) => handleProjectNameChange(e.target.value)}
            onBlur={() => {
              if (!projectName.trim()) handleProjectNameChange("Untitled project");
            }}
            placeholder="Untitled project"
            aria-label="Project name"
            maxLength={60}
          />
        </div>

        <ol className={styles.stepsList} aria-label="Editing steps">
          <li className={`${styles.stepItem} ${step1Done ? styles.stepDone : styles.stepCurrent}`}>
            <span className={styles.stepNum}>1</span>
            <span>Upload clip</span>
          </li>
          <li
            className={`${styles.stepItem} ${
              step2Done ? styles.stepDone : step1Done ? styles.stepCurrent : ""
            }`}
          >
            <span className={styles.stepNum}>2</span>
            <span>Place cuts</span>
          </li>
          <li className={`${styles.stepItem} ${step1Done && step2Done ? styles.stepCurrent : ""}`}>
            <span className={styles.stepNum}>3</span>
            <span>Generate</span>
          </li>
        </ol>

        <nav className={styles.headerMeta} aria-label="Studio actions">
          <button
            type="button"
            className={styles.headerTextBtn}
            onClick={() => setPayloadOpen(true)}
          >
            <Code2 size={14} aria-hidden="true" />
            <span>API &amp; FFmpeg</span>
          </button>
          <button
            type="button"
            id="open-api-key-btn"
            className={`${styles.apiKeyBtn} ${
              hasApiKey ? styles.apiKeyConnected : styles.apiKeyMissing
            }`}
            onClick={() => setApiModalOpen(true)}
          >
            <span className={styles.statusDot} aria-hidden="true" />
            <KeyRound size={14} aria-hidden="true" />
            <span>{hasApiKey ? "API Key Ready" : "Add API Key"}</span>
          </button>
        </nav>
      </header>

      {/* Main Edge-to-Edge Editor Workspace */}
      <main className={styles.workspace}>
        {/* Left Angle Rail (2-column compact grid) */}
        <aside className={styles.sidebar} aria-label="Camera angle presets">
          <div className={styles.sidebarHeader}>
            <div className={styles.sidebarTitleRow}>
              <h1 className={styles.sidebarTitle}>Camera angles</h1>
              <span className={styles.sidebarCaption}>
                {filteredPresets.length} of {ANGLE_PRESETS.length}
              </span>
            </div>

            <div className={styles.elevationControl4} role="group" aria-label="Filter camera angles by height">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "low", label: ELEVATION_LABELS.low.label },
                  { id: "eye", label: "Eye" },
                  { id: "high", label: ELEVATION_LABELS.high.label },
                ] as { id: "all" | Elevation; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`${styles.elevBtn} ${elevationFilter === opt.id ? styles.elevBtnActive : ""}`}
                  aria-pressed={elevationFilter === opt.id}
                  onClick={() => setElevationFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className={styles.aspectControl} role="group" aria-label="Video orientation">
              <button
                type="button"
                className={`${styles.aspectBtn} ${aspectRatio === "16:9" ? styles.elevBtnActive : ""}`}
                aria-pressed={aspectRatio === "16:9"}
                onClick={() => handleAspectRatioChange("16:9")}
              >
                <RectangleHorizontal size={13} aria-hidden="true" />
                <span>16:9</span>
              </button>
              <button
                type="button"
                className={`${styles.aspectBtn} ${aspectRatio === "9:16" ? styles.elevBtnActive : ""}`}
                aria-pressed={aspectRatio === "9:16"}
                onClick={() => handleAspectRatioChange("9:16")}
              >
                <RectangleVertical size={13} aria-hidden="true" />
                <span>9:16</span>
              </button>
            </div>
          </div>

          <div className={styles.presetList}>
            {filteredPresets.map((preset) => (
              <article
                key={preset.id}
                className={styles.presetCard}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-angle-preset", preset.id);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => setLightboxPreset(preset)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  addSegmentAt(preset.id, playheadSec);
                }}
              >
                <div
                  className={`${styles.presetThumbWrap} ${
                    aspectRatio === "9:16" ? styles.presetThumbVertical : ""
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preset.thumbnail}
                    alt={`${preset.label} camera angle`}
                    className={styles.presetImg}
                    draggable={false}
                  />
                  <button
                    type="button"
                    className={styles.quickAddBtn}
                    aria-label={`Add ${preset.label} cut to timeline`}
                    onClick={(e) => {
                      e.stopPropagation();
                      addSegmentAt(preset.id, playheadSec);
                    }}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <div className={styles.presetMeta}>
                  <span className={styles.presetLabel}>{preset.label}</span>
                  <span className={preset.supportsFreeCrop ? styles.presetModeFree : styles.presetModeAi}>
                    {preset.supportsFreeCrop ? "Free crop" : "AI cut"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </aside>

        {/* Right Stage: Video Mat + Docked Timeline + Docked Bottom Bar */}
        <div className={styles.stage}>
          <input
            ref={fileInputRef}
            id="video-file-input"
            type="file"
            accept="video/*"
            className={styles.hiddenInput}
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />

          <div className={styles.stageMat}>
            {!videoUrl ? (
              <div
                id="video-dropzone"
                className={`${styles.dropzone} ${
                  aspectRatio === "9:16" ? styles.dropzoneVertical : ""
                } ${dropActive ? styles.dropzoneActive : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes("Files")) {
                    e.preventDefault();
                    setDropActive(true);
                  }
                }}
                onDragLeave={() => setDropActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDropActive(false);
                  handleFileChosen(e.dataTransfer.files?.[0]);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
              >
                <span className={styles.uploadIcon} aria-hidden="true">
                  <Upload size={18} />
                </span>
                <p className={styles.dropTitle}>Drop a talking-head video here</p>
                <p className={styles.dropHint}>
                  MP4, MOV, or WebM · Static camera, single speaker · Up to 30 seconds
                </p>
                <span className={styles.dropAction}>Choose video</span>
              </div>
            ) : (
              <div
                className={`${styles.playerFrame} ${
                  aspectRatio === "9:16" ? styles.playerFrameVertical : ""
                }`}
              >
                <div className={styles.videoViewport}>
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    className={styles.videoEl}
                    style={{ transform: liveVideoTransform }}
                    onLoadedMetadata={handleVideoLoadedMetadata}
                    onTimeUpdate={() => setPlayheadSec(videoRef.current?.currentTime ?? 0)}
                    onEnded={() => setIsPlaying(false)}
                    playsInline
                  />
                  {playheadSegment && (
                    <div className={styles.liveCutBadge}>
                      <span>{getAnglePreset(playheadSegment.presetId).label}</span>
                      <span className={styles.liveCutMode}>
                        {playheadSegment.mode === "free" ? "Live crop preview (Free)" : "AI angle cut"}
                      </span>
                    </div>
                  )}
                </div>

                <div className={styles.playerBar}>
                  <button
                    type="button"
                    className={styles.playBtn}
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause video" : "Play video"}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <span className={styles.timeReadout}>
                    {playheadSec.toFixed(1)}s / {videoDuration.toFixed(1)}s
                  </span>
                  <span className={styles.fileChip}>
                    {videoFile?.name}
                    {videoDims ? ` · ${videoDims.w}x${videoDims.h}` : ""}
                  </span>
                  <button
                    type="button"
                    className={styles.replaceBtn}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </button>
                </div>
              </div>
            )}

            {globalNotice && (
              <div className={styles.noticeBar} role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{globalNotice}</span>
              </div>
            )}

            {activeJobsList.length > 0 && (
              <section className={styles.jobsPanel} aria-label="Generation progress">
                <div className={styles.jobsHeader}>
                  <h3>Generation queue</h3>
                  <span className={styles.jobsHint}>
                    Median latency: {activeModel.p50LatencyLabel} · Failed tasks cost $0 on Kie.ai
                  </span>
                </div>
                <div className={styles.jobsList}>
                  {activeJobsList.map((job) => {
                    const seg = segments.find((s) => s.id === job.segmentId);
                    const preset = seg ? getAnglePreset(seg.presetId) : null;
                    return (
                      <div key={job.segmentId} className={styles.jobRow}>
                        <div className={styles.jobInfo}>
                          <strong>{preset?.label ?? "Angle cut"}</strong>
                          {seg && (
                            <span className={styles.jobRange}>
                              {seg.startSec.toFixed(1)}s–{seg.endSec.toFixed(1)}s
                            </span>
                          )}
                          {job.taskId && <code className={styles.taskId}>{job.taskId}</code>}
                        </div>

                        <div>
                          {job.status === "ready-free" && (
                            <span className={styles.badgeFree}>Local FFmpeg ($0)</span>
                          )}
                          {(job.status === "uploading" ||
                            job.status === "queued" ||
                            job.status === "processing") && (
                            <span className={styles.badgeRunning}>
                              <Loader2 size={12} className={styles.spin} />
                              {job.status === "uploading"
                                ? "Uploading..."
                                : job.status === "queued"
                                  ? "Submitting..."
                                  : "Rendering..."}
                            </span>
                          )}
                          {job.status === "completed" && job.outputUrl && (
                            <a
                              href={job.outputUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.badgeDone}
                            >
                              <CheckCircle2 size={12} /> Download MP4 <ExternalLink size={11} />
                            </a>
                          )}
                          {job.status === "failed" && (
                            <span className={styles.badgeError}>
                              <AlertCircle size={12} /> {job.error || "Failed"}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* Docked Timeline Panel with Inline Selected-Cut Inspector */}
          <section className={styles.timelineDock} aria-label="Timeline and cut inspector">
            <div className={styles.timelineToolbar}>
              <div className={styles.timelineToolbarLeft}>
                <span className={styles.timelineLabel}>Timeline</span>
                <span className={styles.timeReadout}>
                  {playheadSec.toFixed(1)}s / {videoDuration.toFixed(1)}s
                </span>
                {segments.length === 0 ? (
                  <button
                    type="button"
                    className={styles.inlineBtn}
                    onClick={() => {
                      setSegments(EXAMPLE_SEGMENTS);
                      setSelectedId(null);
                    }}
                  >
                    Load example cuts
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.inlineBtnMuted}
                    onClick={() => {
                      setSegments([]);
                      setSelectedId(null);
                    }}
                  >
                    Clear cuts
                  </button>
                )}
              </div>

              {selectedSegment && (
                <div className={styles.inspectorInline}>
                  <span className={styles.inspectorName}>
                    {getAnglePreset(selectedSegment.presetId).label}
                  </span>
                  <span className={styles.inspectorTime}>
                    {selectedSegment.startSec.toFixed(1)}s–{selectedSegment.endSec.toFixed(1)}s (
                    {(selectedSegment.endSec - selectedSegment.startSec).toFixed(1)}s)
                  </span>
                  {getAnglePreset(selectedSegment.presetId).supportsFreeCrop && (
                    <div className={styles.miniSegmented}>
                      <button
                        type="button"
                        className={`${styles.miniSegBtn} ${
                          selectedSegment.mode === "free" ? styles.miniSegActive : ""
                        }`}
                        onClick={() => updateSegment(selectedSegment.id, { mode: "free" })}
                      >
                        Free crop ($0)
                      </button>
                      <button
                        type="button"
                        className={`${styles.miniSegBtn} ${
                          selectedSegment.mode === "ai" ? styles.miniSegActive : ""
                        }`}
                        onClick={() => updateSegment(selectedSegment.id, { mode: "ai" })}
                      >
                        AI angle
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className={styles.ghostDangerBtn}
                    onClick={() => removeSegment(selectedSegment.id)}
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              )}
            </div>

            <TimelineEditor
              durationSec={videoDuration}
              playheadSec={playheadSec}
              segments={segments}
              selectedId={selectedId}
              onSeek={handleSeek}
              onSelect={setSelectedId}
              onDropPreset={addSegmentAt}
              onUpdateSegment={updateSegment}
              onRemoveSegment={removeSegment}
            />

            {selectedSegment && (
              <div className={styles.inspectorPromptBar} title={
                selectedSegment.mode === "ai"
                  ? buildAnglePrompt({
                      presetId: selectedSegment.presetId,
                      elevation,
                      modelId: settings.modelId,
                      customNote: selectedSegment.customNote,
                    })
                  : undefined
              }>
                {selectedSegment.mode === "ai"
                  ? `Prompt: ${buildAnglePrompt({
                      presetId: selectedSegment.presetId,
                      elevation,
                      modelId: settings.modelId,
                      customNote: selectedSegment.customNote,
                    })}`
                  : "Free crop: rendered locally with FFmpeg digital zoom/tilt on your source clip ($0)."}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Bottom Docked Controls & Cost Bar */}
      <footer className={styles.bottomBar}>
            <div className={styles.controlsLeft}>
              <div className={styles.segmented} role="group" aria-label="Output resolution">
                {(["480p", "720p", "1080p"] as Resolution[]).map((res) => {
                  const supported = activeModel.supportedResolutions.includes(res);
                  const isActive = cost.effectiveResolution === res;
                  return (
                    <button
                      key={res}
                      type="button"
                      disabled={!supported}
                      title={
                        supported
                          ? `${res} output (${formatUsd(activeModel.ratePerSec[res])}/s)`
                          : `${activeModel.name} supports ${activeModel.supportedResolutions.join(", ")} only`
                      }
                      className={`${styles.segBtn} ${isActive ? styles.segBtnActive : ""}`}
                      aria-pressed={isActive}
                      onClick={() => setResolution(res)}
                    >
                      {res}
                    </button>
                  );
                })}
              </div>

              <select
                aria-label="Select AI video model"
                className={styles.bottomModelSelect}
                value={settings.modelId}
                onChange={(e) =>
                  handleSaveSettings({ ...settings, modelId: e.target.value as ModelKey })
                }
              >
                {VIDEO_MODELS.map((m) => {
                  const minRate = Math.min(...m.supportedResolutions.map((r) => m.ratePerSec[r]));
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} · {formatUsd(minRate)}/s{m.billsInputVideo ? " (in+out)" : ""}
                    </option>
                  );
                })}
              </select>

              <label
                className={`${styles.checkOption} ${upscaleDisabled ? styles.checkOptionDisabled : ""}`}
                title={
                  upscaleDisabled
                    ? "Already outputting native 1080p"
                    : "Chain Kie Video Upscaler to 1080p ($0.0075/s)"
                }
              >
                <input
                  type="checkbox"
                  disabled={upscaleDisabled}
                  checked={settings.upscaleTo1080p && !upscaleDisabled}
                  onChange={(e) =>
                    handleSaveSettings({ ...settings, upscaleTo1080p: e.target.checked })
                  }
                />
                <span>Upscale 1080p</span>
              </label>

              <label
                className={styles.checkOption}
                title="Keep original audio track instead of regenerating speech"
              >
                <input
                  type="checkbox"
                  checked={settings.keepOriginalAudio}
                  onChange={(e) =>
                    handleSaveSettings({ ...settings, keepOriginalAudio: e.target.checked })
                  }
                />
                <span>Keep audio</span>
              </label>
            </div>

            <div className={styles.controlsRight}>
              <div className={styles.costSummary}>
                <span className={styles.costAmount}>{formatUsd(cost.totalCost)}</span>
                <span className={styles.costDetail}>
                  {cost.aiSeconds}s AI · {cost.freeSeconds}s free · ~{cost.estimatedCredits} Kie credits
                  {cost.needsUpscale ? ` (+${formatUsd(cost.upscaleCost)} upscale)` : ""}
                </span>
              </div>

              <button
                type="button"
                id="generate-btn"
                className={styles.generateBtn}
                disabled={generating || segments.length === 0}
                onClick={handleGenerate}
              >
                {generating && <Loader2 size={15} className={styles.spin} />}
                <span>
                  {generating ? "Generating..." : hasApiKey ? "Generate" : "Add Key & Generate"}
                </span>
              </button>
            </div>
          </footer>

      <ApiKeyModal
        key={apiModalOpen ? "api-open" : "api-closed"}
        open={apiModalOpen}
        settings={settings}
        onClose={() => setApiModalOpen(false)}
        onSave={handleSaveSettings}
      />
      <AngleLightbox
        preset={lightboxPreset}
        onClose={() => setLightboxPreset(null)}
        onAdd={(preset) => addSegmentAt(preset.id, playheadSec)}
      />
      <PayloadModal
        open={payloadOpen}
        payloadJson={samplePayload}
        ffmpegCommand={ffmpegCommand}
        onClose={() => setPayloadOpen(false)}
      />
    </div>
  );
}

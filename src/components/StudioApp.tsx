"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Aperture,
  CheckCircle2,
  Code2,
  ExternalLink,
  KeyRound,
  Loader2,
  Play,
  Plus,
  Pause,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  AlertCircle,
  Volume2,
} from "lucide-react";
import {
  estimateCost,
  formatUsd,
  getModelSpec,
  VIDEO_MODELS,
  type Elevation,
  type ModelKey,
  type Resolution,
} from "@/lib/models";
import { ANGLE_PRESETS, buildAnglePrompt, ELEVATION_LABELS, getAnglePreset, type AnglePreset } from "@/lib/presets";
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

const DEMO_SEGMENTS: TimelineSegment[] = [
  { id: "demo-1", presetId: "close-up", startSec: 1, endSec: 5, mode: "free" },
  { id: "demo-2", presetId: "three-quarter", startSec: 10, endSec: 14, mode: "ai" },
  { id: "demo-3", presetId: "side-shot", startSec: 21, endSec: 25, mode: "ai" },
];

export function StudioApp() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [settings, setSettings] = useState<ByokSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  const [elevation, setElevation] = useState<Elevation>("eye");
  const [resolution, setResolution] = useState<Resolution>("720p");

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(30);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [dropActive, setDropActive] = useState(false);

  const [segments, setSegments] = useState<TimelineSegment[]>(DEMO_SEGMENTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [lightboxPreset, setLightboxPreset] = useState<AnglePreset | null>(null);

  const [generating, setGenerating] = useState(false);
  const [jobs, setJobs] = useState<Record<string, SegmentJobState>>({});
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  useEffect(() => {
    setSettings(loadByokSettings());
    setHydrated(true);
  }, []);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleSaveSettings = (next: ByokSettings) => {
    setSettings(next);
    saveByokSettings(next);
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
    const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? Math.min(120, Math.round(vid.duration * 10) / 10) : 30;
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

  // Segment active at the current playhead for live free-crop preview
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
    [settings.modelId, settings.customRatePerSec, resolution, videoDuration, aiSeconds, freeSeconds, settings.upscaleTo1080p]
  );

  const samplePayload = useMemo(() => {
    const target = selectedSegment ?? segments.find((s) => s.mode === "ai") ?? segments[0];
    if (!target) {
      return JSON.stringify({ info: "Drag an angle card onto the timeline to preview the exact Kie.ai payload." }, null, 2);
    }
    const payload = buildKieTaskPayload({
      settings,
      segment: target,
      elevation,
      resolution,
      videoUrl: "https://tempfile.redpandaai.co/kieai/uploaded/segment_cut.mp4",
    });
    return JSON.stringify(payload, null, 2);
  }, [selectedSegment, segments, settings, elevation, resolution]);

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
      setGlobalNotice("All cuts are set to Free Digital Crop/Tilt ($0). Open Payload & FFmpeg to export commands.");
      setPayloadOpen(true);
      return;
    }

    if (!hasApiKey) {
      setApiModalOpen(true);
      return;
    }

    if (!videoFile) {
      setGlobalNotice("Upload a talking-head video first to run real Kie.ai angle generation.");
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
      // Upload source video once to Kie.ai temporary 24h storage (auto-deleted after 24h)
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
              resolution,
              videoUrl: uploadedUrl,
            });
            const taskId = await provider.createTask(payload);
            setJobs((prev) => ({
              ...prev,
              [seg.id]: { ...prev[seg.id], status: "processing", taskId },
            }));

            // Poll up to ~12 min (P90 latency on HappyWan is ~11 min)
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
            throw new Error("Polling timed out — check your Kie.ai task history using the Task ID.");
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

  return (
    <div className={styles.appShell}>
      {/* Top Studio Header */}
      <header className={styles.header}>
        <div className={styles.brandGroup}>
          <span className={styles.brandMark} aria-hidden="true">
            <Aperture size={18} />
          </span>
          <span className={styles.brandName}>AngleCut</span>
          <span className={styles.phasePill}>Phase 1 · BYOK</span>
        </div>

        <nav className={styles.headerMeta} aria-label="Workflow status">
          <div className={styles.modelChip}>
            <span className={styles.modelChipLabel}>Model</span>
            <span className={styles.modelChipValue}>
              {settings.modelId === "custom" ? settings.customModelId || "Custom" : activeModel.name}
            </span>
          </div>

          <button
            type="button"
            id="open-api-key-btn"
            className={`${styles.apiKeyBtn} ${hasApiKey ? styles.apiKeyConnected : styles.apiKeyMissing}`}
            onClick={() => setApiModalOpen(true)}
          >
            <span className={styles.statusDot} aria-hidden="true" />
            <KeyRound size={14} />
            <span>{hasApiKey ? "API Key Ready" : "Add API Key"}</span>
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className={styles.main}>
        {/* Title & Compact 3-Step Workflow Bar */}
        <div className={styles.workflowBar}>
          <h1 className={styles.srOnly}>AngleCut — AI Talking-Head Camera Angle Editor</h1>
          <ol className={styles.stepsList}>
            <li className={`${styles.stepItem} ${step1Done ? styles.stepDone : styles.stepCurrent}`}>
              <span className={styles.stepNum}>1</span>
              <span>Drop your video</span>
            </li>
            <li className={`${styles.stepItem} ${step2Done ? styles.stepDone : ""}`}>
              <span className={styles.stepNum}>2</span>
              <span>Drag angles onto the bar</span>
            </li>
            <li className={`${styles.stepItem} ${step1Done && step2Done ? styles.stepCurrent : ""}`}>
              <span className={styles.stepNum}>3</span>
              <span>Generate</span>
            </li>
          </ol>

          <div className={styles.quickActions}>
            <button
              type="button"
              className={styles.textBtn}
              onClick={() => {
                setSegments(DEMO_SEGMENTS);
                setSelectedId("demo-2");
              }}
            >
              <RotateCcw size={13} /> Demo cuts
            </button>
            <button type="button" className={styles.textBtn} onClick={() => setPayloadOpen(true)}>
              <Code2 size={13} /> Inspect API &amp; FFmpeg
            </button>
          </div>
        </div>

        {/* Studio Workspace Grid */}
        <div className={styles.workspace}>
          {/* Left Sidebar: Elevation + 10 Draggable Angle Cards */}
          <aside className={styles.sidebar} aria-label="Camera angle presets">
            <div className={styles.elevationControl} role="group" aria-label="Camera elevation">
              {(["low", "eye", "high"] as Elevation[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`${styles.elevBtn} ${elevation === lvl ? styles.elevBtnActive : ""}`}
                  aria-pressed={elevation === lvl}
                  onClick={() => setElevation(lvl)}
                >
                  {ELEVATION_LABELS[lvl].label}
                </button>
              ))}
            </div>

            <div className={styles.presetList}>
              {ANGLE_PRESETS.map((preset) => (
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
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preset.thumbnail}
                    alt={`${preset.label} camera angle`}
                    className={styles.presetImg}
                    draggable={false}
                  />
                  <div className={styles.presetOverlay}>
                    <div className={styles.presetLabelRow}>
                      <span className={styles.angleDot} style={{ backgroundColor: preset.dotColor }} />
                      <span className={styles.presetLabel}>{preset.label}</span>
                    </div>
                    <div className={styles.presetActions}>
                      {preset.supportsFreeCrop && <span className={styles.freeTag}>FREE</span>}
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
                  </div>
                </article>
              ))}
            </div>
          </aside>

          {/* Right Stage: Video Dropzone / Preview + Timeline + Inspector */}
          <div className={styles.stage}>
            <input
              ref={fileInputRef}
              id="video-file-input"
              type="file"
              accept="video/*"
              className={styles.hiddenInput}
              onChange={(e) => handleFileChosen(e.target.files?.[0])}
            />

            {!videoUrl ? (
              <div
                id="video-dropzone"
                className={`${styles.dropzone} ${dropActive ? styles.dropzoneActive : ""}`}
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
                <span className={styles.uploadIconCircle}>
                  <Upload size={22} />
                </span>
                <p className={styles.dropTitle}>Drop a talking-head video here, or click to choose one</p>
                <p className={styles.dropHint}>Filmed from one spot, camera still · Ideal length: up to 30 seconds</p>
                <div className={styles.dropBadges}>
                  <span>Only edited cuts are billed</span>
                  <span>Original audio preserved</span>
                  <span>BYOK · $0 markup</span>
                </div>
              </div>
            ) : (
              <div className={styles.playerFrame}>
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
                      <span
                        className={styles.angleDot}
                        style={{ backgroundColor: getAnglePreset(playheadSegment.presetId).dotColor }}
                      />
                      <span>{getAnglePreset(playheadSegment.presetId).label}</span>
                      <span className={styles.liveCutMode}>
                        {playheadSegment.mode === "free" ? "Live crop preview · Free" : "AI re-angle cut"}
                      </span>
                    </div>
                  )}
                </div>

                <div className={styles.playerBar}>
                  <button type="button" className={styles.playBtn} onClick={togglePlay} aria-label={isPlaying ? "Pause video" : "Play video"}>
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <span className={styles.timeReadout}>
                    {playheadSec.toFixed(1)}s / {videoDuration.toFixed(1)}s
                  </span>
                  <span className={styles.fileChip}>
                    {videoFile?.name}
                    {videoDims ? ` · ${videoDims.w}×${videoDims.h}` : ""}
                  </span>
                  <button type="button" className={styles.replaceBtn} onClick={() => fileInputRef.current?.click()}>
                    Replace video
                  </button>
                </div>
              </div>
            )}

            {/* Timeline Bar */}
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

            {/* Selected Cut Inspector (appears only when a cut is selected) */}
            {selectedSegment && (
              <div className={styles.inspector}>
                <div className={styles.inspectorHead}>
                  <div className={styles.inspectorTitle}>
                    <span
                      className={styles.angleDot}
                      style={{ backgroundColor: getAnglePreset(selectedSegment.presetId).dotColor }}
                    />
                    <strong>{getAnglePreset(selectedSegment.presetId).label}</strong>
                    <span className={styles.inspectorTime}>
                      {selectedSegment.startSec.toFixed(1)}s – {selectedSegment.endSec.toFixed(1)}s (
                      {(selectedSegment.endSec - selectedSegment.startSec).toFixed(1)}s)
                    </span>
                  </div>

                  <div className={styles.inspectorActions}>
                    {getAnglePreset(selectedSegment.presetId).supportsFreeCrop && (
                      <div className={styles.miniSegmented}>
                        <button
                          type="button"
                          className={`${styles.miniSegBtn} ${selectedSegment.mode === "free" ? styles.miniSegActive : ""}`}
                          onClick={() => updateSegment(selectedSegment.id, { mode: "free" })}
                        >
                          <Scissors size={11} /> Free Crop ($0)
                        </button>
                        <button
                          type="button"
                          className={`${styles.miniSegBtn} ${selectedSegment.mode === "ai" ? styles.miniSegActive : ""}`}
                          onClick={() => updateSegment(selectedSegment.id, { mode: "ai" })}
                        >
                          <Sparkles size={11} /> AI Angle
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className={styles.ghostDangerBtn}
                      onClick={() => removeSegment(selectedSegment.id)}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>

                {selectedSegment.mode === "ai" ? (
                  <p className={styles.inspectorPrompt}>
                    {buildAnglePrompt({
                      presetId: selectedSegment.presetId,
                      elevation,
                      modelId: settings.modelId,
                      customNote: selectedSegment.customNote,
                    })}
                  </p>
                ) : (
                  <p className={styles.inspectorPrompt}>
                    Instant zero-cost digital zoom/tilt rendered via FFmpeg on your source video — saves AI credits for
                    true multi-angle cuts like Side shot or Behind the shoulder.
                  </p>
                )}
              </div>
            )}

            {/* Global Notice */}
            {globalNotice && (
              <div className={styles.noticeBar} role="alert">
                <AlertCircle size={15} />
                <span>{globalNotice}</span>
              </div>
            )}

            {/* Active Job Progress Panel */}
            {activeJobsList.length > 0 && (
              <section className={styles.jobsPanel} aria-label="Generation progress">
                <div className={styles.jobsHeader}>
                  <h3>Generation Queue</h3>
                  <span className={styles.jobsHint}>
                    P50 latency: {activeModel.p50LatencyLabel} · Failed tasks cost $0 on Kie.ai
                  </span>
                </div>
                <div className={styles.jobsList}>
                  {activeJobsList.map((job) => {
                    const seg = segments.find((s) => s.id === job.segmentId);
                    const preset = seg ? getAnglePreset(seg.presetId) : null;
                    return (
                      <div key={job.segmentId} className={styles.jobRow}>
                        <div className={styles.jobInfo}>
                          <span className={styles.angleDot} style={{ backgroundColor: preset?.dotColor ?? "#6ee7b7" }} />
                          <strong>{preset?.label ?? "Angle cut"}</strong>
                          {seg && (
                            <span className={styles.jobRange}>
                              {seg.startSec.toFixed(1)}s–{seg.endSec.toFixed(1)}s
                            </span>
                          )}
                          {job.taskId && <code className={styles.taskId}>{job.taskId}</code>}
                        </div>

                        <div className={styles.jobStatus}>
                          {job.status === "ready-free" && (
                            <span className={styles.badgeFree}>
                              <Scissors size={12} /> Local FFmpeg ($0)
                            </span>
                          )}
                          {(job.status === "uploading" || job.status === "queued" || job.status === "processing") && (
                            <span className={styles.badgeRunning}>
                              <Loader2 size={12} className={styles.spin} />
                              {job.status === "uploading"
                                ? "Uploading clip..."
                                : job.status === "queued"
                                  ? "Submitting task..."
                                  : "Rendering on Kie.ai..."}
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
        </div>

        {/* Bottom Generation & Cost Bar */}
        <footer className={styles.bottomBar}>
          <div className={styles.controlsLeft}>
            <div className={styles.segmented} role="group" aria-label="Output resolution">
              {(["480p", "720p", "1080p"] as Resolution[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  className={`${styles.segBtn} ${resolution === res ? styles.segBtnActive : ""}`}
                  aria-pressed={resolution === res}
                  onClick={() => setResolution(res)}
                >
                  {res}
                </button>
              ))}
            </div>

            <select
              aria-label="Select AI video model"
              className={styles.bottomModelSelect}
              value={settings.modelId}
              onChange={(e) => handleSaveSettings({ ...settings, modelId: e.target.value as ModelKey })}
            >
              {VIDEO_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.billsInputVideo ? "(in+out billed)" : ""}
                </option>
              ))}
            </select>

            <label className={styles.togglePill}>
              <input
                type="checkbox"
                checked={settings.upscaleTo1080p}
                onChange={(e) => handleSaveSettings({ ...settings, upscaleTo1080p: e.target.checked })}
              />
              <span>Upscale 1080p</span>
            </label>

            <label className={styles.togglePill} title="Keep original audio track instead of regenerating speech">
              <input
                type="checkbox"
                checked={settings.keepOriginalAudio}
                onChange={(e) => handleSaveSettings({ ...settings, keepOriginalAudio: e.target.checked })}
              />
              <Volume2 size={13} />
              <span>Keep audio</span>
            </label>
          </div>

          <div className={styles.controlsRight}>
            <div className={styles.costSummary}>
              <div className={styles.costTop}>
                <span className={styles.costAmount}>{formatUsd(cost.totalCost)}</span>
                {cost.savingsVsSeedancePct > 0 && (
                  <span className={styles.savingsTag}>{cost.savingsVsSeedancePct}% cheaper vs Seedance 2.5</span>
                )}
              </div>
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
              {generating ? <Loader2 size={16} className={styles.spin} /> : <Sparkles size={16} />}
              <span>{generating ? "Generating..." : hasApiKey ? "Generate" : "Add Key & Generate"}</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Native <dialog> Modals */}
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

"use client";

import React, { useRef, useState } from "react";
import { Trash2, Sparkles, Scissors } from "lucide-react";
import { getAnglePreset } from "@/lib/presets";
import type { TimelineSegment } from "@/lib/storage";
import styles from "@/app/studio.module.css";

interface TimelineEditorProps {
  durationSec: number;
  playheadSec: number;
  segments: TimelineSegment[];
  selectedId: string | null;
  onSeek: (sec: number) => void;
  onSelect: (id: string | null) => void;
  onDropPreset: (presetId: string, startSec: number) => void;
  onUpdateSegment: (id: string, patch: Partial<TimelineSegment>) => void;
  onRemoveSegment: (id: string) => void;
}

const MIN_SEG_SEC = 2;

export function TimelineEditor({
  durationSec,
  playheadSec,
  segments,
  selectedId,
  onSeek,
  onSelect,
  onDropPreset,
  onUpdateSegment,
  onRemoveSegment,
}: TimelineEditorProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const safeDuration = Math.max(5, durationSec || 30);

  const xToSeconds = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * safeDuration * 2) / 2;
  };

  const handleTrackDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes("application/x-angle-preset")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDragOver(true);
    }
  };

  const handleTrackDrop = (e: React.DragEvent) => {
    setDragOver(false);
    const presetId = e.dataTransfer.getData("application/x-angle-preset");
    if (!presetId) return;
    e.preventDefault();
    const dropSec = xToSeconds(e.clientX);
    onDropPreset(presetId, Math.max(0, Math.min(safeDuration - 4, dropSec)));
  };

  const startPointerDrag = (
    e: React.PointerEvent,
    seg: TimelineSegment,
    kind: "move" | "left" | "right"
  ) => {
    e.stopPropagation();
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const startX = e.clientX;
    const origStart = seg.startSec;
    const origEnd = seg.endSec;
    const segLen = origEnd - origStart;

    onSelect(seg.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    const onMove = (ev: PointerEvent) => {
      const deltaSec = ((ev.clientX - startX) / rect.width) * safeDuration;
      const snap = (v: number) => Math.round(v * 2) / 2;
      if (kind === "move") {
        const nextStart = Math.max(0, Math.min(safeDuration - segLen, snap(origStart + deltaSec)));
        onUpdateSegment(seg.id, { startSec: nextStart, endSec: nextStart + segLen });
      } else if (kind === "left") {
        const nextStart = Math.max(0, Math.min(origEnd - MIN_SEG_SEC, snap(origStart + deltaSec)));
        onUpdateSegment(seg.id, { startSec: nextStart });
      } else {
        const nextEnd = Math.min(safeDuration, Math.max(origStart + MIN_SEG_SEC, snap(origEnd + deltaSec)));
        onUpdateSegment(seg.id, { endSec: nextEnd });
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const tickCount = 6;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => (safeDuration / tickCount) * i);
  const playheadPct = Math.max(0, Math.min(100, (playheadSec / safeDuration) * 100));

  return (
    <section className={styles.timelineWrap} aria-label="Angle cut timeline">
      <div className={styles.timelineHeader}>
        <div className={styles.timelineRuler}>
          {ticks.map((t, idx) => (
            <span key={idx} className={styles.rulerTick}>
              {Math.round(t)}s
            </span>
          ))}
        </div>
      </div>

      <div
        ref={trackRef}
        id="angle-timeline-track"
        className={`${styles.timelineTrack} ${dragOver ? styles.timelineTrackActive : ""}`}
        onClick={(e) => {
          onSeek(xToSeconds(e.clientX));
          onSelect(null);
        }}
        onDragOver={handleTrackDragOver}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleTrackDrop}
      >
        {/* Subtle vertical grid guides */}
        <div className={styles.trackGuides} aria-hidden="true">
          {ticks.slice(1, -1).map((_, i) => (
            <span key={i} className={styles.trackGuideLine} />
          ))}
        </div>

        {/* Empty hint */}
        {segments.length === 0 && (
          <div className={styles.timelineEmpty}>
            <span>Drag any angle card from the left onto this bar (or double-click a card)</span>
          </div>
        )}

        {/* Placed angle cuts */}
        {segments.map((seg) => {
          const preset = getAnglePreset(seg.presetId);
          const leftPct = (seg.startSec / safeDuration) * 100;
          const widthPct = ((seg.endSec - seg.startSec) / safeDuration) * 100;
          const isSelected = seg.id === selectedId;
          const dur = (seg.endSec - seg.startSec).toFixed(1);

          return (
            <div
              key={seg.id}
              className={`${styles.segmentBlock} ${isSelected ? styles.segmentSelected : ""} ${
                seg.mode === "free" ? styles.segmentFree : ""
              }`}
              style={{
                left: `${leftPct}%`,
                width: `${Math.max(4, widthPct)}%`,
                ["--seg-accent" as string]: preset.dotColor,
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(seg.id);
                onSeek(seg.startSec);
              }}
              onPointerDown={(e) => startPointerDrag(e, seg, "move")}
              title={`${preset.label} · ${seg.startSec.toFixed(1)}s–${seg.endSec.toFixed(1)}s (${seg.mode === "free" ? "Free Crop" : "AI"})`}
            >
              <button
                type="button"
                className={styles.handleLeft}
                aria-label={`Resize start of ${preset.label}`}
                onPointerDown={(e) => startPointerDrag(e, seg, "left")}
                onClick={(e) => e.stopPropagation()}
              />
              <div className={styles.segmentContent}>
                <div className={styles.segmentTopRow}>
                  <span className={styles.segmentDot} style={{ backgroundColor: preset.dotColor }} />
                  <span className={styles.segmentName}>{preset.label}</span>
                </div>
                <span className={styles.segmentMeta}>
                  {seg.mode === "free" ? <Scissors size={9} /> : <Sparkles size={9} />}
                  {dur}s · {seg.mode === "free" ? "Free" : "AI"}
                </span>
              </div>
              <button
                type="button"
                className={styles.segmentRemove}
                aria-label={`Remove ${preset.label} cut`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveSegment(seg.id);
                }}
              >
                <Trash2 size={10} />
              </button>
              <button
                type="button"
                className={styles.handleRight}
                aria-label={`Resize end of ${preset.label}`}
                onPointerDown={(e) => startPointerDrag(e, seg, "right")}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          );
        })}

        {/* Playhead */}
        <div className={styles.playhead} style={{ left: `${playheadPct}%` }} aria-hidden="true">
          <span className={styles.playheadCap} />
        </div>
      </div>
    </section>
  );
}

"use client";

import React, { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";
import type { AnglePreset } from "@/lib/presets";
import styles from "@/app/studio.module.css";

interface AngleLightboxProps {
  preset: AnglePreset | null;
  onClose: () => void;
  onAdd: (preset: AnglePreset) => void;
}

export function AngleLightbox({ preset, onClose, onAdd }: AngleLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (preset && !dialog.open) {
      dialog.showModal();
    } else if (!preset && dialog.open) {
      dialog.close();
    }
  }, [preset]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    const handleClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener("click", handleClick);
    return () => dialog.removeEventListener("click", handleClick);
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="angle-lightbox-dialog"
      className={styles.dialogLightbox}
      aria-labelledby="angle-lightbox-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {preset && (
        <figure className={styles.lightboxFigure}>
          <div className={styles.lightboxMedia}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preset.thumbnail} alt={`${preset.label} camera angle preview`} className={styles.lightboxImg} />
            <button
              type="button"
              className={styles.lightboxClose}
              onClick={() => dialogRef.current?.close()}
              aria-label="Close angle preview"
            >
              <X size={18} />
            </button>
          </div>
          <figcaption className={styles.lightboxCaption}>
            <div>
              <div className={styles.lightboxTitleRow}>
                <span className={styles.angleDot} style={{ backgroundColor: preset.dotColor }} />
                <h2 id="angle-lightbox-title" className={styles.dialogTitle}>
                  {preset.label}
                </h2>
                {preset.supportsFreeCrop && <span className={styles.freeBadge}>Free Crop Option</span>}
              </div>
              <p className={styles.dialogSubtitle}>{preset.shortHint}</p>
            </div>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => {
                onAdd(preset);
                dialogRef.current?.close();
              }}
            >
              <Plus size={15} /> Add to timeline
            </button>
          </figcaption>
        </figure>
      )}
    </dialog>
  );
}

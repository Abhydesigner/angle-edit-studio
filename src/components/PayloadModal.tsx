"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, Terminal, X } from "lucide-react";
import styles from "@/app/studio.module.css";

interface PayloadModalProps {
  open: boolean;
  payloadJson: string;
  ffmpegCommand: string;
  onClose: () => void;
}

export function PayloadModal({ open, payloadJson, ffmpegCommand, onClose }: PayloadModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"payload" | "ffmpeg">("payload");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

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

  const currentText = tab === "payload" ? payloadJson : ffmpegCommand;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="payload-dialog"
      className={styles.dialogWide}
      aria-labelledby="payload-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <div className={styles.dialogTitleRow}>
            <span className={styles.dialogIcon}>
              <Code2 size={18} />
            </span>
            <div>
              <h2 id="payload-dialog-title" className={styles.dialogTitle}>
                API Payload &amp; FFmpeg Splicer
              </h2>
              <p className={styles.dialogSubtitle}>Exact request sent to POST /api/v1/jobs/createTask</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => dialogRef.current?.close()}
            aria-label="Close payload modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.dialogBody}>
          <div className={styles.payloadToolbar}>
            <div className={styles.segmented}>
              <button
                type="button"
                className={`${styles.segBtn} ${tab === "payload" ? styles.segBtnActive : ""}`}
                aria-pressed={tab === "payload"}
                onClick={() => setTab("payload")}
              >
                <Code2 size={13} /> Kie.ai JSON
              </button>
              <button
                type="button"
                className={`${styles.segBtn} ${tab === "ffmpeg" ? styles.segBtnActive : ""}`}
                aria-pressed={tab === "ffmpeg"}
                onClick={() => setTab("ffmpeg")}
              >
                <Terminal size={13} /> FFmpeg Trim &amp; Audio
              </button>
            </div>
            <button type="button" className={styles.secondaryBtn} onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <pre className={styles.codeBlock}>
            <code>{currentText}</code>
          </pre>
        </div>
      </div>
    </dialog>
  );
}

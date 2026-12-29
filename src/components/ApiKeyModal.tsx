"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, Trash2, X, ExternalLink, AlertCircle } from "lucide-react";
import { VIDEO_MODELS, type ModelKey } from "@/lib/models";
import { KieByokProvider } from "@/lib/provider";
import { clearByokKey, type ByokSettings, type ProviderMode, type StorageMode } from "@/lib/storage";
import styles from "@/app/studio.module.css";

interface ApiKeyModalProps {
  open: boolean;
  settings: ByokSettings;
  onClose: () => void;
  onSave: (next: ByokSettings) => void;
}

export function ApiKeyModal({ open, settings, onClose, onSave }: ApiKeyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ByokSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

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

  const handleCloseEvent = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = "";
    }
    onClose();
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const provider = new KieByokProvider(draft);
      const res = await provider.testConnection();
      setTestResult({ ok: res.ok, message: res.message });
    } catch {
      setTestResult({ ok: false, message: "Network error testing key." });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  const handleClear = () => {
    const cleared = clearByokKey(draft);
    setDraft(cleared);
    onSave(cleared);
    setTestResult(null);
  };

  return (
    <dialog
      ref={dialogRef}
      id="api-key-dialog"
      className={styles.dialog}
      aria-labelledby="api-key-dialog-title"
      onClose={handleCloseEvent}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <form className={styles.dialogInner} onSubmit={handleSubmit}>
        <div className={styles.dialogHeader}>
          <div className={styles.dialogTitleRow}>
            <span className={styles.dialogIcon}>
              <KeyRound size={18} />
            </span>
            <div>
              <h2 id="api-key-dialog-title" className={styles.dialogTitle}>
                API Key &amp; Model Settings
              </h2>
              <p className={styles.dialogSubtitle}>Phase 1 · Bring Your Own Key (zero markup)</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => dialogRef.current?.close()}
            aria-label="Close settings dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.dialogBody}>
          <div className={styles.fieldGroup}>
            <label htmlFor="provider-select" className={styles.fieldLabel}>
              API Provider
            </label>
            <div className={styles.segmented} id="provider-select">
              {(["kie", "custom"] as ProviderMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`${styles.segBtn} ${draft.provider === mode ? styles.segBtnActive : ""}`}
                  aria-pressed={draft.provider === mode}
                  onClick={() => setDraft((d) => ({ ...d, provider: mode }))}
                >
                  {mode === "kie" ? "Kie.ai (Recommended)" : "Custom Endpoint"}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <div className={styles.fieldLabelRow}>
              <label htmlFor="api-key-input" className={styles.fieldLabel}>
                {draft.provider === "kie" ? "Kie.ai API Key" : "Bearer API Token"}
              </label>
              {draft.provider === "kie" && (
                <a
                  href="https://kie.ai/api-key"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.fieldLink}
                >
                  Get a key <ExternalLink size={12} />
                </a>
              )}
            </div>
            <div className={styles.inputRow}>
              <input
                id="api-key-input"
                autoFocus
                type={showKey ? "text" : "password"}
                className={styles.textInput}
                placeholder={draft.provider === "kie" ? "Paste your Kie.ai Bearer key..." : "Paste your API token..."}
                value={draft.apiKey}
                onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className={styles.inputActionBtn}
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={handleTest}
                disabled={testing || !draft.apiKey.trim()}
              >
                {testing ? <Loader2 size={14} className={styles.spin} /> : null}
                {testing ? "Testing" : "Test"}
              </button>
            </div>
            {testResult && (
              <div className={`${styles.testBanner} ${testResult.ok ? styles.testOk : styles.testErr}`}>
                {testResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          {draft.provider === "custom" && (
            <div className={styles.fieldGroup}>
              <label htmlFor="custom-base-url" className={styles.fieldLabel}>
                Custom Create-Task URL
              </label>
              <input
                id="custom-base-url"
                type="url"
                className={styles.textInput}
                placeholder="https://your-provider.com/v1/jobs/createTask"
                value={draft.customBaseUrl}
                onChange={(e) => setDraft((d) => ({ ...d, customBaseUrl: e.target.value }))}
              />
            </div>
          )}

          <div className={styles.fieldGroup}>
            <label htmlFor="default-model-select" className={styles.fieldLabel}>
              Default Video Model
            </label>
            <select
              id="default-model-select"
              className={styles.selectInput}
              value={draft.modelId}
              onChange={(e) => setDraft((d) => ({ ...d, modelId: e.target.value as ModelKey }))}
            >
              {VIDEO_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.badge ? `${m.badge} · ` : ""}from ${Math.min(...Object.values(m.ratePerSec))}/s
                </option>
              ))}
            </select>
          </div>

          {draft.modelId === "custom" && (
            <div className={styles.fieldGrid2}>
              <div className={styles.fieldGroup}>
                <label htmlFor="custom-model-id" className={styles.fieldLabel}>
                  Custom Model Slug
                </label>
                <input
                  id="custom-model-id"
                  type="text"
                  className={styles.textInput}
                  placeholder="e.g. wan/3-0-video"
                  value={draft.customModelId}
                  onChange={(e) => setDraft((d) => ({ ...d, customModelId: e.target.value }))}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="custom-rate" className={styles.fieldLabel}>
                  Est. Rate ($/sec)
                </label>
                <input
                  id="custom-rate"
                  type="number"
                  min={0}
                  step={0.005}
                  className={styles.textInput}
                  value={draft.customRatePerSec}
                  onChange={(e) => setDraft((d) => ({ ...d, customRatePerSec: Number(e.target.value) || 0 }))}
                />
              </div>
            </div>
          )}

          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Where to keep your key</span>
            <div className={styles.segmented}>
              {(
                [
                  { id: "local", label: "Remember in browser" },
                  { id: "session", label: "This tab only" },
                ] as { id: StorageMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`${styles.segBtn} ${draft.storageMode === opt.id ? styles.segBtnActive : ""}`}
                  aria-pressed={draft.storageMode === opt.id}
                  onClick={() => setDraft((d) => ({ ...d, storageMode: opt.id }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.privacyNote}>
            <ShieldCheck size={15} />
            <p>
              Stored only inside your browser ({draft.storageMode === "local" ? "localStorage" : "sessionStorage"}).
              Requests pass through a stateless relay header to bypass browser CORS and are never logged or saved on a
              server.
            </p>
          </div>
        </div>

        <div className={styles.dialogFooter}>
          {draft.apiKey ? (
            <button type="button" className={styles.ghostDangerBtn} onClick={handleClear}>
              <Trash2 size={14} /> Clear key
            </button>
          ) : (
            <span />
          )}
          <div className={styles.footerActions}>
            <button type="button" className={styles.secondaryBtn} onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <button type="submit" className={styles.primaryBtn}>
              Save settings
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}

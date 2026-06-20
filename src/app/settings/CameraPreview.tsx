/* eslint-disable react/forbid-dom-props, react/forbid-component-props, react-native/no-inline-styles */
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  initSegmenter,
  isSegmenterReady,
  getSegmenterStatus,
} from "@/lib/segmenter";
import { useBackgroundEffect } from "@/lib/useBackgroundEffect";

const STORAGE_BGS_KEY = "orbit.customBgs";

const BG_PRESETS = [
  { id: "none", label: "None", thumb: null },
  { id: "blur", label: "Blur", thumb: null },
  { id: "bg-studio/bg1.jpg", label: "Studio 1", thumb: "/bg-studio/bg1.jpg" },
  { id: "bg-studio/bg2.jpg", label: "Studio 2", thumb: "/bg-studio/bg2.jpg" },
  { id: "bg-studio/bg3.jpg", label: "Studio 3", thumb: "/bg-studio/bg3.jpg" },
  { id: "bg-studio/bg4.jpg", label: "Studio 4", thumb: "/bg-studio/bg4.jpg" },
  { id: "bg-studio/bg5.jpg", label: "Studio 5", thumb: "/bg-studio/bg5.jpg" },
];

export default function CameraPreview({
  mirror,
  onMirrorChange,
  background,
  onBackgroundChange,
  studioEffect,
  onStudioChange,
  onDirty,
}: {
  mirror: boolean;
  onMirrorChange: (v: boolean) => void;
  background: string;
  onBackgroundChange: (v: string) => void;
  studioEffect: boolean;
  onStudioChange: (v: boolean) => void;
  onDirty: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoBoxRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const segmenterInitRef = useRef(false);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [customBgs, setCustomBgs] = useState<{ name: string; data: string }[]>([]);
  const [segmenterStatus, setSegmenterStatus] = useState("idle");

  const hasEffect = background !== "none";

  // Load custom backgrounds from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BGS_KEY);
      if (raw) setCustomBgs(JSON.parse(raw));
    } catch { /* ignore corrupt data */ }
  }, []);

  // Start / stop camera
  const startCamera = useCallback(async () => {
    try {
      setCamError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCamOn(true);
    } catch (err: any) {
      setCamError(err?.message || "Camera access denied");
      setCamOn(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamOn(false);
  }, []);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  // ── Lazy-init the segmenter when user picks a background effect ──
  useEffect(() => {
    if (!hasEffect) return;
    if (segmenterInitRef.current) return;

    segmenterInitRef.current = true;
    setSegmenterStatus("loading");

    initSegmenter().then(() => {
      setSegmenterStatus(isSegmenterReady() ? "ready" : "error");
    });
  }, [hasEffect]);

  // Poll segmenter status
  useEffect(() => {
    if (segmenterStatus !== "loading") return;
    const id = setInterval(() => {
      const s = getSegmenterStatus();
      if (s !== "loading") {
        setSegmenterStatus(s);
        clearInterval(id);
      }
    }, 200);
    return () => clearInterval(id);
  }, [segmenterStatus]);

  // ── MediaPipe compositing via shared hook ──
  useBackgroundEffect(
    videoRef as React.RefObject<HTMLVideoElement | null>,
    canvasRef as React.RefObject<HTMLCanvasElement | null>,
    videoBoxRef as React.RefObject<HTMLDivElement | null>,
    {
      videoBackground: background,
      mirrorVideo: mirror,
      studioEffect,
      customBgs,
    },
    hasEffect && segmenterStatus === "ready"
  );

  // Studio effect CSS filter for canvas (applied unconditionally when no bg effect)
  const canvasFilter = hasEffect && studioEffect
    ? "brightness(1.08) contrast(1.05)"
    : undefined;

  // Video transform (only for "none" mode — mirror only)
  const videoTransform = !hasEffect && mirror
    ? "scaleX(-1)"
    : undefined;

  // Video filter (only for "none" mode — studio effect)
  const videoFilter = !hasEffect && studioEffect
    ? "brightness(1.08) contrast(1.05)"
    : undefined;

  // Delete a custom background
  const deleteCustomBg = (name: string) => {
    const updated = customBgs.filter((b) => b.name !== name);
    setCustomBgs(updated);
    localStorage.setItem(STORAGE_BGS_KEY, JSON.stringify(updated));
    if (background === `custom-${name}`) {
      onBackgroundChange("none");
      onDirty();
    }
  };

  // Upload a custom background image
  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const name = `bg-${Date.now()}`;
      const updated = [...customBgs, { name, data: dataUrl }];
      setCustomBgs(updated);
      localStorage.setItem(STORAGE_BGS_KEY, JSON.stringify(updated));
      onBackgroundChange(`custom-${name}`);
      onDirty();
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="settings-preview-section">
      {/* Preview box */}
      <div className="settings-preview-header">Camera Preview</div>
      <div
        ref={videoBoxRef}
        className={`settings-cam-preview${hasEffect ? " settings-cam-preview--canvas" : ""}`}
      >
        {/* Canvas compositing layer (active when any bg effect is enabled) */}
        {hasEffect && (
          <canvas
            ref={canvasRef}
            className="settings-cam-canvas"
            style={{ filter: canvasFilter }}
          />
        )}

        {camOn ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`settings-cam-video${hasEffect ? " settings-cam-video--hidden" : ""}`}
            style={{
              transform: videoTransform,
              filter: videoFilter,
            }}
          />
        ) : camError ? (
          <div className="settings-cam-error">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 10l5-2v8l-5-2v-4" />
              <rect x="3" y="6" width="13" height="12" rx="2" />
              <path d="M3 3l18 18" />
            </svg>
            <span>{camError}</span>
            <button onClick={startCamera} className="btn btn-outline" style={{ marginTop: 8, padding: '6px 16px', fontSize: 13 }}>
              Retry
            </button>
          </div>
        ) : (
          <div className="settings-cam-error">
            <div className="spinner" />
            <span>Starting camera...</span>
          </div>
        )}
      </div>

      {/* Model loading indicator */}
      {hasEffect && segmenterStatus === "loading" && (
        <div className="settings-model-loading">
          <div className="spinner" />
          <span>Loading AI model…</span>
        </div>
      )}

      {/* Background presets — horizontal list with labels */}
      <div className="settings-bg-section-header">
        <span className="settings-bg-section-title">Change background</span>
        <span className="settings-bg-section-hint">
          {BG_PRESETS.find((p) => p.id === background)?.label ||
            (background.startsWith("custom-") ? "Custom" : "None")}
        </span>
      </div>
      <div className="settings-bg-list">
        <div className="settings-bg-list-inner">
          {BG_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className={`settings-bg-opt${background === preset.id ? " settings-bg-opt--active" : ""}`}
              onClick={() => { onBackgroundChange(preset.id); onDirty(); }}
            >
              {preset.id === "none" ? (
                <div className="settings-bg-thumb settings-bg-thumb--none">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                  </svg>
                </div>
              ) : preset.id === "blur" ? (
                <div className="settings-bg-thumb settings-bg-thumb--blur">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a10 10 0 0 1 0 20" />
                  </svg>
                </div>
              ) : (
                <div className="settings-bg-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preset.thumb!} alt={preset.label} className="settings-bg-thumb-img" />
                </div>
              )}
              <span className="settings-bg-label">{preset.label}</span>
            </button>
          ))}
          {/* Upload button */}
          <button
            className="settings-bg-opt settings-bg-opt--upload"
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="settings-bg-thumb settings-bg-thumb--upload">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <span className="settings-bg-label">Upload</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={handleUpload}
          />
          {/* Custom uploaded items */}
          {customBgs.map((bg) => (
            <button
              key={bg.name}
              className={`settings-bg-opt${background === `custom-${bg.name}` ? " settings-bg-opt--active" : ""}`}
              onClick={() => { onBackgroundChange(`custom-${bg.name}`); onDirty(); }}
            >
              <div className="settings-bg-thumb" style={{ position: "relative" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bg.data} alt="" className="settings-bg-thumb-img" />
                <button
                  className="settings-bg-delete"
                  onClick={(e) => { e.stopPropagation(); deleteCustomBg(bg.name); }}
                  title="Remove background"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
              <span className="settings-bg-label">{bg.name.replace("bg-", "").slice(0, 8)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mirror + Studio toggles */}
      <div className="settings-video-toggles">
        <label className="settings-toggle-label">
          <span className="settings-toggle-text">Mirror video</span>
          <label className="toggle-switch" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={mirror}
              onChange={(e) => { onMirrorChange(e.target.checked); onDirty(); }}
            />
            <span className="slider" />
          </label>
        </label>
        <label className="settings-toggle-label">
          <span className="settings-toggle-text">Studio effect</span>
          <label className="toggle-switch" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={studioEffect}
              onChange={(e) => { onStudioChange(e.target.checked); onDirty(); }}
            />
            <span className="slider" />
          </label>
        </label>
      </div>
    </div>
  );
}

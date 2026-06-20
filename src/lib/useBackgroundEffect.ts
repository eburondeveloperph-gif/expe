/**
 * useBackgroundEffect — Reusable React hook for MediaPipe-based virtual
 * background compositing.
 *
 * Extracted from the preflight page's compositing loop so it can be shared
 * with the in-room LocalTile.  Mirrors the reference logic in
 * `public/bg-replace.html` and the preflight page.
 */

import { useEffect, useRef } from "react";
import {
  initSegmenter,
  isSegmenterReady,
  setOnResults,
  sendFrame,
} from "@/lib/segmenter";

// ── Constants ────────────────────────────────────────────────────────────────

const STORAGE_BGS_KEY = "orbit.customBgs";

// ── Public types ─────────────────────────────────────────────────────────────

export interface BgConfig {
  videoBackground: string;   // "none" | "blur" | "bg-studio/bgN.jpg" | "custom-{name}"
  mirrorVideo: boolean;
  studioEffect: boolean;
  customBgs: Array<{ name: string; data: string }>;
}

export function useBackgroundEffect(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  config: BgConfig,
  enabled: boolean,
) {
  // ── Refs that persist across renders ───────────────────────────────────────
  const animFrameRef = useRef(0);
  const segmenterInitRef = useRef(false);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  // ── Lazy-init the segmenter when background effect is enabled ──────────────
  useEffect(() => {
    if (!enabled) return;
    if (segmenterInitRef.current) return;
    segmenterInitRef.current = true;
    initSegmenter();
  }, [enabled]);

  // ── Load background image into ref when config changes ────────────────────
  useEffect(() => {
    const { videoBackground, customBgs } = config;

    if (videoBackground === "none" || videoBackground === "blur") {
      bgImageRef.current = null;
      return;
    }

    if (videoBackground.startsWith("custom-")) {
      const entry = customBgs.find(
        (b) => `custom-${b.name}` === videoBackground,
      );
      if (entry) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = entry.data;
        img.onload = () => {
          bgImageRef.current = img;
        };
      }
    } else {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = `/${videoBackground}`;
      img.onload = () => {
        bgImageRef.current = img;
      };
    }
  }, [config.videoBackground, config.customBgs]);

  // ── Legacy MediaPipe Rendering (Mimics @public/bg-replace.html) ──────────
  useEffect(() => {
    if (!enabled) return;

    setOnResults((results: any) => {
      const c = canvasRef.current;
      const ctx = c?.getContext("2d");
      const vEl = videoRef.current;
      if (!c || !ctx || !vEl) return;

      const { mirrorVideo, studioEffect, videoBackground } = config;

      // Match dimensions to video
      if (c.width !== vEl.videoWidth || c.height !== vEl.videoHeight) {
        c.width = vEl.videoWidth;
        c.height = vEl.videoHeight;
      }

      ctx.save();
      ctx.clearRect(0, 0, c.width, c.height);

      // 1. Mirroring Logic
      if (mirrorVideo) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }

      // 2. Studio Effect Logic
      if (studioEffect) {
        ctx.filter = "brightness(1.08) contrast(1.05)";
      }

      if (videoBackground === "none") {
        ctx.drawImage(results.image, 0, 0, c.width, c.height);
      } else {
        // Virtual Background Compositing (Context Level)
        ctx.globalCompositeOperation = "copy";
        ctx.drawImage(results.segmentationMask, 0, 0, c.width, c.height);

        ctx.globalCompositeOperation = "source-in";
        ctx.drawImage(results.image, 0, 0, c.width, c.height);

        ctx.globalCompositeOperation = "destination-over";

        const isBgBlur = videoBackground === "blur";
        const bgImg = bgImageRef.current;
        const hasBgImg = bgImg && bgImg.complete && bgImg.naturalWidth > 0;

        if (isBgBlur) {
          const blurFilter = "blur(12px)";
          ctx.filter = studioEffect 
            ? `${blurFilter} brightness(1.08) contrast(1.05)` 
            : blurFilter;
          ctx.drawImage(results.image, 0, 0, c.width, c.height);
        } else if (hasBgImg) {
          ctx.drawImage(bgImg, 0, 0, c.width, c.height);
        } else {
          ctx.fillStyle = "#111";
          ctx.fillRect(0, 0, c.width, c.height);
        }
      }
      ctx.restore();
    });
  }, [enabled, videoRef, canvasRef, config.videoBackground, config.mirrorVideo, config.studioEffect]);

  // Main frame-sending loop
  useEffect(() => {
    if (!enabled) return;

    let active = true;
    async function step() {
      if (!active) return;
      const vEl = videoRef.current;
      if (vEl && vEl.readyState >= 2 && isSegmenterReady()) {
        await sendFrame(vEl);
      }
      animFrameRef.current = requestAnimationFrame(step);
    }
    step();
    return () => {
      active = false;
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [enabled, videoRef]);
}

/**
 * Load custom backgrounds from localStorage.
 */
export function loadCustomBgs(): Array<{ name: string; data: string }> {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_BGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return [];
}

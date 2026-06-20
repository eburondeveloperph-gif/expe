/**
 * MediaPipe Selfie Segmentation — Singleton wrapper matching @public/bg-replace.html
 * 
 * Uses the legacy MediaPipe library for exact compatibility with the provided reference.
 */

// We'll load this via CDN in the component, but we define the type-safe interface here.
declare global {
  interface Window {
    SelfieSegmentation: any;
  }
}

let segmenter: any = null;
let modelStatus: "idle" | "loading" | "ready" | "error" = "idle";
let onResultsCallback: ((results: any) => void) | null = null;

export function getSegmenterStatus() {
  return modelStatus;
}

export function isSegmenterReady() {
  return modelStatus === "ready";
}

/**
 * Initialize the legacy MediaPipe Selfie Segmentation.
 * Loads the library from CDN if not already present.
 */
export async function initSegmenter(): Promise<void> {
  if (segmenter) return;
  if (modelStatus === "loading") return;

  modelStatus = "loading";

  return new Promise((resolve) => {
    const checkAndInit = () => {
      if (!window.SelfieSegmentation) {
        // Load the script if not present
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js";
        script.crossOrigin = "anonymous";
        script.onload = () => {
          setupSegmenter();
          resolve();
        };
        document.head.appendChild(script);
      } else {
        setupSegmenter();
        resolve();
      }
    };

    const setupSegmenter = () => {
      try {
        segmenter = new window.SelfieSegmentation({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
          }
        });

        segmenter.setOptions({
          modelSelection: 1, // 1 is landscape (faster), matching reference
        });

        segmenter.onResults((results: any) => {
          if (onResultsCallback) {
            onResultsCallback(results);
          }
        });

        modelStatus = "ready";
        console.log("[Segmenter] Legacy model loaded successfully");
      } catch (err) {
        console.error("[Segmenter] Failed to init legacy model:", err);
        modelStatus = "error";
      }
    };

    if (typeof window !== "undefined") {
      checkAndInit();
    }
  });
}

/**
 * Register a callback for segmentation results.
 */
export function setOnResults(callback: (results: any) => void) {
  onResultsCallback = callback;
}

/**
 * Send a frame to the segmenter.
 */
export async function sendFrame(videoEl: HTMLVideoElement) {
  if (!segmenter || modelStatus !== "ready") return;
  try {
    await segmenter.send({ image: videoEl });
  } catch (err) {
    console.warn("[Segmenter] Send frame error:", err);
  }
}

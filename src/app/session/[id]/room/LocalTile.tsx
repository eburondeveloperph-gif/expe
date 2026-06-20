"use client";

import { useEffect, useRef, useState } from "react";
import { useIsSpeaking, useLocalParticipant } from "@livekit/components-react";
import { Track } from "livekit-client";
import { MicOffIcon } from "./icons";
import { useBackgroundEffect, type BgConfig } from "@/lib/useBackgroundEffect";

export default function LocalTile({
  myLang,
  bgConfig,
}: {
  myLang: string;
  bgConfig?: BgConfig;
}) {
  // ── Refs for video / canvas compositing ──────────────────────────────────
  const rawVideoRef = useRef<HTMLVideoElement | null>(null);   // hidden — feeds compositor
  const canvasRef = useRef<HTMLCanvasElement | null>(null);    // visible — composited output
  const tileRef = useRef<HTMLDivElement | null>(null);        // container for sizing

  // Current behavior: visible video element (used when bg === "none")
  const displayVideoRef = useRef<HTMLVideoElement | null>(null);

  const { localParticipant } = useLocalParticipant();
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);

  const isSpeaking = useIsSpeaking(localParticipant);

  const hasBgEffect = bgConfig && bgConfig.videoBackground !== "none";

  // ── Attach LiveKit camera track to the appropriate video element ─────────
  useEffect(() => {
    const attachTarget = hasBgEffect ? rawVideoRef.current : displayVideoRef.current;
    if (!attachTarget) return;

    const sync = () => {
      let cam = false;
      let mic = false;
      for (const pub of localParticipant.videoTrackPublications.values()) {
        if (pub.source === Track.Source.Camera && pub.track && !pub.isMuted) {
          pub.track.attach(attachTarget);
          cam = true;
        }
      }
      for (const pub of localParticipant.audioTrackPublications.values()) {
        if (pub.source === Track.Source.Microphone && !pub.isMuted) {
          mic = true;
        }
      }
      if (!cam) attachTarget.srcObject = null;
      setCameraOn(cam);
      setMicOn(mic);
    };

    sync();
    localParticipant.on("localTrackPublished", sync);
    localParticipant.on("localTrackUnpublished", sync);
    localParticipant.on("trackMuted", sync);
    localParticipant.on("trackUnmuted", sync);
    return () => {
      localParticipant.off("localTrackPublished", sync);
      localParticipant.off("localTrackUnpublished", sync);
      localParticipant.off("trackMuted", sync);
      localParticipant.off("trackUnmuted", sync);
      for (const pub of localParticipant.videoTrackPublications.values()) {
        if (pub.track) pub.track.detach(attachTarget);
      }
    };
  }, [localParticipant, hasBgEffect]);

  // ── Canvas compositing hook (only when background effect is active) ──────
  useBackgroundEffect(
    rawVideoRef,
    canvasRef,
    tileRef,
    bgConfig ?? { videoBackground: "none", mirrorVideo: true, studioEffect: false, customBgs: [] },
    !!(hasBgEffect && cameraOn),
  );

  const displayName = localParticipant.name || localParticipant.identity || "You";
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <div
      ref={tileRef}
      className={`tile${isSpeaking && micOn ? " tile-speaking" : ""}`}
    >
      {/* ── Canvas output (visible when background effect active) ── */}
      {hasBgEffect && (
        <canvas
          ref={canvasRef}
          className={`tile-video${cameraOn ? "" : " tile-video-hidden"}`}
        />
      )}

      {/* ── Raw video element ──
           When bg effect is active: hidden, feeds the compositing loop.
           When no bg effect: visible, shows raw camera feed (current behavior). */}
      <video
        ref={hasBgEffect ? rawVideoRef : displayVideoRef}
        autoPlay
        playsInline
        muted
        className={
          hasBgEffect
            ? "tile-video-hidden" // hidden when canvas compositing
            : `tile-video local-tile-video-mirror ${cameraOn ? "" : "tile-video-hidden"}`
        }
      />

      {!cameraOn && (
        <div className="tile-placeholder">
          <span className="tile-placeholder-initial">{initial}</span>
        </div>
      )}

      {!micOn && (
        <div className="tile-mic-off" title="Microphone off">
          <MicOffIcon />
        </div>
      )}

      <div className="tile-name tile-name-wrapper">
        <div className="tile-name-row">
          <span className="tile-name-text">{displayName} (You)</span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef } from "react";
import type Hls from "hls.js";

type Props = { src: string; videoRef: { current: HTMLVideoElement | null }; onError: (message: string) => void; startAt: number; forceHls?: boolean };

/** Native media is owned by BirchOS; embeds are never represented as native sources. */
export function NativePlayerVideo({ src, videoRef, onError, startAt, forceHls = false }: Props) {
  const errorRef = useRef(onError);
  errorRef.current = onError;
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let hls: Hls | undefined;
    let restored = false;
    const restore = () => {
      if (restored || !Number.isFinite(video.duration)) return;
      restored = true;
      if (startAt > 0) video.currentTime = Math.min(startAt, Math.max(0, video.duration - 1));
    };
    const fail = () => errorRef.current("Direct video could not play. The source may be unavailable or may not permit playback here.");
    video.addEventListener("loadedmetadata", restore);
    video.addEventListener("error", fail);
    async function load(video: HTMLVideoElement) {
      if ((!forceHls && !/\.m3u8(?:\?|$)/i.test(src)) || video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = src;
        video.load();
        return;
      }
      try {
        const { default: Engine } = await import("hls.js");
        if (disposed) return;
        if (!Engine.isSupported()) { errorRef.current("HLS playback is unavailable in this browser."); return; }
        hls = new Engine({ maxBufferLength: 30, manifestLoadingMaxRetry: 0, levelLoadingMaxRetry: 0, fragLoadingMaxRetry: 0 });
        Object.assign(video, { hls });
        hls.attachMedia(video);
        hls.loadSource(src);
        hls.on(Engine.Events.MANIFEST_PARSED, () => video.dispatchEvent(new Event("loadedmetadata")));
        hls.on(Engine.Events.AUDIO_TRACKS_UPDATED, () => video.dispatchEvent(new Event("timeupdate")));
        hls.on(Engine.Events.LEVEL_SWITCHED, () => video.dispatchEvent(new Event("timeupdate")));
        hls.on(Engine.Events.ERROR, (_event, data) => {
          const status = data.response?.code;
          if (status === 401 || status === 403 || status === 429 || data.fatal) {
            hls?.stopLoad();
            errorRef.current(status === 429 ? "Direct source is rate-limited. Retry later or choose another source." : status === 401 || status === 403 ? "Direct source denied playback. Choose another source; your audio selection has not changed." : "Direct stream failed. Retry or choose another source.");
          }
        });
      } catch { if (!disposed) fail(); }
    }
    void load(video);
    return () => {
      disposed = true;
      video.removeEventListener("loadedmetadata", restore);
      video.removeEventListener("error", fail);
      hls?.destroy();
      delete (video as HTMLVideoElement & { hls?: Hls }).hls;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [src, videoRef, startAt, forceHls]);
  return <video ref={element => { videoRef.current = element; }} aria-label="BirchOS native video" playsInline preload="metadata" className="absolute inset-0 size-full object-contain" />;
}
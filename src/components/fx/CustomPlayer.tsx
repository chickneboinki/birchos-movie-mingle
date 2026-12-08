import { useEffect, useRef, useState, type ReactNode } from "react";
import { Captions, Check, Maximize, Pause, PictureInPicture2, Play, RotateCcw, Server, Settings2, ShieldCheck, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { CUSTOM_PLAYER_SOURCES, findPlayerVideo, type CustomPlayerSource } from "@/lib/custom-player-sources";
import { fmt } from "@/lib/progress";
import { StreamPlayer } from "./StreamPlayer";

type Props = {
  src: string;
  title: string;
  source: CustomPlayerSource;
  onSourceChange: (source: CustomPlayerSource) => void;
  frameRef: { current: HTMLIFrameElement | null };
  onFullscreen: () => void;
  overlay?: ReactNode;
};
const iconClass = "size-8 shrink-0 text-foreground hover:bg-secondary/80";

export function CustomPlayer({ src, title, source, onSourceChange, frameRef, onFullscreen, overlay }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [media, setMedia] = useState({ time: 0, duration: 0, paused: true, volume: 1, muted: false });
  const [panel, setPanel] = useState<"sources" | "settings" | "captions" | null>(null);
  const [ready, setReady] = useState(false);
  // When the provider ignores our play/pause calls, hand control back to its own player.
  const [native, setNative] = useState(false);
  const [connectionMode, setConnectionMode] = useState<"direct" | "relay">("direct");
  const releaseRef = useRef<(() => void) | undefined>(undefined);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [notice, setNotice] = useState("");
  const [rate, setRate] = useState(1);
  const [tracks, setTracks] = useState<Array<{ index: number; label: string; selected: boolean }>>([]);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const selected = CUSTOM_PLAYER_SOURCES.find(item => item.id === source);

  useEffect(() => {
    setReady(false); setNative(false); setPanel(null); setNotice("");
    setMedia({ time: 0, duration: 0, paused: true, volume: 1, muted: false });
    let release: (() => void) | undefined;
    const scan = () => {
      const video = findPlayerVideo(frameRef.current?.contentWindow ?? null);
      if (video === videoRef.current) return;
      release?.(); release = undefined;
      videoRef.current = video; setReady(false);
      if (!video) return;
      const update = () => {
        setMedia({ time: video.currentTime, duration: video.duration, paused: video.paused, volume: video.volume, muted: video.muted });
        setRate(video.playbackRate);
        setTracks(Array.from(video.textTracks).map((track, index) => ({ index, label: track.label || track.language || `Track ${index + 1}`, selected: track.mode === "showing" })));
      };
      const events = ["timeupdate", "play", "pause", "volumechange", "ratechange", "loadedmetadata", "ended"];
      events.forEach(event => video.addEventListener(event, update));
      video.textTracks.addEventListener("change", update);
      const previousControls = video.controls;
      // Metadata alone does not mean the provider has finished its startup flow.
      // Leave its play button available until the main video actually starts.
      const style = video.ownerDocument.createElement("style");
      style.textContent = ".jw-controlbar,.jw-display,.vjs-control-bar,.vjs-big-play-button,.plyr__controls,.plyr__control--overlaid{display:none!important}";
      let replaced = false;
      const takeControl = () => {
        if (replaced || video.paused || video.currentTime <= 0 || videoRef.current !== video) return;
        replaced = true;
        video.controls = false;
        video.ownerDocument.head.appendChild(style);
        setReady(true);
      };
      video.addEventListener("playing", takeControl);
      video.addEventListener("timeupdate", takeControl);
      takeControl();
      update();
      release = () => {
        events.forEach(event => video.removeEventListener(event, update));
        video.textTracks.removeEventListener("change", update);
        video.removeEventListener("playing", takeControl);
        video.removeEventListener("timeupdate", takeControl);
        video.controls = previousControls;
        style.remove();
      };
      releaseRef.current = () => { release?.(); release = undefined; };
    };
    const timer = setInterval(scan, 750);
    scan();
    return () => { clearInterval(timer); clearTimeout(hideTimer.current); release?.(); releaseRef.current = undefined; videoRef.current = null; };
  }, [src, frameRef, connectionMode]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setPanel(null); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  const reveal = () => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 3000);
  };
  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    const wantPlay = video.paused;
    try { if (wantPlay) await video.play(); else video.pause(); setNotice(""); }
    catch { /* verified below */ }
    setTimeout(() => {
      if (videoRef.current !== video || video.paused !== wantPlay) return;
      // The provider blocked the change: restore its own controls so the viewer can use them.
      releaseRef.current?.(); setNative(true);
      setNotice("Use the player's own controls for this source.");
      setTimeout(() => setNotice(""), 4000);
    }, 900);
  };
  const seek = (seconds: number) => {
    const video = videoRef.current;
    if (video) video.currentTime = Math.max(0, Math.min(seconds, video.duration));
  };
  const chooseTrack = (index: number | null) => {
    const video = videoRef.current;
    if (!video) return;
    Array.from(video.textTracks).forEach((track, position) => { track.mode = position === index ? "showing" : "disabled"; });
    setTracks(current => current.map(track => ({ ...track, selected: track.index === index })));
    setPanel(null);
  };
  const pip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      const doc = video.ownerDocument;
      if (doc.pictureInPictureElement) await doc.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch { setNotice("Picture-in-picture is unavailable in this browser."); }
  };
  const show = controlsVisible || media.paused || Boolean(panel) || !ready;

  return <StreamPlayer src={src} title="BirchOS TV Stream Player" frameRef={frameRef} connectionMode={connectionMode} directSandbox={false} overlay={<>
    <div className="absolute inset-0 z-10 pointer-events-none" onPointerMove={reveal}>
      {ready && !native && media.paused && <Button variant="ghost" aria-label="Play" onClick={() => { reveal(); void togglePlay(); }} className="absolute inset-x-0 top-16 bottom-20 h-auto pointer-events-auto rounded-none hover:bg-transparent focus-visible:ring-inset">
        {media.paused && <span className="flex size-14 items-center justify-center rounded-full border border-border bg-background/70"><Play className="size-6" /></span>}
      </Button>}
      <div className={`absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-background/80 px-3 py-3 sm:px-4 transition-opacity motion-reduce:transition-none ${show ? "opacity-100" : "opacity-0"}`}>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase text-muted-foreground"><span className="size-1.5 rounded-full bg-primary" />You’re watching</p>
          <p className="mt-1 truncate text-xs sm:text-sm font-bold text-foreground">{title}</p>
        </div>
        <Button variant="ghost" size="sm" title="Select source · popups and page redirects blocked" aria-label="Select source" aria-expanded={panel === "sources"} onClick={() => { reveal(); setPanel(panel === "sources" ? null : "sources"); }} className="pointer-events-auto max-w-[48%] rounded-full border border-border bg-background/90 text-foreground text-[11px]">
          {ready ? <ShieldCheck className="text-primary" /> : <Server />}
          <span className="truncate">{selected?.label}</span><Server />
        </Button>
      </div>
      {panel && <section aria-label={panel === "sources" ? "Select source" : panel === "settings" ? "Playback settings" : "Subtitles"} className="absolute top-14 right-2 z-30 w-60 max-w-[calc(100%-1rem)] max-h-[calc(100%-4rem)] overflow-y-auto rounded-lg border border-border bg-background p-2 text-foreground pointer-events-auto sm:right-4 sm:w-64">
        <div className="mb-1 flex items-center justify-between px-1"><h2 className="text-[10px] font-bold uppercase text-muted-foreground">{panel === "sources" ? "Select source" : panel === "settings" ? "Playback speed" : "Subtitles"}</h2><Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setPanel(null)} className="size-6"><X /></Button></div>
        {panel === "sources" && <><div role="group" aria-label="Player connection" className="mb-2 flex border-b border-border pb-2">{(["direct", "relay"] as const).map(mode => <Button key={mode} variant={connectionMode === mode ? "secondary" : "ghost"} size="sm" aria-pressed={connectionMode === mode} onClick={() => { setConnectionMode(mode); setPanel(null); }}>{mode === "direct" ? "Direct" : "Birch Relay"}</Button>)}</div>{CUSTOM_PLAYER_SOURCES.map(item => <Button key={item.id} variant="ghost" onClick={() => { onSourceChange(item.id); setPanel(null); }} className={`h-10 w-full justify-between text-xs text-foreground ${source === item.id ? "border border-border bg-secondary/60" : ""}`} aria-pressed={source === item.id}><span>{item.label}</span><span className="flex items-center gap-1 text-[10px] text-muted-foreground">{source === item.id ? <><Check className="text-primary" />Selected</> : "Not checked"}</span></Button>)}</>}
        {panel === "settings" && [0.5, 0.75, 1, 1.25, 1.5, 2].map(speed => <Button key={speed} variant={rate === speed ? "secondary" : "ghost"} className="w-full justify-between" aria-pressed={rate === speed} onClick={() => { if (videoRef.current) videoRef.current.playbackRate = speed; setRate(speed); setPanel(null); }}>{speed === 1 ? "Normal" : `${speed}×`}{rate === speed && <Check />}</Button>)}
        {panel === "captions" && <><Button variant="ghost" className="w-full justify-between" onClick={() => chooseTrack(null)}>Off{!tracks.some(track => track.selected) && <Check />}</Button>{tracks.map(track => <Button key={track.index} variant="ghost" className="w-full justify-between" onClick={() => chooseTrack(track.index)}>{track.label}{track.selected && <Check />}</Button>)}</>}
      </section>}
      {notice && <p role="status" className="absolute inset-x-4 bottom-24 bg-background/90 p-2 text-center text-xs text-foreground">{notice}</p>}
      {ready && !native && <div onPointerMove={reveal} onFocus={reveal} className={`absolute inset-x-0 bottom-0 bg-background/90 px-3 pb-2 pt-3 sm:px-4 pointer-events-auto transition-opacity motion-reduce:transition-none ${show ? "opacity-100" : "opacity-0 focus-within:opacity-100"}`}>
        <Slider aria-label="Playback position" min={0} max={media.duration || 1} step={1} value={[media.time]} onValueChange={values => { const seconds = values[0]; if (seconds !== undefined) seek(seconds); }} className="mb-2" />
        <div className="flex h-9 items-center gap-1">
          <Button variant="ghost" size="icon" title={media.paused ? "Play" : "Pause"} aria-label={media.paused ? "Play video" : "Pause video"} onClick={() => void togglePlay()} className={iconClass}>{media.paused ? <Play /> : <Pause />}</Button>
          <Button variant="ghost" size="icon" title="Back 10 seconds" aria-label="Back 10 seconds" onClick={() => seek(media.time - 10)} className={`${iconClass} hidden sm:inline-flex`}><RotateCcw /></Button>
          <Button variant="ghost" size="icon" title={media.muted ? "Unmute" : "Mute"} aria-label={media.muted ? "Unmute" : "Mute"} onClick={() => { if (videoRef.current) videoRef.current.muted = !videoRef.current.muted; }} className={iconClass}>{media.muted || media.volume === 0 ? <VolumeX /> : <Volume2 />}</Button>
          <Slider aria-label="Volume" min={0} max={1} step={0.05} value={[media.muted ? 0 : media.volume]} onValueChange={values => { const volume = values[0]; if (videoRef.current && volume !== undefined) { videoRef.current.volume = volume; videoRef.current.muted = false; } }} className="hidden sm:flex max-w-16" />
          <span className="min-w-0 flex-1 px-1 text-[10px] sm:text-xs tabular-nums text-foreground">{fmt(media.time)} / {fmt(media.duration)}</span>
          <Button variant="ghost" size="icon" title="Subtitles" aria-label="Subtitles" disabled={!tracks.length} onClick={() => setPanel(panel === "captions" ? null : "captions")} className={iconClass}><Captions /></Button>
          <Button variant="ghost" size="icon" title="Playback settings" aria-label="Playback settings" onClick={() => setPanel(panel === "settings" ? null : "settings")} className={iconClass}><Settings2 /></Button>
          <Button variant="ghost" size="icon" title="Picture-in-picture" aria-label="Picture-in-picture" onClick={() => void pip()} className={`${iconClass} hidden sm:inline-flex`}><PictureInPicture2 /></Button>
          <Button variant="ghost" size="icon" title="Fullscreen" aria-label="Fullscreen player" onClick={onFullscreen} className={iconClass}><Maximize /></Button>
        </div>
      </div>}
    </div>
    {overlay}
  </>} />;
}
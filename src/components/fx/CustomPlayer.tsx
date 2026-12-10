import { useEffect, useRef, useState, type ReactNode } from "react";
import { Captions, Check, Languages, Maximize, Monitor, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Server, Settings2, SlidersHorizontal, Upload, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { CUSTOM_PLAYER_SOURCES, type CustomPlayerSource } from "@/lib/custom-player-sources";
import { PLAYBACK_SPEEDS, parseSubtitleFile, subtitleAt, type SubtitleCue } from "@/lib/custom-player-media";
import { fmt } from "@/lib/progress";
import { StreamPlayer } from "./StreamPlayer";
import { useCustomPlayerMedia } from "./useCustomPlayerMedia";

type Props = { src: string; title: string; source: CustomPlayerSource; onSourceChange: (source: CustomPlayerSource) => void; frameRef: { current: HTMLIFrameElement | null }; onFullscreen: () => void; overlay?: ReactNode };
type Panel = "sources" | "settings" | "captions" | "quality" | "audio" | "stats";
const iconClass = "size-8 shrink-0 text-foreground hover:bg-secondary/80";
const headings: Record<Panel, string> = { sources: "Select source", settings: "Playback settings", captions: "Subtitles", quality: "Quality", audio: "Audio language", stats: "Stream diagnostics" };

export function CustomPlayer({ src, title, source, onSourceChange, frameRef, onFullscreen, overlay }: Props) {
  const [connectionMode, setConnectionMode] = useState<"direct" | "relay">("direct");
  const player = useCustomPlayerMedia(src, frameRef, connectionMode);
  const { media, ready, native, videoRef } = player;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [visible, setVisible] = useState(true);
  const [notice, setNotice] = useState("");
  const [theater, setTheater] = useState(false);
  const [delay, setDelay] = useState(0);
  const [captionSize, setCaptionSize] = useState("medium");
  const [captionColor, setCaptionColor] = useState("default");
  const [captionBackground, setCaptionBackground] = useState(true);
  const [captionPosition, setCaptionPosition] = useState("bottom");
  const [localCaptions, setLocalCaptions] = useState<SubtitleCue[]>([]);
  const [localEnabled, setLocalEnabled] = useState(false);
  const [captionFilename, setCaptionFilename] = useState("");
  const [captionText, setCaptionText] = useState("");
  const uploadRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clickTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suppressClick = useRef(false);
  const suppressDoubleClick = useRef(false);
  const tap = useRef({ time: 0, x: 0 });
  const gesture = useRef({ x: 0, y: 0, volume: 1, brightness: 1 });
  const brightness = useRef(1);
  const selected = CUSTOM_PLAYER_SOURCES.find(item => item.id === source);
  useEffect(() => { clearTimeout(clickTimer.current); setPanel(null); setNotice(""); setLocalCaptions([]); setLocalEnabled(false); setCaptionFilename(""); setCaptionText(""); }, [src]);
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(clickTimer.current); }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (localEnabled) { setCaptionText(subtitleAt(localCaptions, media.time, delay)); return; }
    const track = video ? Array.from(video.textTracks).find(track => (track.kind === "subtitles" || track.kind === "captions") && track.mode !== "disabled") : undefined;
    const cues = track?.cues ? Array.from(track.cues).map(cue => ({ start: cue.startTime, end: cue.endTime, text: "text" in cue ? String(cue.text).replace(/<[^>]*>/g, "") : "" })) : [];
    setCaptionText(subtitleAt(cues, media.time, delay));
  }, [media.time, localCaptions, localEnabled, delay, player.captions, videoRef]);
  const reveal = () => { setVisible(true); clearTimeout(timer.current); timer.current = setTimeout(() => setVisible(false), 3000); };
  const open = (next: Panel) => { reveal(); setPanel(panel === next ? null : next); };
  const togglePlay = async () => {
    const video = videoRef.current; if (!video) return;
    const wantPlay = video.paused;
    try { if (wantPlay) await video.play(); else video.pause(); setNotice(""); } catch { setNotice("Playback was blocked. Use the source’s controls or choose another source."); }
    setTimeout(() => { if (videoRef.current === video && video.paused === wantPlay) { player.nativeControls(); setNotice("This source requires its own playback controls."); } }, 900);
  };
  const pip = async () => {
    const video = videoRef.current; if (!video) return;
    try { const doc = video.ownerDocument; if (doc.pictureInPictureElement) await doc.exitPictureInPicture(); else await video.requestPictureInPicture(); }
    catch { setNotice("Picture-in-picture is unavailable for this stream or browser."); }
  };
  const loadCaptions = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setNotice("Subtitle files must be smaller than 2 MB."); return; }
    try {
      const cues = parseSubtitleFile(await file.text());
      if (!cues.length) { setNotice("No valid subtitles found. Choose an SRT or WebVTT file."); return; }
      player.caption(null); setLocalCaptions(cues); setLocalEnabled(true); setCaptionFilename(file.name); setNotice("");
    } catch { setNotice("Could not read this subtitle file."); }
  };
  const keyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") { setPanel(null); setTheater(false); return; }
    if (!ready || native || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target.closest("input,textarea,select,[role=slider],[contenteditable=true]") || ((event.key === " " || event.key === "Enter") && target.closest("button"))) return;
    let handled = true;
    switch (event.key.toLowerCase()) {
      case " ": case "k": void togglePlay(); break;
      case "arrowleft": player.seek(media.time - 5); break;
      case "arrowright": player.seek(media.time + 5); break;
      case "arrowup": player.volume(media.volume + 0.05); break;
      case "arrowdown": player.volume(media.volume - 0.05); break;
      case "m": if (videoRef.current) videoRef.current.muted = !media.muted; break;
      case "f": onFullscreen(); break;
      case "t": setTheater(value => !value); break;
      case "c": if (localCaptions.length) setLocalEnabled(value => !value); else player.caption(player.captions.some(track => track.selected) ? null : player.captions[0]?.index ?? null); break;
      case ">": player.speed(Math.min(2.5, media.rate + 0.25)); break;
      case "<": player.speed(Math.max(0.25, media.rate - 0.25)); break;
      default: handled = false;
    }
    if (handled) { event.preventDefault(); reveal(); }
  };
  const show = visible || media.paused || Boolean(panel) || !ready || native;
  const controllable = ready && !native;
  const choice = (label: string, active: boolean, action: () => void) => <Button key={label} variant={active ? "secondary" : "ghost"} className="h-9 w-full justify-between gap-2 text-xs" aria-pressed={active} onClick={action}><span className="truncate">{label}</span>{active && <Check className="size-4 shrink-0 text-primary" />}</Button>;
  return <div role="region" aria-label="Custom video player" tabIndex={0} onKeyDown={keyboard} className={theater ? "fixed inset-0 z-50 flex flex-col justify-center overflow-y-auto bg-background px-2 sm:px-10" : "outline-none"}>
    <StreamPlayer src={src} title="BirchOS TV Stream Player" frameRef={frameRef} connectionMode={connectionMode} directSandbox={false} overlay={<>
      {controllable && <div aria-hidden="true" className="absolute inset-0 z-10" onPointerMove={reveal} onClick={() => { reveal(); if (suppressClick.current) { suppressClick.current = false; return; } clearTimeout(clickTimer.current); clickTimer.current = setTimeout(() => void togglePlay(), 350); }} onDoubleClick={event => { clearTimeout(clickTimer.current); if (suppressDoubleClick.current) { suppressDoubleClick.current = false; return; } const bounds = event.currentTarget.getBoundingClientRect(); player.seek(media.time + (event.clientX < bounds.left + bounds.width / 2 ? -10 : 10)); }} onPointerDown={event => { suppressDoubleClick.current = false; gesture.current = { x: event.clientX, y: event.clientY, volume: media.volume, brightness: brightness.current }; }} onPointerUp={event => {
        if (event.pointerType !== "touch") return;
        const bounds = event.currentTarget.getBoundingClientRect(); const delta = gesture.current.y - event.clientY;
        if (Math.abs(delta) > 25) {
          event.preventDefault(); suppressClick.current = true; clearTimeout(clickTimer.current);
          if (gesture.current.x > bounds.left + bounds.width / 2) player.volume(gesture.current.volume + delta / bounds.height);
          else if (videoRef.current) { brightness.current = Math.max(0.4, Math.min(1.5, gesture.current.brightness + delta / bounds.height)); videoRef.current.style.filter = `brightness(${brightness.current})`; }
        } else if (Date.now() - tap.current.time < 350 && Math.abs(event.clientX - tap.current.x) < 60) { event.preventDefault(); suppressClick.current = true; suppressDoubleClick.current = true; clearTimeout(clickTimer.current); player.seek(media.time + (event.clientX < bounds.left + bounds.width / 2 ? -10 : 10)); tap.current.time = 0; }
        else tap.current = { time: Date.now(), x: event.clientX };
      }} />}
      <div className="absolute inset-0 z-20 pointer-events-none" onPointerMove={reveal}>
        <div className={`absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-background/85 px-3 py-2 backdrop-blur-md transition-opacity motion-reduce:transition-none ${show ? "opacity-100" : "opacity-0"}`}>
          <div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase text-primary">BirchOS · Custom Player</p><p className="mt-1 truncate text-xs sm:text-sm font-semibold text-foreground">{title}</p></div>
          <Button variant="outline" size="sm" aria-label="Select source" title="Select source" aria-expanded={panel === "sources"} onClick={() => open("sources")} className="pointer-events-auto h-8 max-w-[45%] gap-1 text-[11px]"><Server className="size-3.5" /><span className="truncate">{selected?.label}</span></Button>
          {theater && <Button variant="ghost" size="icon" aria-label="Exit theater mode" onClick={() => setTheater(false)} className="pointer-events-auto size-8"><X /></Button>}
        </div>
        {controllable && media.paused && <Button variant="ghost" size="icon" aria-label="Play" onClick={() => void togglePlay()} className="pointer-events-auto absolute left-1/2 top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-border bg-background/80"><Play className="size-6" /></Button>}
        {controllable && media.waiting && <div role="status" aria-label="Buffering" className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border-2 border-primary border-t-transparent motion-reduce:animate-none" />}
        {controllable && captionText && <div className="birch-captions absolute inset-x-4 text-center" data-size={captionSize} data-color={captionColor} data-background={captionBackground} data-position={captionPosition}><span className="inline whitespace-pre-line rounded px-2 py-1">{captionText}</span></div>}
        {panel && <section aria-label={headings[panel]} className="pointer-events-auto absolute right-2 top-12 z-30 w-64 max-w-[calc(100%-1rem)] max-h-[calc(100%-3.5rem)] overflow-y-auto rounded-lg border border-border bg-background/95 p-2 text-foreground backdrop-blur-md sm:right-4 sm:w-72">
          <div className="mb-1 flex items-center justify-between gap-2 border-b border-border pb-1"><h2 className="pl-1 text-xs font-semibold">{headings[panel]}</h2><Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setPanel(null)} className="size-6"><X /></Button></div>
          {panel === "sources" && <><div role="group" aria-label="Player connection" className="mb-2 flex border-b border-border pb-2">{(["direct", "relay"] as const).map(mode => <Button key={mode} variant={connectionMode === mode ? "secondary" : "ghost"} size="sm" aria-pressed={connectionMode === mode} onClick={() => { setConnectionMode(mode); setPanel(null); }}>{mode === "direct" ? "Direct" : "Birch Relay"}</Button>)}</div>{CUSTOM_PLAYER_SOURCES.map(item => choice(item.label, source === item.id, () => { onSourceChange(item.id); setPanel(null); }))}</>}
          {panel === "quality" && (player.qualities.length ? player.qualities.map(item => choice(item.label, item.selected, () => { player.quality(item.index); setPanel(null); })) : <p className="p-2 text-xs text-muted-foreground">This source does not expose quality selection. Use its own quality menu.</p>)}
          {panel === "audio" && (player.audio.length ? player.audio.map(item => choice(item.label, item.selected, () => { player.language(item.index); setPanel(null); })) : <p className="p-2 text-xs text-muted-foreground">No switchable audio tracks are available from this source.</p>)}
          {panel === "settings" && <><p className="px-1 py-2 text-[10px] uppercase text-muted-foreground">Playback speed</p>{PLAYBACK_SPEEDS.map(speed => choice(speed === 1 ? "Normal" : `${speed}×`, media.rate === speed, () => { player.speed(speed); setPanel(null); }))}<div className="mt-2 border-t border-border pt-2">{choice("Quality", false, () => setPanel("quality"))}{choice("Audio language", false, () => setPanel("audio"))}{choice("Stream diagnostics", false, () => setPanel("stats"))}{choice("Source’s own controls", native, () => { player.nativeControls(); setPanel(null); })}</div></>}
          {panel === "captions" && <>{choice("Off", !localEnabled && !player.captions.some(track => track.selected), () => { player.caption(null); setLocalEnabled(false); })}{player.captions.map(track => choice(track.label, !localEnabled && track.selected, () => { setLocalEnabled(false); player.caption(track.index); }))}{captionFilename && choice(captionFilename, localEnabled, () => { player.caption(null); setLocalEnabled(true); })}<Button variant="ghost" className="h-9 w-full justify-start text-xs" onClick={() => uploadRef.current?.click()}><Upload />Open subtitle file</Button><input type="file" accept=".srt,.vtt,text/vtt" ref={uploadRef} className="hidden" aria-label="Subtitle file" onChange={event => { void loadCaptions(event.target.files?.[0]); event.target.value = ""; }} />
            <div className="mt-2 space-y-3 border-t border-border px-1 py-3"><label className="block text-xs">Subtitle delay <span className="float-right tabular-nums">{delay > 0 ? "+" : ""}{delay.toFixed(1)}s</span><Slider aria-label="Subtitle delay" min={-5} max={5} step={0.1} value={[delay]} onValueChange={values => { if (values[0] !== undefined) setDelay(values[0]); }} className="mt-3" /></label>
              <label className="flex items-center justify-between gap-2 text-xs">Size<select aria-label="Subtitle size" value={captionSize} onChange={event => setCaptionSize(event.target.value)} className="rounded border border-border bg-background p-1">{["small", "medium", "large", "extra-large"].map(size => <option key={size} value={size}>{size}</option>)}</select></label>
              <div role="group" aria-label="Subtitle color" className="flex items-center gap-2"><span className="mr-auto text-xs">Color</span>{["default", "yellow", "cyan", "green"].map(color => <Button key={color} variant="outline" size="icon" aria-label={`${color} subtitles`} aria-pressed={captionColor === color} onClick={() => setCaptionColor(color)} className="birch-caption-swatch size-6 rounded-full" data-color={color}>{captionColor === color && <Check className="size-3" />}</Button>)}</div>
              <label className="flex items-center justify-between text-xs">Background<input type="checkbox" checked={captionBackground} onChange={event => setCaptionBackground(event.target.checked)} className="accent-primary" /></label>
              <label className="flex items-center justify-between text-xs">Position<select aria-label="Subtitle position" value={captionPosition} onChange={event => setCaptionPosition(event.target.value)} className="rounded border border-border bg-background p-1"><option value="bottom">Bottom</option><option value="top">Top</option></select></label>
            </div></>}
          {panel === "stats" && <dl className="grid grid-cols-2 gap-2 p-2 text-xs"><dt className="text-muted-foreground">Resolution</dt><dd>{media.width ? `${media.width} × ${media.height}` : "Unavailable"}</dd><dt className="text-muted-foreground">Buffer</dt><dd>{media.buffered.toFixed(1)}s</dd><dt className="text-muted-foreground">Dropped frames</dt><dd>{media.dropped}</dd><dt className="text-muted-foreground">Speed</dt><dd>{media.rate}×</dd><dt className="text-muted-foreground">Source</dt><dd>{selected?.label}</dd><dt className="text-muted-foreground">Connection</dt><dd>{connectionMode}</dd></dl>}
        </section>}
        {notice && <p role="status" className="absolute inset-x-3 bottom-24 rounded bg-background/90 p-2 text-center text-xs text-foreground">{notice}</p>}
        {controllable && <div onPointerMove={reveal} onFocus={reveal} className={`pointer-events-auto absolute inset-x-0 bottom-0 bg-background/90 px-2 pb-2 pt-3 backdrop-blur-md transition-opacity motion-reduce:transition-none sm:px-4 ${show ? "opacity-100" : "opacity-0 focus-within:opacity-100"}`}>
          <Slider aria-label="Playback position" min={0} max={media.duration || 1} step={0.1} value={[media.time]} onValueChange={values => { if (values[0] !== undefined) player.seek(values[0]); }} className="mb-2" />
          <div className="flex h-9 items-center gap-0.5 sm:gap-1">
            <Button variant="ghost" size="icon" title={media.paused ? "Play" : "Pause"} aria-label={media.paused ? "Play video" : "Pause video"} onClick={() => void togglePlay()} className={iconClass}>{media.paused ? <Play /> : <Pause />}</Button>
            <Button variant="ghost" size="icon" title="Back 10 seconds" aria-label="Back 10 seconds" onClick={() => player.seek(media.time - 10)} className={`${iconClass} hidden sm:inline-flex`}><RotateCcw /></Button>
            <Button variant="ghost" size="icon" title="Forward 10 seconds" aria-label="Forward 10 seconds" onClick={() => player.seek(media.time + 10)} className={`${iconClass} hidden sm:inline-flex`}><RotateCw /></Button>
            <Button variant="ghost" size="icon" title={media.muted ? "Unmute" : "Mute"} aria-label={media.muted ? "Unmute" : "Mute"} onClick={() => { if (videoRef.current) videoRef.current.muted = !media.muted; }} className={iconClass}>{media.muted || media.volume === 0 ? <VolumeX /> : <Volume2 />}</Button>
            <Slider aria-label="Volume" min={0} max={1} step={0.05} value={[media.muted ? 0 : media.volume]} onValueChange={values => { if (values[0] !== undefined) player.volume(values[0]); }} className="hidden max-w-16 lg:flex" />
            <span className="min-w-0 flex-1 truncate px-1 text-[10px] tabular-nums text-foreground sm:text-xs">{fmt(media.time)}<span className="hidden sm:inline"> / {fmt(media.duration)}</span></span>
            <Button variant="ghost" size="icon" title="Quality" aria-label="Quality" onClick={() => open("quality")} className={`${iconClass} hidden sm:inline-flex`}><SlidersHorizontal /></Button>
            <Button variant="ghost" size="icon" title="Audio language" aria-label="Audio language" onClick={() => open("audio")} className={`${iconClass} hidden sm:inline-flex`}><Languages /></Button>
            <Button variant="ghost" size="icon" title="Subtitles" aria-label="Subtitles" onClick={() => open("captions")} className={iconClass}><Captions className={localEnabled || player.captions.some(track => track.selected) ? "text-primary" : ""} /></Button>
            <Button variant="ghost" size="icon" title="Playback settings" aria-label="Playback settings" onClick={() => open("settings")} className={iconClass}><Settings2 /></Button>
            <Button variant="ghost" size="icon" title="Picture-in-picture" aria-label="Picture-in-picture" onClick={() => void pip()} className={`${iconClass} hidden sm:inline-flex`}><PictureInPicture2 /></Button>
            <Button variant="ghost" size="icon" title="Theater mode" aria-label="Theater mode" aria-pressed={theater} onClick={() => setTheater(value => !value)} className={`${iconClass} hidden sm:inline-flex`}><Monitor /></Button>
            <Button variant="ghost" size="icon" title="Fullscreen" aria-label="Fullscreen player" onClick={onFullscreen} className={iconClass}><Maximize /></Button>
          </div>
        </div>}
      </div>{overlay}
    </>} />
    {!controllable && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>{native ? "Source controls active" : "Source controls remain available until playback starts."}</span><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => open("sources")} className="h-7 text-xs"><Server />Sources</Button><Button variant="ghost" size="sm" onClick={() => setTheater(value => !value)} className="h-7 text-xs"><Monitor />Theater</Button></div></div>}
  </div>;
}

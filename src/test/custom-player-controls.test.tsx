import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CustomPlayer } from "@/components/fx/CustomPlayer";

vi.mock("@/lib/progress", () => ({ fmt: (time: number) => String(Math.floor(time)) }));
vi.mock("@/components/ui/slider", () => ({ Slider: () => null }));
vi.mock("@/components/fx/StreamPlayer", () => ({
  StreamPlayer: ({ src, frameRef, overlay }: { src: string; frameRef: { current: HTMLIFrameElement | null }; overlay: React.ReactNode }) => <div><iframe key={src} title="Video frame" ref={frame => { frameRef.current = frame; }} />{overlay}</div>,
}));
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("controls only the current video and releases it on source changes", async () => {
  vi.useFakeTimers();
  const frameRef: { current: HTMLIFrameElement | null } = { current: null };
  const props = { src: "https://player.autoembed.cc/embed/movie/550", title: "Movie", source: "autoembed" as const, onSourceChange: vi.fn(), onFullscreen: vi.fn(), frameRef };
  const view = render(<CustomPlayer {...props} />);
  const doc = frameRef.current?.contentDocument;
  if (!doc) throw new Error("Missing current player document");
  const video = doc.createElement("video");
  Object.defineProperty(video, "duration", { value: 120 });
  Object.defineProperty(video, "paused", { value: true, writable: true });
  Object.defineProperty(video, "textTracks", { value: Object.assign([], { addEventListener: vi.fn(), removeEventListener: vi.fn() }) });
  const play = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(video, "play", { value: play });
  video.controls = true;
  doc.body.appendChild(video);
  await act(async () => { await vi.advanceTimersByTimeAsync(750); });
  expect(video.controls).toBe(true);
  video.currentTime = 2;
  Object.defineProperty(video, "paused", { value: false, writable: true });
  act(() => { video.dispatchEvent(new Event("playing")); });
  expect(video.controls).toBe(false);
  Object.defineProperty(video, "paused", { value: true, writable: true });
  act(() => { video.dispatchEvent(new Event("pause")); });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Play video" })); });
  expect(play).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Mute" }));
  expect(video.muted).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Playback settings" }));
  fireEvent.click(screen.getByRole("button", { name: "1.5×" }));
  expect(video.playbackRate).toBe(1.5);
  view.rerender(<CustomPlayer {...props} src="https://vidlink.pro/movie/550" />);
  expect(screen.queryByRole("button", { name: "Play video" })).toBeNull();
  view.unmount();
  expect(video.controls).toBe(true);
});
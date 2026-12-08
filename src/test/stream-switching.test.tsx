import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StreamPlayer } from "@/components/fx/StreamPlayer";

const { openProxied, connection } = vi.hoisted(() => ({ openProxied: vi.fn(), connection: { proxy: "birch" } }));
vi.mock("@/lib/relay/controller", () => ({ openProxied }));
vi.mock("@/lib/preferences", () => ({ PLAYER_SANDBOX: "", usePreferences: () => connection }));
vi.mock("@/lib/server-order", () => ({ withPreferredServer: (src: string) => src }));
afterEach(() => { cleanup(); connection.proxy = "birch"; vi.useRealTimers(); vi.clearAllMocks(); });
const sub = "https://framextv.cc/embed/tv/1/1/1";
const dub = "https://megaplay.buzz/stream/ani/1/1/dub";

describe("rapid dub/sub switching", () => {
  it("keeps sports in the protected relay even with direct playback selected", async () => {
    vi.useFakeTimers(); connection.proxy = "none";
    openProxied.mockResolvedValue(vi.fn());
    render(<StreamPlayer src="https://taifood-blog.asia/embed/nfl-network" title="NFL Network" forceRelay />);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(openProxied).toHaveBeenCalledTimes(1);
    expect(openProxied.mock.calls[0]?.[1]).toBe("https://taifood-blog.asia/embed/nfl-network");
  });
  it("starts only the last selected source", async () => {
    vi.useFakeTimers();
    openProxied.mockResolvedValue(vi.fn());
    const view = render(<StreamPlayer src={sub} title="Player" />);
    view.rerender(<StreamPlayer src={dub} title="Player" />);
    view.rerender(<StreamPlayer src={sub} title="Player" />);
    view.rerender(<StreamPlayer src={dub} title="Player" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(openProxied).toHaveBeenCalledTimes(1);
    expect(openProxied.mock.calls[0]?.[1]).toBe(dub);
  });

  it("disposes an obsolete setup even when it resolves after the new source", async () => {
    vi.useFakeTimers();
    let finish: ((dispose: () => void) => void) | undefined;
    const oldCleanup = vi.fn();
    const newCleanup = vi.fn();
    openProxied.mockImplementationOnce(() => new Promise<() => void>(resolve => { finish = resolve; }));
    openProxied.mockResolvedValueOnce(newCleanup);
    const view = render(<StreamPlayer src={sub} title="Player" />);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    const oldActive = openProxied.mock.calls[0]?.[2] as (() => boolean) | undefined;
    view.rerender(<StreamPlayer src={dub} title="Player" />);
    expect(oldActive?.()).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    await act(async () => { if (!finish) throw new Error("Missing old setup"); finish(oldCleanup); });
    expect(oldCleanup).toHaveBeenCalledTimes(1);
    expect(newCleanup).not.toHaveBeenCalled();
    view.unmount();
    expect(newCleanup).toHaveBeenCalledTimes(1);
  });
});
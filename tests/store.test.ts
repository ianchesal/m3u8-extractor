import { describe, expect, it } from "vitest";
import { CaptureStore } from "../src/shared/store.js";

describe("CaptureStore", () => {
  it("starts unarmed with no streams for unknown tabs", () => {
    const store = new CaptureStore();
    expect(store.getTabState(42)).toEqual({ armed: false, streams: [] });
    expect(store.isArmed(42)).toBe(false);
  });

  it("ignores streams for unarmed tabs", () => {
    const store = new CaptureStore();
    const added = store.recordStream(1, {
      url: "https://cdn.example.com/master.m3u8",
      detectedBy: "url",
      capturedAt: 1000,
      headers: {},
    });

    expect(added).toBe(false);
    expect(store.getTabState(1).streams).toEqual([]);
  });

  it("records deduplicated streams in capture order for armed tabs", () => {
    const store = new CaptureStore();
    store.armTab(1);

    expect(
      store.recordStream(1, {
        url: "https://cdn.example.com/master.m3u8",
        detectedBy: "url",
        capturedAt: 1000,
        headers: { referer: "https://site.example.com/" },
      }),
    ).toBe(true);

    // Duplicate URL should not be added again
    expect(
      store.recordStream(1, {
        url: "https://cdn.example.com/master.m3u8",
        detectedBy: "content-type",
        capturedAt: 2000,
        headers: {},
      }),
    ).toBe(false);

    expect(
      store.recordStream(1, {
        url: "https://cdn.example.com/720p.m3u8",
        detectedBy: "url",
        capturedAt: 3000,
        headers: {},
      }),
    ).toBe(true);

    expect(store.getTabState(1)).toEqual({
      armed: true,
      streams: [
        {
          url: "https://cdn.example.com/master.m3u8",
          detectedBy: "url",
          capturedAt: 1000,
          headers: { referer: "https://site.example.com/" },
        },
        {
          url: "https://cdn.example.com/720p.m3u8",
          detectedBy: "url",
          capturedAt: 3000,
          headers: {},
        },
      ],
    });
  });

  it("keeps tab armed on navigation while clearing previous streams", () => {
    const store = new CaptureStore();
    store.armTab(7);
    store.recordStream(7, {
      url: "https://cdn.example.com/old.m3u8",
      detectedBy: "url",
      capturedAt: 1000,
      headers: {},
    });

    store.clearTabStreams(7);

    expect(store.getTabState(7)).toEqual({ armed: true, streams: [] });
  });

  it("disarms a tab and drops its captured streams on remove", () => {
    const store = new CaptureStore();
    store.armTab(5);
    store.recordStream(5, {
      url: "https://cdn.example.com/a.m3u8",
      detectedBy: "url",
      capturedAt: 1000,
      headers: {},
    });

    store.disarmTab(5);
    expect(store.isArmed(5)).toBe(false);
    // Disarming keeps already-captured streams visible until cleared or closed
    expect(store.getTabState(5).streams).toHaveLength(1);

    store.removeTab(5);
    expect(store.getTabState(5)).toEqual({ armed: false, streams: [] });
  });

  it("serializes and restores cleanly for storage.session persistence", () => {
    const store = new CaptureStore();
    store.armTab(10);
    store.recordStream(10, {
      url: "https://cdn.example.com/live.m3u8",
      detectedBy: "content-type",
      capturedAt: 5000,
      headers: { origin: "https://site.example.com" },
    });

    const snapshot = store.toSnapshot();
    const restored = CaptureStore.fromSnapshot(snapshot);

    expect(restored.getTabState(10)).toEqual(store.getTabState(10));
    expect(restored.hasAnyArmedTabs()).toBe(true);
  });
});

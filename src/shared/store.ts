import type {
  CapturedStream,
  StoreSnapshot,
  TabCaptureState,
} from "./types.js";

export class CaptureStore {
  private readonly armedTabs = new Set<number>();
  private readonly streamsByTab = new Map<number, CapturedStream[]>();

  static fromSnapshot(snapshot: StoreSnapshot | undefined): CaptureStore {
    const store = new CaptureStore();
    if (!snapshot) {
      return store;
    }

    for (const tabId of snapshot.armedTabIds ?? []) {
      if (typeof tabId === "number") {
        store.armedTabs.add(tabId);
      }
    }

    for (const [rawTabId, streams] of Object.entries(
      snapshot.streamsByTab ?? {},
    )) {
      const tabId = Number(rawTabId);
      if (Number.isInteger(tabId) && Array.isArray(streams)) {
        store.streamsByTab.set(tabId, [...streams]);
      }
    }

    return store;
  }

  toSnapshot(): StoreSnapshot {
    const streamsByTab: Record<string, CapturedStream[]> = {};
    for (const [tabId, streams] of this.streamsByTab.entries()) {
      if (streams.length > 0) {
        streamsByTab[String(tabId)] = [...streams];
      }
    }

    return {
      armedTabIds: [...this.armedTabs],
      streamsByTab,
    };
  }

  isArmed(tabId: number): boolean {
    return this.armedTabs.has(tabId);
  }

  hasAnyArmedTabs(): boolean {
    return this.armedTabs.size > 0;
  }

  armTab(tabId: number): void {
    this.armedTabs.add(tabId);
  }

  disarmTab(tabId: number): void {
    this.armedTabs.delete(tabId);
  }

  clearTabStreams(tabId: number): void {
    this.streamsByTab.delete(tabId);
  }

  removeTab(tabId: number): void {
    this.armedTabs.delete(tabId);
    this.streamsByTab.delete(tabId);
  }

  recordStream(tabId: number, stream: CapturedStream): boolean {
    if (!this.armedTabs.has(tabId)) {
      return false;
    }

    const existing = this.streamsByTab.get(tabId) ?? [];
    if (existing.some((entry) => entry.url === stream.url)) {
      return false;
    }

    existing.push(stream);
    this.streamsByTab.set(tabId, existing);
    return true;
  }

  getTabState(tabId: number): TabCaptureState {
    return {
      armed: this.armedTabs.has(tabId),
      streams: [...(this.streamsByTab.get(tabId) ?? [])],
    };
  }
}

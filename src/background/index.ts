import {
  extractSafeHeaders,
  getContentTypeHeader,
  isHlsContentType,
  isM3u8Url,
} from "../shared/detection.js";
import { CaptureStore } from "../shared/store.js";
import type {
  PopupRequest,
  PopupResponse,
  RequestHeadersMap,
  StoreSnapshot,
} from "../shared/types.js";

const STORAGE_KEY = "captureState";
const BADGE_ARMED_IDLE_COLOR = "#2563eb";
const BADGE_ARMED_FOUND_COLOR = "#16a34a";
const BADGE_DISARMED_FOUND_COLOR = "#6b7280";

let store = new CaptureStore();
let readyPromise: Promise<void> | null = null;
const pendingHeaders = new Map<string, RequestHeadersMap>();

function ensureReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      try {
        const stored = await browser.storage.session.get(STORAGE_KEY);
        const snapshot = stored[STORAGE_KEY] as StoreSnapshot | undefined;
        store = CaptureStore.fromSnapshot(snapshot);
      } catch {
        store = new CaptureStore();
      }
    })();
  }
  return readyPromise;
}

async function persistStore(): Promise<void> {
  try {
    await browser.storage.session.set({
      [STORAGE_KEY]: store.toSnapshot(),
    });
  } catch {
    // Best-effort session persistence
  }
}

async function updateBadge(tabId: number): Promise<void> {
  const state = store.getTabState(tabId);
  const count = state.streams.length;

  let text = "";
  let color = BADGE_ARMED_IDLE_COLOR;

  if (state.armed) {
    if (count > 0) {
      text = String(count);
      color = BADGE_ARMED_FOUND_COLOR;
    } else {
      text = "ON";
      color = BADGE_ARMED_IDLE_COLOR;
    }
  } else if (count > 0) {
    text = String(count);
    color = BADGE_DISARMED_FOUND_COLOR;
  }

  try {
    await browser.action.setBadgeText({ tabId, text });
    if (text) {
      await browser.action.setBadgeBackgroundColor({ tabId, color });
    }
  } catch {
    // Tab may have closed before badge update completed
  }
}

function notifyPopup(tabId: number): void {
  const state = store.getTabState(tabId);
  void browser.runtime
    .sendMessage({
      type: "tab-state-updated",
      tabId,
      state,
    })
    .catch(() => {
      // Popup is not open; ignore
    });
}

async function recordIfNew(
  tabId: number,
  url: string,
  detectedBy: "url" | "content-type",
  headers: RequestHeadersMap,
): Promise<void> {
  const added = store.recordStream(tabId, {
    url,
    detectedBy,
    capturedAt: Date.now(),
    headers,
  });

  if (!added) {
    return;
  }

  await persistStore();
  await updateBadge(tabId);
  notifyPopup(tabId);
}

// Register webRequest listeners at top-level so Firefox MV3 wakes the event page
// reliably when a tab is armed. Unarmed tabs return immediately with zero work.
browser.webRequest.onSendHeaders.addListener(
  (details) => {
    if (details.tabId < 0) {
      return;
    }

    void (async () => {
      await ensureReady();
      if (!store.isArmed(details.tabId)) {
        return;
      }

      const headers = extractSafeHeaders(details.requestHeaders);
      pendingHeaders.set(details.requestId, headers);

      if (isM3u8Url(details.url)) {
        await recordIfNew(details.tabId, details.url, "url", headers);
      }
    })();
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders"],
);

browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.tabId < 0) {
      return;
    }

    void (async () => {
      await ensureReady();
      if (!store.isArmed(details.tabId)) {
        return;
      }

      const contentType = getContentTypeHeader(details.responseHeaders);
      if (isHlsContentType(contentType)) {
        const headers = pendingHeaders.get(details.requestId) ?? {};
        await recordIfNew(details.tabId, details.url, "content-type", headers);
      }
    })();
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"],
);

browser.webRequest.onCompleted.addListener(
  (details) => {
    pendingHeaders.delete(details.requestId);
  },
  { urls: ["<all_urls>"] },
);

browser.webRequest.onErrorOccurred.addListener(
  (details) => {
    pendingHeaders.delete(details.requestId);
  },
  { urls: ["<all_urls>"] },
);

browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== "loading") {
    return;
  }

  void (async () => {
    await ensureReady();
    const state = store.getTabState(tabId);
    if (!state.armed && state.streams.length === 0) {
      return;
    }

    store.clearTabStreams(tabId);
    await persistStore();
    await updateBadge(tabId);
    notifyPopup(tabId);
  })();
});

browser.tabs.onRemoved.addListener((tabId) => {
  void (async () => {
    await ensureReady();
    store.removeTab(tabId);
    await persistStore();
  })();
});

browser.runtime.onMessage.addListener(
  (message: unknown): Promise<PopupResponse> | undefined => {
    const req = message as PopupRequest | undefined;
    if (!req || typeof req !== "object" || typeof req.type !== "string") {
      return undefined;
    }

    if (
      req.type !== "get-tab-state" &&
      req.type !== "arm-tab" &&
      req.type !== "disarm-tab" &&
      req.type !== "clear-tab"
    ) {
      return undefined;
    }

    return (async (): Promise<PopupResponse> => {
      await ensureReady();

      switch (req.type) {
        case "get-tab-state":
          return { ok: true, state: store.getTabState(req.tabId) };

        case "arm-tab": {
          store.armTab(req.tabId);
          if (req.reload) {
            store.clearTabStreams(req.tabId);
          }
          await persistStore();
          await updateBadge(req.tabId);
          if (req.reload) {
            await browser.tabs.reload(req.tabId);
          }
          return { ok: true, state: store.getTabState(req.tabId) };
        }

        case "disarm-tab": {
          store.disarmTab(req.tabId);
          await persistStore();
          await updateBadge(req.tabId);
          return { ok: true, state: store.getTabState(req.tabId) };
        }

        case "clear-tab": {
          store.clearTabStreams(req.tabId);
          await persistStore();
          await updateBadge(req.tabId);
          return { ok: true, state: store.getTabState(req.tabId) };
        }
      }
    })();
  },
);

import {
  buildFfmpegCommand,
  buildYtDlpCommand,
  formatUrlDisplay,
} from "../shared/commands.js";
import type {
  CapturedStream,
  PopupRequest,
  PopupResponse,
  TabCaptureState,
} from "../shared/types.js";

const statusPill = document.getElementById("status-pill") as HTMLSpanElement;
const btnArm = document.getElementById("btn-arm") as HTMLButtonElement;
const btnArmReload = document.getElementById(
  "btn-arm-reload",
) as HTMLButtonElement;
const btnStop = document.getElementById("btn-stop") as HTMLButtonElement;
const btnClear = document.getElementById("btn-clear") as HTMLButtonElement;
const noticeEl = document.getElementById("notice") as HTMLDivElement;
const emptyStateEl = document.getElementById("empty-state") as HTMLDivElement;
const streamListEl = document.getElementById("stream-list") as HTMLUListElement;

let activeTabId: number | null = null;

function showNotice(message: string | null): void {
  if (!message) {
    noticeEl.hidden = true;
    noticeEl.textContent = "";
    return;
  }
  noticeEl.textContent = message;
  noticeEl.hidden = false;
}

async function sendRequest(request: PopupRequest): Promise<PopupResponse> {
  return (await browser.runtime.sendMessage(request)) as PopupResponse;
}

async function ensureHostPermission(): Promise<boolean> {
  const permission = { origins: ["<all_urls>"] };
  const alreadyGranted = await browser.permissions.contains(permission);
  if (alreadyGranted) {
    return true;
  }
  return browser.permissions.request(permission);
}

async function copyWithFeedback(
  button: HTMLButtonElement,
  text: string,
): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    const original = button.textContent ?? "";
    button.textContent = "Copied!";
    button.classList.add("btn-copied");
    window.setTimeout(() => {
      button.textContent = original;
      button.classList.remove("btn-copied");
    }, 1100);
  } catch {
    showNotice("Could not write to clipboard. Check browser permissions.");
  }
}

function createStreamItem(stream: CapturedStream): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "stream-item";

  const { filename, host } = formatUrlDisplay(stream.url);

  const meta = document.createElement("div");
  meta.className = "stream-meta";

  const nameEl = document.createElement("span");
  nameEl.className = "stream-filename";
  nameEl.textContent = filename;
  nameEl.title = filename;

  const hostEl = document.createElement("span");
  hostEl.className = "stream-host";
  hostEl.textContent = host;

  meta.append(nameEl, hostEl);

  const urlEl = document.createElement("div");
  urlEl.className = "stream-url";
  urlEl.textContent = stream.url;
  urlEl.title = stream.url;

  const actions = document.createElement("div");
  actions.className = "stream-actions";

  const copyUrlBtn = document.createElement("button");
  copyUrlBtn.type = "button";
  copyUrlBtn.className = "btn btn-primary btn-sm";
  copyUrlBtn.textContent = "Copy URL";
  copyUrlBtn.addEventListener("click", () => {
    void copyWithFeedback(copyUrlBtn, stream.url);
  });

  const copyYtDlpBtn = document.createElement("button");
  copyYtDlpBtn.type = "button";
  copyYtDlpBtn.className = "btn btn-secondary btn-sm";
  copyYtDlpBtn.textContent = "yt-dlp";
  copyYtDlpBtn.title = "Copy yt-dlp command with captured headers";
  copyYtDlpBtn.addEventListener("click", () => {
    void copyWithFeedback(
      copyYtDlpBtn,
      buildYtDlpCommand(stream.url, stream.headers),
    );
  });

  const copyFfmpegBtn = document.createElement("button");
  copyFfmpegBtn.type = "button";
  copyFfmpegBtn.className = "btn btn-secondary btn-sm";
  copyFfmpegBtn.textContent = "ffmpeg";
  copyFfmpegBtn.title = "Copy ffmpeg command with captured headers";
  copyFfmpegBtn.addEventListener("click", () => {
    void copyWithFeedback(
      copyFfmpegBtn,
      buildFfmpegCommand(stream.url, stream.headers),
    );
  });

  actions.append(copyUrlBtn, copyYtDlpBtn, copyFfmpegBtn);
  li.append(meta, urlEl, actions);
  return li;
}

function renderState(state: TabCaptureState): void {
  if (state.armed) {
    statusPill.textContent = "Capturing";
    statusPill.className = "pill pill-armed";
    btnArm.hidden = true;
    btnArmReload.hidden = true;
    btnStop.hidden = false;
  } else {
    statusPill.textContent = "Idle";
    statusPill.className = "pill pill-idle";
    btnArm.hidden = false;
    btnArmReload.hidden = false;
    btnStop.hidden = true;
  }

  btnClear.hidden = state.streams.length === 0;

  if (state.streams.length === 0) {
    streamListEl.hidden = true;
    streamListEl.replaceChildren();
    emptyStateEl.hidden = false;
    emptyStateEl.textContent = state.armed
      ? "Listening for .m3u8 requests on this tab. Play the video or reload to capture streams."
      : "Not capturing on this tab. Click Start capturing or Start & reload to listen for .m3u8 streams.";
    return;
  }

  emptyStateEl.hidden = true;
  streamListEl.hidden = false;
  streamListEl.replaceChildren(...state.streams.map(createStreamItem));
}

async function handleArm(reload: boolean): Promise<void> {
  if (activeTabId === null) {
    return;
  }
  showNotice(null);

  const granted = await ensureHostPermission();
  if (!granted) {
    showNotice(
      "Host permission is required so Firefox lets m3u8-extractor observe .m3u8 requests from third-party video CDNs.",
    );
    return;
  }

  const response = await sendRequest({
    type: "arm-tab",
    tabId: activeTabId,
    reload,
  });

  if (response.ok && response.state) {
    renderState(response.state);
  }
}

btnArm.addEventListener("click", () => {
  void handleArm(false);
});

btnArmReload.addEventListener("click", () => {
  void handleArm(true);
});

btnStop.addEventListener("click", () => {
  if (activeTabId === null) {
    return;
  }
  void (async () => {
    const response = await sendRequest({
      type: "disarm-tab",
      tabId: activeTabId,
    });
    if (response.ok && response.state) {
      renderState(response.state);
    }
  })();
});

btnClear.addEventListener("click", () => {
  if (activeTabId === null) {
    return;
  }
  void (async () => {
    const response = await sendRequest({
      type: "clear-tab",
      tabId: activeTabId,
    });
    if (response.ok && response.state) {
      renderState(response.state);
    }
  })();
});

browser.runtime.onMessage.addListener((message: unknown) => {
  const msg = message as
    | { type?: string; tabId?: number; state?: TabCaptureState }
    | undefined;
  if (
    msg?.type === "tab-state-updated" &&
    msg.tabId === activeTabId &&
    msg.state
  ) {
    renderState(msg.state);
  }
});

async function init(): Promise<void> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tabId = tabs[0]?.id;

  if (typeof tabId !== "number") {
    btnArm.disabled = true;
    btnArmReload.disabled = true;
    showNotice("No active tab available.");
    return;
  }

  activeTabId = tabId;
  const response = await sendRequest({ type: "get-tab-state", tabId });
  if (response.ok && response.state) {
    renderState(response.state);
  }
}

void init();

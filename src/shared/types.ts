export interface RequestHeadersMap {
  referer?: string;
  origin?: string;
  userAgent?: string;
}

export interface CapturedStream {
  url: string;
  detectedBy: "url" | "content-type";
  capturedAt: number;
  headers: RequestHeadersMap;
}

export interface TabCaptureState {
  armed: boolean;
  streams: CapturedStream[];
}

export interface StoreSnapshot {
  armedTabIds: number[];
  streamsByTab: Record<string, CapturedStream[]>;
}

export type PopupRequest =
  | { type: "get-tab-state"; tabId: number }
  | { type: "arm-tab"; tabId: number; reload: boolean }
  | { type: "disarm-tab"; tabId: number }
  | { type: "clear-tab"; tabId: number };

export interface PopupResponse {
  ok: boolean;
  state?: TabCaptureState;
  error?: string;
}

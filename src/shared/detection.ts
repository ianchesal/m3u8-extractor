import type { RequestHeadersMap } from "./types.js";

const HLS_CONTENT_TYPES = new Set([
  "application/vnd.apple.mpegurl",
  "application/x-mpegurl",
  "audio/mpegurl",
  "audio/x-mpegurl",
]);

export interface HttpHeader {
  name: string;
  value?: string;
}

export function isM3u8Url(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  return /\.m3u8$/i.test(parsed.pathname);
}

export function isHlsContentType(contentType: string | undefined): boolean {
  if (!contentType) {
    return false;
  }
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  return HLS_CONTENT_TYPES.has(mime);
}

export function getContentTypeHeader(
  headers: HttpHeader[] | undefined,
): string | undefined {
  if (!headers) {
    return undefined;
  }
  const match = headers.find((h) => h.name.toLowerCase() === "content-type");
  return match?.value;
}

export function extractSafeHeaders(
  headers: HttpHeader[] | undefined,
): RequestHeadersMap {
  const result: RequestHeadersMap = {};
  if (!headers) {
    return result;
  }

  for (const header of headers) {
    const value = header.value?.trim();
    if (!value) {
      continue;
    }

    switch (header.name.toLowerCase()) {
      case "referer":
        result.referer = value;
        break;
      case "origin":
        result.origin = value;
        break;
      case "user-agent":
        result.userAgent = value;
        break;
      default:
        break;
    }
  }

  return result;
}

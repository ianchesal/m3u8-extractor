import type { RequestHeadersMap } from "./types.js";

function sanitizeValue(value: string): string {
  return value.replace(/[\r\n]/g, "");
}

export function shellQuote(value: string): string {
  const clean = sanitizeValue(value);
  return `'${clean.replace(/'/g, "'\\''")}'`;
}

export function buildYtDlpCommand(
  url: string,
  headers: RequestHeadersMap,
): string {
  const parts = ["yt-dlp"];

  if (headers.referer) {
    parts.push("--add-header", shellQuote(`Referer: ${headers.referer}`));
  }
  if (headers.origin) {
    parts.push("--add-header", shellQuote(`Origin: ${headers.origin}`));
  }
  if (headers.userAgent) {
    parts.push("--user-agent", shellQuote(headers.userAgent));
  }

  parts.push(shellQuote(url));
  return parts.join(" ");
}

export function buildFfmpegCommand(
  url: string,
  headers: RequestHeadersMap,
): string {
  const parts = ["ffmpeg"];

  if (headers.userAgent) {
    parts.push("-user_agent", shellQuote(headers.userAgent));
  }

  const extraHeaders: string[] = [];
  if (headers.referer) {
    extraHeaders.push(`Referer: ${sanitizeValue(headers.referer)}`);
  }
  if (headers.origin) {
    extraHeaders.push(`Origin: ${sanitizeValue(headers.origin)}`);
  }

  if (extraHeaders.length > 0) {
    parts.push("-headers", shellQuote(`${extraHeaders.join("\\r\\n")}\\r\\n`));
  }

  parts.push("-i", shellQuote(url), "-c", "copy", "output.mp4");
  return parts.join(" ");
}

export function formatUrlDisplay(rawUrl: string): {
  filename: string;
  host: string;
} {
  try {
    const parsed = new URL(rawUrl);
    const segments = parsed.pathname.split("/").filter(Boolean);
    const filename = segments.at(-1) ?? "/";
    return {
      filename,
      host: parsed.host,
    };
  } catch {
    return {
      filename: rawUrl,
      host: "",
    };
  }
}

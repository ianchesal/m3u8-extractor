import { describe, expect, it } from "vitest";
import {
  buildFfmpegCommand,
  buildYtDlpCommand,
  formatUrlDisplay,
  shellQuote,
} from "../src/shared/commands.js";

describe("shellQuote", () => {
  it("wraps strings in single quotes", () => {
    expect(shellQuote("https://cdn.example.com/master.m3u8?a=1&b=2")).toBe(
      "'https://cdn.example.com/master.m3u8?a=1&b=2'",
    );
  });

  it("escapes embedded single quotes safely for POSIX shells", () => {
    expect(shellQuote("it's a test")).toBe("'it'\\''s a test'");
  });

  it("strips CR and LF characters to prevent command injection", () => {
    expect(shellQuote("https://example.com/a\r\nrm -rf /")).toBe(
      "'https://example.com/arm -rf /'",
    );
  });
});

describe("buildYtDlpCommand", () => {
  it("builds a minimal command when no headers are present", () => {
    expect(
      buildYtDlpCommand("https://cdn.example.com/master.m3u8", {}),
    ).toBe("yt-dlp 'https://cdn.example.com/master.m3u8'");
  });

  it("includes Referer, Origin, and User-Agent when present", () => {
    expect(
      buildYtDlpCommand("https://cdn.example.com/master.m3u8?t=1", {
        referer: "https://site.example.com/video",
        origin: "https://site.example.com",
        userAgent: "Mozilla/5.0 Firefox/135.0",
      }),
    ).toBe(
      "yt-dlp --add-header 'Referer: https://site.example.com/video' --add-header 'Origin: https://site.example.com' --user-agent 'Mozilla/5.0 Firefox/135.0' 'https://cdn.example.com/master.m3u8?t=1'",
    );
  });
});

describe("buildFfmpegCommand", () => {
  it("builds a minimal stream-copy command when no headers are present", () => {
    expect(
      buildFfmpegCommand("https://cdn.example.com/master.m3u8", {}),
    ).toBe(
      "ffmpeg -i 'https://cdn.example.com/master.m3u8' -c copy output.mp4",
    );
  });

  it("includes -headers and -user_agent when present", () => {
    expect(
      buildFfmpegCommand("https://cdn.example.com/master.m3u8", {
        referer: "https://site.example.com/video",
        origin: "https://site.example.com",
        userAgent: "Mozilla/5.0 Firefox/135.0",
      }),
    ).toBe(
      "ffmpeg -user_agent 'Mozilla/5.0 Firefox/135.0' -headers 'Referer: https://site.example.com/video\\r\\nOrigin: https://site.example.com\\r\\n' -i 'https://cdn.example.com/master.m3u8' -c copy output.mp4",
    );
  });
});

describe("formatUrlDisplay", () => {
  it("extracts filename and host cleanly", () => {
    expect(
      formatUrlDisplay("https://cdn.example.com/path/to/master.m3u8?token=xyz"),
    ).toEqual({
      filename: "master.m3u8",
      host: "cdn.example.com",
    });
  });

  it("falls back gracefully on root path or invalid URL", () => {
    expect(formatUrlDisplay("https://cdn.example.com/")).toEqual({
      filename: "/",
      host: "cdn.example.com",
    });
    expect(formatUrlDisplay("not-a-url")).toEqual({
      filename: "not-a-url",
      host: "",
    });
  });
});

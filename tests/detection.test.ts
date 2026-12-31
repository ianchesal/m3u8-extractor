import { describe, expect, it } from "vitest";
import {
  extractSafeHeaders,
  getContentTypeHeader,
  isHlsContentType,
  isM3u8Url,
} from "../src/shared/detection.js";

describe("isM3u8Url", () => {
  it("matches standard .m3u8 URLs", () => {
    expect(isM3u8Url("https://cdn.example.com/live/master.m3u8")).toBe(true);
    expect(isM3u8Url("https://cdn.example.com/live/MASTER.M3U8")).toBe(true);
  });

  it("matches .m3u8 URLs with query strings and fragments", () => {
    expect(
      isM3u8Url("https://cdn.example.com/v1/index.m3u8?token=abc123&exp=999"),
    ).toBe(true);
    expect(isM3u8Url("https://cdn.example.com/v1/index.m3u8#section")).toBe(
      true,
    );
  });

  it("does not match non-m3u8 URLs or segments", () => {
    expect(isM3u8Url("https://cdn.example.com/live/seg001.ts")).toBe(false);
    expect(isM3u8Url("https://cdn.example.com/live/video.mp4")).toBe(false);
    expect(isM3u8Url("https://example.com/docs/m3u8-guide")).toBe(false);
    expect(isM3u8Url("https://example.com/search?q=master.m3u8")).toBe(false);
  });

  it("returns false for invalid or non-http URLs", () => {
    expect(isM3u8Url("not a url")).toBe(false);
    expect(isM3u8Url("about:blank")).toBe(false);
    expect(isM3u8Url("moz-extension://abc/master.m3u8")).toBe(false);
  });
});

describe("isHlsContentType", () => {
  it("matches standard HLS MIME types case-insensitively with parameters", () => {
    expect(isHlsContentType("application/vnd.apple.mpegurl")).toBe(true);
    expect(
      isHlsContentType("Application/VND.Apple.MPEGURL; charset=utf-8"),
    ).toBe(true);
    expect(isHlsContentType("application/x-mpegurl")).toBe(true);
    expect(isHlsContentType("audio/mpegurl")).toBe(true);
    expect(isHlsContentType("audio/x-mpegurl; charset=UTF-8")).toBe(true);
  });

  it("rejects non-HLS MIME types and empty values", () => {
    expect(isHlsContentType("video/mp2t")).toBe(false);
    expect(isHlsContentType("application/json")).toBe(false);
    expect(isHlsContentType("text/html; charset=utf-8")).toBe(false);
    expect(isHlsContentType(undefined)).toBe(false);
    expect(isHlsContentType("")).toBe(false);
  });
});

describe("getContentTypeHeader", () => {
  it("finds Content-Type case-insensitively", () => {
    expect(
      getContentTypeHeader([
        { name: "Cache-Control", value: "no-cache" },
        { name: "content-type", value: "application/vnd.apple.mpegurl" },
      ]),
    ).toBe("application/vnd.apple.mpegurl");
  });

  it("returns undefined when absent", () => {
    expect(getContentTypeHeader([{ name: "Server", value: "nginx" }])).toBe(
      undefined,
    );
    expect(getContentTypeHeader(undefined)).toBe(undefined);
  });
});

describe("extractSafeHeaders", () => {
  it("extracts Referer, Origin, and User-Agent case-insensitively", () => {
    const result = extractSafeHeaders([
      { name: "referer", value: "https://player.example.com/watch/1" },
      { name: "Origin", value: "https://player.example.com" },
      { name: "USER-AGENT", value: "Mozilla/5.0 Firefox/135.0" },
    ]);

    expect(result).toEqual({
      referer: "https://player.example.com/watch/1",
      origin: "https://player.example.com",
      userAgent: "Mozilla/5.0 Firefox/135.0",
    });
  });

  it("excludes Cookie, Authorization, and other sensitive headers", () => {
    const result = extractSafeHeaders([
      { name: "Cookie", value: "session=secret" },
      { name: "Authorization", value: "Bearer topsecret" },
      { name: "Referer", value: "https://example.com/" },
    ]);

    expect(result).toEqual({
      referer: "https://example.com/",
    });
  });

  it("returns an empty object when no headers are provided", () => {
    expect(extractSafeHeaders(undefined)).toEqual({});
    expect(extractSafeHeaders([])).toEqual({});
  });
});

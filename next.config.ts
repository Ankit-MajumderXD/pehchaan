import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Content Security Policy.
// - script-src 'unsafe-inline': the pages are prerendered statically, so Next.js's inline bootstrap scripts
//   cannot carry per-request nonces. Pehchaan has no HTML-injection sinks (user text is always rendered as
//   text; see src/lib/privacy.test.ts), which is what this relaxation would otherwise expose.
// - 'wasm-unsafe-eval': compiling the on-device WebAssembly engines (whisper.cpp, tesseract). No JS eval in
//   production ('unsafe-eval' is added only in development, where React needs it).
// - worker-src: the engines' own worker files under /vendor (same origin); blob: for emscripten's fallback.
// - connect-src: only the user-initiated downloads: the Whisper model (Hugging Face, which redirects to
//   *.hf.co) and OCR language data (jsDelivr). No user content is ever sent to these hosts.
// - img-src/media-src blob: and data: for local previews (screenshots, uploaded media, the pairing QR code).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://cdn.jsdelivr.net",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Cross-origin isolation (COOP + COEP) lets the browser use SharedArrayBuffer, which local Whisper
  // (whisper.cpp WebAssembly threads) needs. Site-wide, so isolation holds after client-side navigation.
  // Pehchaan embeds no third-party frames or scripts; models and OCR language data are fetched with CORS.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Microphone (Call Coach), camera (Media Check) and fullscreen (Demo Lab) for this site only; nothing else.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), fullscreen=(self), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

import type { MetadataRoute } from "next";

// Installable app manifest. share_target lets an installed Pehchaan appear in the phone's share sheet,
// so a forwarded message can be sent straight to the Message Check (Android/Chrome when installed).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pehchaan",
    short_name: "Pehchaan",
    description: "A calm companion for suspicious calls and messages.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f3ea",
    theme_color: "#f7f3ea",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
    share_target: {
      action: "/message-check",
      method: "GET",
      enctype: "application/x-www-form-urlencoded",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}

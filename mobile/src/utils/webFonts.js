// ===============================
// File: src/utils/webFonts.js
// ===============================
import { Platform } from "react-native";

export function injectWebFontsOnce() {
  if (Platform.OS !== "web") return;
  if (typeof document === "undefined") return;

  const href =
    "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Rajdhani:wght@300;400;500;600;700&display=swap";

  if (document.querySelector('link[href*="fonts.googleapis.com"][href*="Orbitron"]')) return;

  const link = document.createElement("link");
  link.href = href;
  link.rel = "stylesheet";
  document.head.appendChild(link);
}


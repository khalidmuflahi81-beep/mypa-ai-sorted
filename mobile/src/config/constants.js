// ===============================
// File: src/config/constants.js
// ===============================
export const BACKEND_BASE =
  process.env.EXPO_PUBLIC_API_BASE ?? "http://localhost:3000";

export const BACKEND_URL = `${BACKEND_BASE}/voice`;

export const VOICES = ["nova", "alloy", "shimmer"];
export const ALLOWED_VOICES = ["nova", "alloy", "shimmer"];

export const LANG_MODES = [
  { key: "auto", label: "Auto" },
  { key: "en", label: "English" },
  { key: "ar", label: "Arabic" },
];

export const STORAGE_KEY = "mypa_settings";
export const NOTES_STORAGE_KEY = "mypa_notes";
export const TASKS_STORAGE_KEY = "mypa_tasks";

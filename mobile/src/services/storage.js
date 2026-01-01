// ===============================
// File: src/services/storage.js
// ===============================
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ALLOWED_VOICES, STORAGE_KEY } from "../config/constants";

export async function loadSettings() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  const s = raw ? JSON.parse(raw) : { voice: "nova", langMode: "auto" };

  if (!ALLOWED_VOICES.includes(s.voice)) {
    s.voice = "nova";
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  }

  return s;
}

export async function saveSettings(s) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

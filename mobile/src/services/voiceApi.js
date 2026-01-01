// mobile/src/services/voiceApi.js
import { BACKEND_URL } from "../config/constants";

export async function sendAudio(uri, settings, token) {
  const form = new FormData();
  form.append("audio", { uri, name: "voice.m4a", type: "audio/m4a" });
  form.append("voice", settings.voice);
  form.append("langMode", settings.langMode);

  const res = await fetch(BACKEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`POST /voice failed: ${res.status} ${JSON.stringify(data)}`);

  return data; // { jobId }
}

export async function pollJob(jobId, token) {
  const url = BACKEND_URL.replace("/voice", `/job/${jobId}`);

  for (let i = 0; i < 120; i++) {
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const d = await r.json().catch(() => ({}));

    if (!r.ok) throw new Error(`GET /job failed: ${r.status} ${JSON.stringify(d)}`);
    if (d.status === "done") return d;
    if (d.status === "error") throw new Error(d.error || "job error");

    await new Promise((rr) => setTimeout(rr, 1000));
  }

  throw new Error("Timeout");
}


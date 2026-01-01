import express from "express";
import "dotenv/config";
import cors from "cors";
import multer from "multer";
import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { execFile } from "child_process";
import { promisify } from "util";

import authRouter from "./authRoutes.js";
import { requireAuth } from "./authMiddleware.js";
import googleRoutes from "./googleRoutes.js";

import {
  getTodayEvents,
  getUpcomingEvents,
  createCalendarEvent,
  updateCalendarEvent,
} from "./calendar.js";

import {
  loadUserMemory,
  appendToUserMemory,
  clearUserMemory,
  getLastEvent,
  setLastEvent,
} from "./memoryStore.js";



console.log("starting MyPA backend...");

// -----------------------
// Helpers
// -----------------------
async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry(fn, { retries = 5, baseDelayMs = 1000 } = {}) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn(i);
    } catch (err) {
      lastErr = err;

      const code = err?.cause?.code || err?.code;
      const msg = String(err?.message || err);

      const retryable =
        code === "ECONNRESET" ||
        code === "ETIMEDOUT" ||
        code === "ECONNREFUSED" ||
        code === "ERR_HTTP2_STREAM_ERROR" ||
        msg.includes("Connection error") ||
        msg.includes("fetch failed") ||
        msg.includes("network") ||
        msg.includes("stream") ||
        msg.includes("reset");

      if (!retryable || i === retries) {
        console.error(`Final error after ${i} retries:`, code, msg);
        throw err;
      }

      const delay = baseDelayMs * Math.pow(2, i);
      console.log(
        `Retrying (${code})... attempt ${i + 1}/${retries + 1} in ${delay}ms`
      );
      await sleep(delay);
    }
  }
  throw lastErr;
}

async function trimSilence(inputPath, outputPath) {
  const execFileAsync = promisify(execFile);
  const { size } = fs.statSync(inputPath);

  // skip tiny clips
  if (size < 20_000) return inputPath;
  if (size < 120_000) return inputPath;

  try {
    await execFileAsync("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      inputPath,
      "-vn",
      "-af",
      "silenceremove=stop_periods=1:stop_duration=0.6:stop_threshold=-55dB",
      "-preset",
      "ultrafast",
      "-y",
      outputPath,
    ]);
    return outputPath;
  } catch (err) {
    console.error("Error trimming silence:", err.message);
    return inputPath;
  }
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function nextQuarterHourLocal() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 10); // at least 10 min from now

  const m = d.getMinutes();
  const nextQ = Math.ceil(m / 15) * 15;
  d.setMinutes(nextQ);

  return {
    date: d.toISOString().slice(0, 10),
    time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  };
}

function toFriendlyTimeHHMM(time24) {
  const [hh, mm] = String(time24).split(":");
  const h = parseInt(hh, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${mm} ${ampm}`;
}

function detectLangFromText(text) {
  const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  return arabicRegex.test(text) ? "ar" : "en";
}

async function createEventForUserMaybe(userId, eventPayload) {
  // Support both function signatures:
  // createCalendarEvent({..}) OR createCalendarEvent(userId, {..})
  if (typeof createCalendarEvent !== "function") {
    throw new Error("createCalendarEvent is not a function");
  }
  if (createCalendarEvent.length >= 2) {
    return await createCalendarEvent(userId, eventPayload);
  }
  return await createCalendarEvent(eventPayload);
}

// -----------------------
// Express setup
// -----------------------
const app = express();
app.set("trust proxy", true);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/auth", authRouter);
app.use("/google", googleRoutes);

// -----------------------
// Directories
// -----------------------
const uploadDir = "uploads";
const audioDir = "audio";

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });

const upload = multer({ dest: uploadDir });

// -----------------------
// OpenAI
// -----------------------
console.log("=== STARTUP DEBUG ===");
console.log("Node env:", process.env.NODE_ENV);
console.log("OpenAI key exists:", !!process.env.OPENAI_API_KEY);
console.log(
  "OpenAI key length:",
  process.env.OPENAI_API_KEY ? process.env.OPENAI_API_KEY.length : 0
);

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// -----------------------
// Jobs (store per-user)
// -----------------------
const jobs = new Map();
// jobId -> { userId, status, transcript, reply, audioUrl, error, fileInfo }

// -----------------------
// Routes
// -----------------------
app.get("/", (req, res) => {
  res.json({
    status: "OK",
    hasKey: !!process.env.OPENAI_API_KEY,
    keyLength: process.env.OPENAI_API_KEY
      ? process.env.OPENAI_API_KEY.length
      : 0,
  });
});

// ✅ memory clear (FIXED - was inside /job before)
app.post("/memory/clear", requireAuth, (req, res) => {
  clearUserMemory(req.user.id);
  res.json({ success: true });
});

// Serve audio files
app.use("/audio", express.static(audioDir));

// ✅ protect job polling, and ensure job belongs to user
app.get("/job/:id", requireAuth, (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "job not found" });
  if (job.userId !== req.user.id)
    return res.status(403).json({ error: "forbidden" });

  const host = req.get("host");
  const proto = req.headers["x-forwarded-proto"]?.toString() || "http";

  let audioUrl = null;
  if (job.audioUrl) audioUrl = `${proto}://${host}${job.audioUrl}`;

  res.json({
    status: job.status,
    transcript: job.transcript,
    reply: job.reply,
    audioUrl,
    error: job.error ?? null,
  });
});

// ✅ Voice endpoint (auth required)
app.post("/voice", requireAuth, upload.single("audio"), async (req, res) => {
  const langMode = String(req.body?.langMode || "auto").toLowerCase();
  const voice = String(req.body?.voice || "auto").toLowerCase();

  if (!req.file) return res.status(400).json({ error: "No audio uploaded" });

  const jobId = crypto.randomUUID();
  const fileInfo = {
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    path: req.file.path,
  };

  console.log("Audio file received:", fileInfo);

  // IMPORTANT: bind job to this user
  jobs.set(jobId, { userId: req.user.id, status: "queued", fileInfo });

  // Respond immediately
  res.json({ jobId });

  // Background work
  (async () => {
    let filePath = req.file.path;
    let trimmedPath = null;

    try {
      jobs.set(jobId, { ...jobs.get(jobId), status: "processing" });

      // Determine extension
      const mimeToExt = {
        "audio/mpeg": "mp3",
        "audio/mp4": "m4a",
        "audio/wav": "wav",
        "audio/webm": "webm",
        "audio/ogg": "ogg",
        "audio/flac": "flac",
        "audio/x-m4a": "m4a",
      };

      const ext =
        mimeToExt[fileInfo.mimeType] ||
        fileInfo.originalName.split(".").pop() ||
        "m4a";

      const renamedPath = `${filePath}.${ext}`;
      if (!filePath.endsWith(`.${ext}`)) {
        fs.renameSync(filePath, renamedPath);
        filePath = renamedPath;
      }

      // Trim silence (skip for webm/ogg)
      const skipTrim =
        fileInfo.mimeType.includes("webm") || fileInfo.mimeType.includes("ogg");

      let finalAudioPath = filePath;
      if (!skipTrim) {
        trimmedPath = `${filePath}.trimmed.${ext}`;
        finalAudioPath = await trimSilence(filePath, trimmedPath);
      }

      // 1) Transcribe
      const transcription = await withRetry(async (attempt) => {
        console.log(`Whisper attempt ${attempt + 1}`);
        return await openai.audio.transcriptions.create({
          file: fs.createReadStream(finalAudioPath),
          model: "whisper-1",
        });
      });

      const transcript = transcription.text || "";
      console.log("TRANSCRIPT:", transcript);

      // Language output selection
      let outLang = "en";
      if (langMode === "en") outLang = "en";
      else if (langMode === "ar") outLang = "ar";
      else outLang = detectLangFromText(transcript);

      const todayISO = new Date().toISOString().split("T")[0];

      // 2) Build prompt + memory
      const systemPrompt =
        outLang === "ar"
          ? `
أنت MyPA، مساعد شخصي عملي.
ركز على التنفيذ وتجنّب تغيير الموضوع.
إذا ذكر المستخدم موعدًا أو نية جدولة، حاول جدولة ذلك فورًا بدون أسئلة إضافية.
`
          : `
You are MyPA, a practical personal assistant.
Today's date is: ${todayISO}

Be consistent and do NOT jump topics.
If the user intends to schedule/add/create a calendar event, do it without asking follow-up questions.
If details are missing:
- Title: infer a short title from what they said.
- Date: default to today.
- Time: default to the next 15-minute slot at least 10 minutes from now.
- Duration: default 60.
`;

      const userId = req.user.id;
        // -----------------------
        // Quick rename handler (no GPT)
        // -----------------------
        {
          const text = (transcript || "").trim();

          // "name it meeting", "call it meeting", "rename it to meeting"
          const renameMatch = text.match(/^(name it|call it|rename (it|that)( to)?)\s+(.+)$/i);

          if (renameMatch) {
            const newTitle = renameMatch[4].trim();
            const last = getLastEvent(userId);

            // only allow renaming shortly after creation
            const withinMs = 5 * 60 * 1000; // 5 minutes

            if (last?.eventId && Date.now() - last.createdAt < withinMs) {
              await updateCalendarEvent(userId, last.eventId, { summary: newTitle });

              const replyText =
                outLang === "ar"
                  ? `تم تغيير اسم الموعد إلى "${newTitle}".`
                  : `Done — I renamed it to "${newTitle}".`;

              appendToUserMemory(
                userId,
                [
                  { role: "user", content: transcript },
                  { role: "assistant", content: replyText },
                ],
                { maxMessages: 12 }
              );

              jobs.set(jobId, {
                ...jobs.get(jobId),
                status: "speaking",
                transcript,
                reply: replyText,
              });

              // TTS (reuse your existing voice choice logic)
              const validVoices = ["nova", "alloy", "shimmer"];
              let voiceChoice;
              if (voice === "auto") voiceChoice = outLang === "ar" ? "nova" : "alloy";
              else if (validVoices.includes(voice)) voiceChoice = voice;
              else voiceChoice = "nova";

              const audioFilename = `${jobId}.mp3`;
              const audioPath = `${audioDir}/${audioFilename}`;

              const speechStream = await withRetry(async () => {
                return await openai.audio.speech.create({
                  model: "tts-1",
                  voice: voiceChoice,
                  input: replyText,
                });
              });

              const buffer = await speechStream.arrayBuffer();
              fs.writeFileSync(audioPath, Buffer.from(buffer));

              jobs.set(jobId, {
                ...jobs.get(jobId),
                status: "done",
                transcript,
                reply: replyText,
                audioUrl: `/audio/${audioFilename}`,
              });

              return; // ✅ IMPORTANT: stop so GPT doesn't create a new event
            }
          }
        }

      const mem = loadUserMemory(userId);
      const history = Array.isArray(mem.messages) ? mem.messages : [];

      // Keep memory small + relevant
      const messages = [
        { role: "system", content: systemPrompt },
        ...history.slice(-12),
        { role: "user", content: transcript },
      ];

      // 3) Tool definition for calendar (NO messy JSON parsing)
      const tools = [
        {
          type: "function",
          function: {
            name: "create_event",
            description:
              "Create a calendar event for the user. Use defaults if anything is missing; do not ask follow-up questions.",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string" },
                date: { type: "string", description: "YYYY-MM-DD" },
                time: { type: "string", description: "HH:MM 24-hour" },
                duration: { type: "number", description: "minutes" },
                description: { type: "string" },
                location: { type: "string" },
                assumed: { type: "boolean" },
              },
              required: ["title", "date", "time", "duration"],
              additionalProperties: false,
            },
          },
        },
      ];

      // 4) Ask model (low temp to reduce topic switching)
      const chat = await withRetry(async (attempt) => {
        console.log(`GPT attempt ${attempt + 1}`);
        return await openai.chat.completions.create({
          model: "gpt-4o",
          messages,
          tools,
          tool_choice: "auto",
          temperature: 0.2,
        });
      });

      const msg = chat.choices?.[0]?.message;
      let replyText = msg?.content || "";

      // 5) If tool call happened → execute it (with defaults server-side too)
      const toolCall = msg?.tool_calls?.[0];
      if (toolCall?.function?.name === "create_event") {
        let args = {};
        try {
          args = JSON.parse(toolCall.function.arguments || "{}");
        } catch {
          args = {};
        }

        const fallback = nextQuarterHourLocal();

        const title =
          (args.title || "").trim() ||
          (transcript || "").trim().slice(0, 40) ||
          "New event";

        const date = args.date || fallback.date;
        const time = args.time || fallback.time;
        const duration = Number(args.duration) || 60;

        // validate time HH:MM
        if (!/^\d{2}:\d{2}$/.test(time)) {
          throw new Error(`Time must be HH:MM (24h). Got: ${time}`);
        }

        const startDateTime = new Date(`${date}T${time}:00`);
        if (Number.isNaN(startDateTime.getTime())) {
          throw new Error("Invalid date/time for calendar event.");
        }

        const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

          const created = await createEventForUserMaybe(userId, {
            title,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            description: args.description || "",
            location: args.location || "",
          });

          setLastEvent(userId, { eventId: created?.id, createdAt: Date.now() });


        const friendlyTime = toFriendlyTimeHHMM(time);

        const assumed =
          !args.title || !args.date || !args.time || !args.duration;

        replyText =
          outLang === "ar"
            ? `تمت إضافة "${title}" إلى التقويم.`
            : assumed
            ? `Done — I added "${title}" for ${date} at ${friendlyTime}. If you meant a different time/date, tell me and I’ll adjust it.`
            : `Done! I've added "${title}" to your calendar for ${date} at ${friendlyTime}.`;
      }

      // 6) Save memory (store final reply text)
      appendToUserMemory(
        userId,
        [
          { role: "user", content: transcript },
          { role: "assistant", content: replyText },
        ],
        { maxMessages: 12 }
      );

      // 7) Update job so UI can show text immediately
      jobs.set(jobId, {
        ...jobs.get(jobId),
        status: "speaking",
        transcript,
        reply: replyText,
      });

      // 8) TTS
      const validVoices = ["nova", "alloy", "shimmer"];
      let voiceChoice;
      if (voice === "auto") voiceChoice = outLang === "ar" ? "nova" : "alloy";
      else if (validVoices.includes(voice)) voiceChoice = voice;
      else voiceChoice = "nova";

      const audioFilename = `${jobId}.mp3`;
      const audioPath = `${audioDir}/${audioFilename}`;

      const speechStream = await withRetry(async () => {
        return await openai.audio.speech.create({
          model: "tts-1",
          voice: voiceChoice,
          input: replyText,
        });
      });

      const buffer = await speechStream.arrayBuffer();
      fs.writeFileSync(audioPath, Buffer.from(buffer));

      jobs.set(jobId, {
        ...jobs.get(jobId),
        status: "done",
        transcript,
        reply: replyText,
        audioUrl: `/audio/${audioFilename}`,
      });
    } catch (err) {
      console.error("=== ERROR processing voice ===");
      console.error("Message:", err?.message || err);

      jobs.set(jobId, {
        ...jobs.get(jobId),
        status: "error",
        error: String(err?.message || err),
      });
    } finally {
      try {
        if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {}
      try {
        if (trimmedPath && fs.existsSync(trimmedPath)) fs.unlinkSync(trimmedPath);
      } catch {}
    }
  })();
});

// Calendar API endpoints (auth)
app.get("/calendar/today", requireAuth, async (req, res) => {
  try {
    const events = await getTodayEvents(req.user.id);
    res.json({ success: true, events });
  } catch (err) {
    console.error("Calendar error:", err.message);
    res.json({ success: false, error: err.message, connected: false });
  }
});

app.get("/calendar/upcoming", requireAuth, async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10) || 7;
    const events = await getUpcomingEvents(req.user.id, days);
    res.json({ success: true, events });
  } catch (err) {
    console.error("Calendar error:", err.message);
    res.json({ success: false, error: err.message, connected: false });
  }
});

// Start server
const PORT = 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log("MyPA Backend running on port", PORT);
});


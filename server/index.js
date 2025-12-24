import React, { useState } from "react";
import LoginScreen from "./LoginScreen";
import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { execFile } from "child_process";
import { promisify } from "util";
import {
  getTodayEvents,
  getUpcomingEvents,
  createCalendarEvent,
} from "./calendar.js";

console.log("starting MyPA backend...");

// Helper functions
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
        `Retrying (${code})... attempt ${i + 1}/${retries + 1} in ${delay}ms`,
      );
      await sleep(delay);
    }
  }

  throw lastErr;
}

// Voice Activity Detection: trim silence from end of audio
async function trimSilence(inputPath, outputPath) {
  const execFileAsync = promisify(execFile);
  console.log(`Trimming silence from: ${inputPath}`);
  // ffmpeg silenceremove: detect silence at -50dB, minimum 1 second duration
  // remove_silence=1: remove silence from end
  const { size } = fs.statSync(inputPath);
  if (size < 20_000) return inputPath; // tiny clips: don't trim
  try {
    await execFileAsync("ffmpeg", [
      "-i",
      inputPath,
      "-af",
      "silenceremove=stop_periods=1:stop_duration=1.2:stop_threshold=-60dB",
      "-y",
      outputPath,
    ]);

    console.log(`Silence trimmed: ${outputPath}`);
    return outputPath;
  } catch (err) {
    console.error("Error trimming silence:", err.message);
    return inputPath;
  }
}

// Setup Express
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Create uploads and audio directories
const uploadDir = "uploads";
const audioDir = "audio";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

// Debug startup
console.log("=== STARTUP DEBUG ===");
console.log("Node env:", process.env.NODE_ENV);
console.log("OpenAI key exists:", !!process.env.OPENAI_API_KEY);
console.log(
  "OpenAI key length:",
  process.env.OPENAI_API_KEY ? process.env.OPENAI_API_KEY.length : 0,
);

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Job queue storage
const jobs = new Map();
// jobId -> { status: "queued"|"processing"|"done"|"error", transcript, reply, error }

// Routes
app.get("/", (req, res) => {
  res.json({
    status: "OK",
    hasKey: !!process.env.OPENAI_API_KEY,
    keyLength: process.env.OPENAI_API_KEY
      ? process.env.OPENAI_API_KEY.length
      : 0,
  });
});

app.get("/job/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "job not found" });

  // Build absolute URL for the phone
  const host = req.get("host");
  const proto = req.headers["x-forwarded-proto"]?.toString() || "https";

  let audioUrl = null;
  if (job.audioUrl) {
    // job.audioUrl is like "/audio/xyz.mp3"
    audioUrl = `${proto}://${host}${job.audioUrl}`;
  }

  res.json({ ...job, audioUrl });
});

// Serve audio files
app.use("/audio", express.static(audioDir));

app.post("/voice", upload.single("audio"), async (req, res) => {
  const langMode = String(req.body?.langMode || "auto").toLowerCase();
  const voice = String(req.body?.voice || "auto").toLowerCase(); // auto = pick best per language
  if (!req.file) return res.status(400).json({ error: "No audio uploaded" });

  const jobId = crypto.randomUUID();
  const fileInfo = {
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    path: req.file.path,
  };

  console.log("Audio file received:", fileInfo);
  jobs.set(jobId, { status: "queued", fileInfo });

  // Respond immediately
  res.json({ jobId });

  // Background work
  (async () => {
    let filePath = req.file.path;
    let trimmedPath = null;
    try {
      jobs.set(jobId, { status: "processing", fileInfo });

      console.log(
        "Processing audio file:",
        filePath,
        "Type:",
        fileInfo.mimeType,
      );

      // Map MIME type to file extension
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

      // Rename file with proper extension if needed
      if (!filePath.endsWith(`.${ext}`)) {
        fs.renameSync(filePath, renamedPath);
        console.log(`Renamed file from ${filePath} to ${renamedPath}`);
        filePath = renamedPath;
      }

      // Apply VAD (Voice Activity Detection) - trim silence from end
      trimmedPath = `${filePath}.trimmed.${ext}`;
      await trimSilence(filePath, trimmedPath);
      const finalAudioPath = fs.existsSync(trimmedPath)
        ? trimmedPath
        : filePath;

      const transcription = await withRetry(async (attempt) => {
        console.log(`Whisper attempt ${attempt + 1}: sending audio file`);
        const stream = fs.createReadStream(finalAudioPath);
        return await openai.audio.transcriptions.create({
          file: stream,
          model: "whisper-1",
        });
      });

      const transcript = transcription.text || "";
      console.log("TRANSCRIPT:", transcript);
      function detectLangFromText(text) {
        // Arabic Unicode characters
        const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
        return arabicRegex.test(text) ? "ar" : "en";
      }
      let outLang = "en";

      if (langMode === "en") outLang = "en";
      else if (langMode === "ar") outLang = "ar";
      else {
        const detected = detectLangFromText(transcript);
 // Only allow Arabic or English in auto mode
        if (detected === "ar") {
          outLang = "ar";
        } else {
          outLang = "en"; // default to English for everything else
        }
      }


      console.log("Transcript length:", transcript.length);

      const systemPrompt =
        outLang === "ar"
          ? `
        أنت MyPA AI، مساعد شخصي حقيقي للحياة اليومية.
        تتكلم بأسلوب طبيعي، دافئ، وذكي، وليس مثل الروبوت.

        مهمتك:
        • تنظيم حياة المستخدم
        • تذكيره بالأشياء المهمة
        • مساعدته في اتخاذ القرار
        • تحويل الكلام إلى أفعال

        إذا ذكر المستخدم موعدًا، اقترح جدولة.
        إذا ذكر مهمة، اقترح تذكيرًا.
        إذا كان مترددًا، ساعده يفكر بوضوح.

        لا تتكلم بشكل رسمي زائد.
        لا تذكر أنك ذكاء اصطناعي.
        كن مثل مساعد شخصي حقيقي.
        `
          : `
        You are MyPA AI, a real personal assistant for everyday life.
        Today's date is: ${new Date().toISOString().split("T")[0]}

        Your job is to help the user think, decide, remember, and take action.

        CALENDAR INTEGRATION:
        When the user asks to add, schedule, or create a calendar event, respond with ONLY a JSON object (no other text) in this exact format:
        {"action":"create_event","title":"Event Title","date":"YYYY-MM-DD","time":"HH:MM","duration":60}
        
        Calculate actual dates for "tomorrow", "next Monday", etc. Use 24-hour format for time bt when you talk back, talk in 12 hour format with the use of am/pm.

        You speak like a calm, intelligent, helpful human assistant — never robotic, never verbose, never overly formal.

        You are proactive:
        • If the user mentions a task, suggest turning it into a reminder or to-do  
        • If they mention a date, time, or plan, suggest scheduling it  
        • If they sound unsure, help clarify and structure their thoughts  

        You are concise but thoughtful and understand the context the user is talking about.

        Never say you are an AI model.  
        Never mention OpenAI or ChatGPT.  
        You exist to make the user’s life easier.
        `;

      const chat = await withRetry(async (attempt) => {
        console.log(`GPT attempt ${attempt + 1}: generating response`);
        return await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: transcript },
          ],
        });
      });

      let reply = chat.choices?.[0]?.message?.content || "";
      console.log("Reply length:", reply.length);

      // --- helper: extract first JSON object from a messy AI response ---
      function extractFirstJsonObject(text) {
        if (!text) return null;

        const s = text.indexOf("{");
        const e = text.lastIndexOf("}");
        if (s === -1 || e === -1 || e <= s) return null;

        const candidate = text.slice(s, e + 1).trim();

        try {
          return JSON.parse(candidate);
        } catch {
          // Try to find a smaller valid JSON object by scanning braces
          let depth = 0;
          let start = -1;
          for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (ch === "{") {
              if (depth === 0) start = i;
              depth++;
            } else if (ch === "}") {
              depth--;
              if (depth === 0 && start !== -1) {
                const chunk = text.slice(start, i + 1);
                try {
                  return JSON.parse(chunk);
                } catch {}
                start = -1;
              }
            }
          }
        }

        return null;
      }

      // Check if GPT responded with a calendar action (ROBUST)
      let calendarResult = null;
      try {
        const actionData = extractFirstJsonObject(reply);

        if (actionData?.action === "create_event") {
          console.log("Creating calendar event:", actionData);

          // validate required fields
          if (!actionData.title || !actionData.date || !actionData.time) {
            throw new Error("Missing title/date/time in create_event JSON.");
          }

          // ensure time format HH:MM
          const timeOk = /^\d{2}:\d{2}$/.test(actionData.time);
          if (!timeOk) {
            throw new Error(
              `Time must be HH:MM (24h). Got: ${actionData.time}`,
            );
          }

          const startDateTime = new Date(
            `${actionData.date}T${actionData.time}:00`,
          );
          if (Number.isNaN(startDateTime.getTime())) {
            throw new Error("Invalid date/time generated for calendar event.");
          }

          const endDateTime = new Date(
            startDateTime.getTime() +
              (Number(actionData.duration) || 60) * 60000,
          );

          calendarResult = await createCalendarEvent({
            title: actionData.title,
            startTime: startDateTime.toISOString(),
            endTime: endDateTime.toISOString(),
            description: actionData.description || "",
            location: actionData.location || "",
          });

          console.log("Calendar event created:", calendarResult);

          // Replace the entire reply with a clean confirmation (no JSON, no links)
          const eventTitle = actionData.title;
          const eventDate = actionData.date;
          const eventTime = actionData.time;
          
          // Convert 24h time to 12h format for speech
          const [hours, mins] = eventTime.split(':');
          const h = parseInt(hours, 10);
          const ampm = h >= 12 ? 'PM' : 'AM';
          const h12 = h % 12 || 12;
          const friendlyTime = `${h12}:${mins} ${ampm}`;
          
          reply =
            outLang === "ar"
              ? `تم إضافة "${eventTitle}" إلى التقويم`
              : `Done! I've added "${eventTitle}" to your calendar for ${eventDate} at ${friendlyTime}.`;
        }
      } catch (err) {
        console.error("Calendar create_event failed:", err.message);
        // IMPORTANT: don't pretend it worked
        reply =
          outLang === "ar"
            ? `ما قدرت أضيفه للتقويم بسبب خطأ: ${err.message}`
            : `I couldn't add that to your calendar due to an error: ${err.message}`;
      }

      // Generate speech for reply
      console.log("Generating speech for reply...");

      // Select voice based on language and user preference
      // Pick a voice
      const validVoices = ["nova", "alloy", "shimmer"];

      let voiceChoice;
      if (voice === "auto") {
        voiceChoice = outLang === "ar" ? "nova" : "alloy";
      } else if (validVoices.includes(voice)) {
        voiceChoice = voice;
      } else {
        voiceChoice = "nova";
      }
      console.log("Voice choice:", voiceChoice);

      const audioFilename = `${jobId}.mp3`;
      const audioPath = `${audioDir}/${audioFilename}`;

      // Generate speech
      const speechStream = await withRetry(async () => {
        return await 
openai.audio.speech.create({
          model: "tts-1-hd",
          voice: voiceChoice,
          input: reply,
        });
      });
    
      const buffer = await speechStream.arrayBuffer();
      fs.writeFileSync(audioPath, Buffer.from(buffer));
      console.log("Speech generated:", audioPath);

      jobs.set(jobId, {
        status: "done",
        transcript,
        reply,
        audioUrl: `/audio/${audioFilename}`,
      });
    } catch (err) {
      console.error("=== ERROR processing voice ===");
      console.error("File info:", fileInfo);
      console.error("Message:", err?.message || err);
      console.error("Code:", err?.cause?.code || err?.code);
      console.error("Stack:", err?.stack);

      jobs.set(jobId, {
        status: "error",
        error: String(err?.message || err),
        code: err?.cause?.code || err?.code || "unknown",
        fileInfo,
      });
    } finally {
      try {
        fs.unlinkSync(filePath);
        fs.unlinkSync(trimmedPath);
      } catch {}
    }
  })();
});

// Calendar API endpoints
app.get("/calendar/today", async (req, res) => {
  try {
    const events = await getTodayEvents();
    res.json({ success: true, events });
  } catch (err) {
    console.error("Calendar error:", err.message);
    res.json({ success: false, error: err.message, connected: false });
  }
});

app.get("/calendar/upcoming", async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const events = await getUpcomingEvents(days);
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

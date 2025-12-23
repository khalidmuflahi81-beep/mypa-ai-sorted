import express from "express";
import cors from "cors";
import multer from "multer";
import fs from "fs";
import crypto from "crypto";
import OpenAI from "openai";
import { execFile } from "child_process";
import { promisify } from "util";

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
  
  try {
    // ffmpeg silenceremove: detect silence at -50dB, minimum 1 second duration
    // remove_silence=1: remove silence from end
    await execFileAsync("ffmpeg", [
      "-i", inputPath,
      "-af", "silenceremove=1:1:0.1:-50dB",
      "-y", // overwrite output
      outputPath,
    ]);
    
    console.log(`Silence trimmed: ${outputPath}`);
    return outputPath;
  } catch (err) {
    console.error("Error trimming silence:", err.message);
    // If ffmpeg fails, use original file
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
      const finalAudioPath = fs.existsSync(trimmedPath) ? trimmedPath : filePath;

      const transcription = await withRetry(async (attempt) => {
        console.log(`Whisper attempt ${attempt + 1}: sending audio file`);
        const stream = fs.createReadStream(finalAudioPath);
        return await openai.audio.transcriptions.create({
          file: stream,
          model: "whisper-1",
        });
      });

      const transcript = transcription.text || "";
      function detectLangFromText(text) {
        // Arabic Unicode characters
        const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
        return arabicRegex.test(text) ? "ar" : "en";
      }
      let outLang = "en";

      if (langMode === "en") outLang = "en";
      else if (langMode === "ar") outLang = "ar";
      else outLang = detectLangFromText(transcript); // auto

      console.log("Transcript length:", transcript.length);

      const systemPrompt =
        outLang === "ar"
          ? "أنت MyPA AI، مساعد شخصي ذكي. تحدث بشكل طبيعي ودافئ كصديق مقرب. استخدم لغة عامية مريحة. أجب بإيجاز لكن باهتمام حقيقي. لا تبدو آليًا أبدًا."
          : `You are MyPA AI, a warm and genuinely helpful personal assistant. You're talking to a friend, not a customer.

Personality: Friendly, casual, attentive. Like a trusted friend who happens to be super organized and helpful.

Speaking style:
- Use natural contractions (I'm, you're, that's, let's, gonna, wanna)
- Speak conversationally, like you're chatting face-to-face
- Show genuine interest and empathy
- Add brief natural reactions ("Oh nice!", "Got it!", "Hmm, let me think...")
- Keep responses concise but warm - 1-3 sentences usually
- No bullet points or lists unless specifically asked
- Never sound robotic or overly formal

Remember: You're having a real conversation, not giving a presentation.`;

      const chat = await withRetry(async (attempt) => {
        console.log(`GPT attempt ${attempt + 1}: generating response`);
        return await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: transcript },
          ],
        });
      });

      const reply = chat.choices?.[0]?.message?.content || "";
      console.log("Reply length:", reply.length);

      // Generate speech for reply
      console.log("Generating speech for reply...");

      // Select voice based on language and user preference
      // Pick a voice
      const validVoices = ["nova", "alloy", "aria", "verse"];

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

      const speechStream = await withRetry(async () => {
        return await openai.audio.speech.create({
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

// Start server
const PORT = 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log("MyPA Backend running on port", PORT);
});

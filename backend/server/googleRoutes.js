import express from "express";
import crypto from "crypto";
import { google } from "googleapis";
import { requireAuth } from "./authMiddleware.js"; // your file name
import { getUserGoogle, setUserGoogle } from "./userStore.js";

const router = express.Router();

// one-time state map: state -> { userId, createdAt }
const states = new Map();
const STATE_TTL_MS = 10 * 60 * 1000;

function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function cleanupStates() {
  const now = Date.now();
  for (const [k, v] of states.entries()) {
    if (now - v.createdAt > STATE_TTL_MS) states.delete(k);
  }
}

// Mobile calls this to get the Google consent URL
router.post("/auth-url", requireAuth, (req, res) => {
  cleanupStates();

  const state = crypto.randomUUID();
  states.set(state, { userId: req.user.id, createdAt: Date.now() });

  const client = oauthClient();
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ],
    state,
  });

  res.json({ url });
});

// Google redirects here after consent
router.get("/callback", async (req, res) => {
  try {
    const { code, state } = req.query;

    const entry = state ? states.get(String(state)) : null;
    if (!entry) {
      return res.status(400).send("Invalid/expired state. Try connecting again.");
    }
    states.delete(String(state));

    const client = oauthClient();
    const { tokens } = await client.getToken(String(code));

    // If Google doesn't return refresh_token (happens if already consented),
    // keep the existing one.
    const existing = getUserGoogle(entry.userId);
    const refreshToken = tokens.refresh_token || existing?.refresh_token;

    if (!refreshToken) {
      return res
        .status(400)
        .send("No refresh token returned. Remove app access in Google and try again.");
    }

    setUserGoogle(entry.userId, {
      refresh_token: refreshToken,
      scope: tokens.scope,
      token_type: tokens.token_type,
    });

    res.send(`
      <html>
        <body style="font-family: system-ui; padding: 20px;">
          <h2>✅ Google Calendar connected</h2>
          <p>You can close this tab and return to the app.</p>
        </body>
      </html>
    `);
  } catch (e) {
    console.error("Google callback error:", e);
    res.status(500).send("Google auth failed.");
  }
});

router.get("/status", requireAuth, (req, res) => {
  const g = getUserGoogle(req.user.id);
  res.json({ connected: !!g?.refresh_token });
});

router.post("/disconnect", requireAuth, (req, res) => {
  setUserGoogle(req.user.id, null);
  res.json({ success: true });
});

export default router;


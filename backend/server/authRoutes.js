import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createUser, verifyUser } from "./userStore.js";

const router = express.Router();

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET missing in env");
  }
  return jwt.sign(
    { sub: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "email and password required" });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const passwordHash = await bcrypt.hash(String(password), 10);

    const user = createUser({ email: cleanEmail, passwordHash, name });
    const token = signToken(user);

    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    res.status(400).json({ error: e.message || "register failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email).toLowerCase().trim();

    const user = await verifyUser(cleanEmail, String(password || ""));
    if (!user) return res.status(401).json({ error: "invalid credentials" });

    const token = signToken(user);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) {
    res.status(500).json({ error: e.message || "login failed" });
  }
});

export default router;


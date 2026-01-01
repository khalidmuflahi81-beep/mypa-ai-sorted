import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";


const dataDir = path.join(process.cwd(), "data");
const filePath = path.join(dataDir, "users.json");

function ensureFile() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, JSON.stringify({ users: [] }, null, 2));
}

function readAll() {
  ensureFile();
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function writeAll(data) {
  ensureFile();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

export function findUserByEmail(email) {
  const db = readAll();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
}

export function findUserById(id) {
  const db = readAll();
  return db.users.find((u) => u.id === id) || null;
}

export function createUser({ email, passwordHash, name }) {
  const db = readAll();

  const exists = db.users.some((u) => u.email.toLowerCase() === email.toLowerCase());
  if (exists) throw new Error("Email already in use");

  const user = {
    id: crypto.randomUUID(),
    email,
    passwordHash,
    name: name || "",
    createdAt: new Date().toISOString(),
  };

  db.users.push(user);
  writeAll(db);

  return user;
}

export async function verifyUser(email, password) {
  const user = findUserByEmail(email);
  if (!user) return null;

  const hash = user.passwordHash || "";
  const ok = await bcrypt.compare(password, hash);
  return ok ? user : null;
}
export function getUserGoogle(userId) {
  const u = findUserById(userId);
  return u?.google || null;
}

export function setUserGoogle(userId, googleData) {
  const db = readAll();
  const i = db.users.findIndex((u) => u.id === userId);
  if (i === -1) throw new Error("User not found");

  if (!googleData) {
    delete db.users[i].google;
  } else {
    db.users[i].google = googleData;
  }

  writeAll(db);
  return db.users[i];
}


// backend/server/memoryStore.js
import fs from "fs";
import path from "path";

const dataDir = path.join(process.cwd(), "data", "memory");

function ensureDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function fileForUser(userId) {
  ensureDir();
  return path.join(dataDir, `${userId}.json`);
}

export function loadUserMemory(userId) {
  const fp = fileForUser(userId);
  if (!fs.existsSync(fp)) return { messages: [], lastEvent: null, updatedAt: null };

  try {
    const data = JSON.parse(fs.readFileSync(fp, "utf-8"));
    return {
      messages: Array.isArray(data.messages) ? data.messages : [],
      lastEvent: data.lastEvent || null,
      updatedAt: data.updatedAt || null,
    };
  } catch {
    return { messages: [], lastEvent: null, updatedAt: null };
  }
}

export function saveUserMemory(userId, memory) {
  const fp = fileForUser(userId);
  fs.writeFileSync(
    fp,
    JSON.stringify(
      { ...memory, updatedAt: new Date().toISOString() },
      null,
      2
    )
  );
}

export function appendToUserMemory(userId, items, { maxMessages = 12 } = {}) {
  const mem = loadUserMemory(userId);

  const next = {
    ...mem,
    messages: [...(mem.messages || []), ...items],
  };

  if (next.messages.length > maxMessages) {
    next.messages = next.messages.slice(-maxMessages);
  }

  saveUserMemory(userId, next);
  return next;
}

export function clearUserMemory(userId) {
  const fp = fileForUser(userId);
  if (fs.existsSync(fp)) fs.unlinkSync(fp);
}

export function getLastEvent(userId) {
  const mem = loadUserMemory(userId);
  return mem.lastEvent || null;
}

export function setLastEvent(userId, lastEvent) {
  const mem = loadUserMemory(userId);
  const next = { ...mem, lastEvent };
  saveUserMemory(userId, next);
  return next.lastEvent;
}


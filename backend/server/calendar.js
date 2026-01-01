import { google } from "googleapis";
import { getUserGoogle } from "./userStore.js";

function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getCalendarClientForUser(userId) {
  const g = getUserGoogle(userId);
  if (!g?.refresh_token) throw new Error("Google Calendar not connected");

  const client = oauthClient();
  client.setCredentials({ refresh_token: g.refresh_token });

  return google.calendar({ version: "v3", auth: client });
}

function formatEvent(ev) {
  const start = ev.start?.dateTime || ev.start?.date;
  const end = ev.end?.dateTime || ev.end?.date;
  const allDay = !!ev.start?.date && !ev.start?.dateTime;

  let time = "";
  let date = "";

  if (allDay) {
    date = start;
  } else {
    const d = new Date(start);
    date = d.toISOString().slice(0, 10);
    time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  return {
    id: ev.id,
    title: ev.summary || "(No title)",
    location: ev.location || "",
    allDay,
    date,
    time,
    start,
    end,
  };
}

export async function getTodayEvents(userId) {
  const cal = getCalendarClientForUser(userId);

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const resp = await cal.events.list({
    calendarId: "primary",
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 50,
  });

  return (resp.data.items || []).map(formatEvent);
}

export async function getUpcomingEvents(userId, days = 7) {
  const cal = getCalendarClientForUser(userId);

  const start = new Date();
  const end = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const resp = await cal.events.list({
    calendarId: "primary",
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 100,
  });

  return (resp.data.items || []).map(formatEvent);
}

export async function createCalendarEvent(
  userId,
  { title, startTime, endTime, description, location }
) {
  const cal = getCalendarClientForUser(userId);

  const resp = await cal.events.insert({
    calendarId: "primary",
    requestBody: {
      summary: title,
      description: description || "",
      location: location || "",
      start: { dateTime: startTime },
      end: { dateTime: endTime },
    },
  });

  return resp.data; // includes .id
}

// ✅ NEW: Update/Patch an existing event
export async function updateCalendarEvent(userId, eventId, patch) {
  const cal = getCalendarClientForUser(userId);

  const resp = await cal.events.patch({
    calendarId: "primary",
    eventId,
    requestBody: patch, // e.g. { summary: "New title" }
  });

  return resp.data;
}

// ✅ optional: delete
export async function deleteCalendarEvent(userId, eventId) {
  const cal = getCalendarClientForUser(userId);

  await cal.events.delete({
    calendarId: "primary",
    eventId,
  });

  return { success: true };
}



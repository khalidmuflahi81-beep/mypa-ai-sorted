import { google } from 'googleapis';

let connectionSettings = null;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-calendar',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Google Calendar not connected');
  }
  return accessToken;
}

export async function getGoogleCalendarClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

export async function getTodayEvents() {
  const calendar = await getGoogleCalendarClient();
  
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  
  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: startOfDay.toISOString(),
    timeMax: endOfDay.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });
  
  return (response.data.items || []).map(event => ({
    id: event.id,
    title: event.summary || 'No title',
    time: formatEventTime(event.start),
    endTime: formatEventTime(event.end),
    location: event.location || null,
    description: event.description || null,
    allDay: !event.start.dateTime,
  }));
}

export async function getUpcomingEvents(days = 7) {
  const calendar = await getGoogleCalendarClient();
  
  const now = new Date();
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  
  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: now.toISOString(),
    timeMax: endDate.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
    maxResults: 20,
  });
  
  return (response.data.items || []).map(event => ({
    id: event.id,
    title: event.summary || 'No title',
    date: formatEventDate(event.start),
    time: formatEventTime(event.start),
    location: event.location || null,
    allDay: !event.start.dateTime,
  }));
}

function formatEventTime(eventTime) {
  if (!eventTime) return '';
  if (eventTime.dateTime) {
    const date = new Date(eventTime.dateTime);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  return 'All day';
}

function formatEventDate(eventTime) {
  if (!eventTime) return '';
  const dateStr = eventTime.dateTime || eventTime.date;
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export async function createCalendarEvent({ title, startTime, endTime, description, location }) {
  const calendar = await getGoogleCalendarClient();
  
  const event = {
    summary: title,
    description: description || '',
    location: location || '',
    start: {
      dateTime: startTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    end: {
      dateTime: endTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
  
  const response = await calendar.events.insert({
    calendarId: 'primary',
    resource: event,
  });
  
  return {
    id: response.data.id,
    title: response.data.summary,
    link: response.data.htmlLink,
  };
}

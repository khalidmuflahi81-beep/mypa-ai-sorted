# MyPA AI - Voice Assistant App

## Overview
A React Native/Expo voice assistant application designed as a real-life Jarvis/life organizer. Features continuous voice conversations with AI, a Siri-like orbital animation that reacts to voice, daily briefing with notes and tasks, and Google Calendar integration.

## Project Structure

### Frontend (src/)
- `src/App.js` - Main application with 4-tab navigation (Home, Briefing, Calendar, Settings)
- `src/components/SiriOrbital.js` - Animated orbital interface component (Siri-like)
- `src/components/SkiaBackground.js` - Animated background using Skia (native)
- `src/components/SkiaBackground.web.js` - Web-compatible animated background using CSS

### Backend (server/)
- `server/index.js` - Express.js backend with OpenAI integration
- `server/calendar.js` - Google Calendar API integration

### Config & Entry
- `index.js` - Entry point that registers the root component
- `metro.config.js` - Metro bundler configuration
- `app.json` - Expo configuration
- `package.json` - Dependencies

### Assets & Generated
- `assets/` - Images and icons
- `audio/` - Generated audio responses (gitignored)
- `uploads/` - Uploaded voice recordings (gitignored)

## Technology Stack
- **Framework**: React Native with Expo SDK 54
- **Navigation**: React Navigation with bottom tabs
- **Graphics**: Shopify React Native Skia (native) / CSS (web)
- **Storage**: AsyncStorage for settings and notes/tasks persistence
- **Audio**: Web Audio API (web) / expo-av (native)
- **Backend**: Express.js with OpenAI (Whisper, GPT-4o, TTS-1-HD)
- **Calendar**: Google Calendar API via googleapis

## Running the App
Two workflows run simultaneously:
1. **Expo Web** (port 5000): `npx expo start --web --port 5000 --host lan`
2. **Backend API** (port 3000): `node server/index.js`

## Backend API Endpoints
- `/voice` - POST: Audio transcription and AI response generation
- `/job/:id` - GET: Poll job status for async processing
- `/audio` - Static: Serve generated audio files
- `/calendar/today` - GET: Fetch today's calendar events
- `/calendar/upcoming?days=N` - GET: Fetch upcoming N days of events

## Required Secrets
- `OPENAI_API_KEY` - For Whisper transcription, GPT chat, and TTS synthesis

## Features
- **Voice Assistant**: Tap orbital to speak, smart voice activity detection (2.5s silence threshold)
- **Siri-like Animation**: Rotating orbits with cyan core and glowing colored dots
- **Briefing Tab**: Daily notes and task management with checkboxes
- **Calendar Tab**: Google Calendar integration showing today's events and upcoming week
- **Voice Calendar Creation**: Say "Add a meeting tomorrow at 3pm" to create events via voice
- **3 Natural Voices**: nova, alloy, shimmer (tts-1-hd model)
- **Language Modes**: Auto-detect, English, Arabic
- **Futuristic Logo**: Text-based "mypa ai" with Orbitron font and glowing cyan

## UI/UX Design
- Futuristic AI-themed design with dark backgrounds (#0a0e12)
- Glassmorphism-style tab bar with blur effects
- Cyan/teal accent color palette (#00d4ff, #00c9ff)
- Card-based layouts with subtle transparency
- Smooth transitions and animations
- Status text showing recording/processing states

## Technical Notes
- Voice activity detection uses SILENCE_THRESHOLD=0.08, SILENCE_DURATION_SEC=2.5
- Uses isRecordingRef and lastVoiceTimeRef for real-time tracking (50ms intervals)
- Maximum recording duration: 120 seconds
- Notes/tasks stored in AsyncStorage with keys: mypa_notes, mypa_tasks
- Calendar integration uses Replit's google-calendar connector

## Recent Changes
- Added Siri-like orbital animation (SiriOrbital.js)
- Implemented smart voice activity detection
- Created futuristic text logo with Orbitron font
- Reduced voice options to 3 most natural-sounding
- Added Briefing tab with notes and task management
- Added Calendar tab with Google Calendar integration
- Set up /calendar/today and /calendar/upcoming API endpoints

# MyPA AI - Voice Assistant App

## Overview
A React Native/Expo voice assistant application that allows users to interact with an AI through voice. The app features a beautiful animated background with Skia graphics on native platforms and CSS gradients on web.

## Project Structure
- `App.js` - Main application component with navigation, voice recording, and settings
- `SkiaBackground.js` - Animated background component using Skia (for native)
- `SkiaBackground.web.js` - Web-compatible animated background using CSS
- `index.js` - Entry point that registers the root component
- `metro.config.js` - Metro bundler configuration
- `app.json` - Expo configuration
- `assets/` - Images and icons
- `server/index.js` - Express.js backend with OpenAI integration

## Technology Stack
- **Framework**: React Native with Expo SDK 54
- **Navigation**: React Navigation with bottom tabs
- **Graphics**: Shopify React Native Skia (native) / CSS (web)
- **Storage**: AsyncStorage for settings persistence
- **Audio**: Web Audio API (web) / expo-av (native)
- **Backend**: Express.js with OpenAI (Whisper, GPT-4o-mini, TTS-1-HD)

## Running the App
Two workflows run simultaneously:
1. **Expo Web** (port 5000): `npx expo start --web --port 5000 --host lan`
2. **Backend API** (port 3000): `node server/index.js`

## Backend Integration
The backend is now integrated locally and runs on port 3000. It provides:
- `/voice` - POST endpoint for audio transcription and AI response
- `/job/:id` - GET endpoint to poll job status
- `/audio` - Static file serving for generated audio responses

**Required Secret**: `OPENAI_API_KEY` - Used for Whisper transcription, GPT-4o-mini chat, and TTS-1-HD speech synthesis.

## Features
- Voice recording with tap-to-speak interface
- Multiple voice options (nova, shimmer, echo, onyx, fable, alloy, ash, sage, coral)
- Language mode selection (Auto, English, Arabic)
- Animated waveform visualization
- Beautiful animated gradient background
- Settings persistence

## UI/UX Design
The app features a modern, polished design:
- Glassmorphism-style tab bar with blur effect
- Gradient microphone button with glow effects
- Outer ring around mic button that activates during recording
- Card-based settings layout with subtle transparency
- Consistent cyan/teal color palette (#00d4ff, #00c9ff)
- Smooth transitions and hover states on web
- Status text display during recording/processing

## Web Compatibility
The app has been adapted for web with:
- Platform detection for audio APIs
- Web Audio API for recording (MediaRecorder)
- Native Audio element for playback
- CSS-based animations as fallback for Skia
- Web-specific styles (boxShadow, backdropFilter, transitions)

## Recent Changes
- Merged backend Express server into project (server/index.js)
- Backend runs on port 3000 with OpenAI integration
- Added web audio support using MediaRecorder API
- Improved UI with glassmorphism effects
- Enhanced tab bar with floating pill design
- Added outer ring effect around microphone button
- Improved Settings page with card layout
- Platform-specific styling for optimal experience

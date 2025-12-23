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

## Technology Stack
- **Framework**: React Native with Expo SDK 54
- **Navigation**: React Navigation with bottom tabs
- **Graphics**: Shopify React Native Skia (native) / CSS (web)
- **Storage**: AsyncStorage for settings persistence
- **Audio**: Web Audio API (web) / expo-av (native)

## Running the App
The app runs on port 5000 in web mode:
```bash
npx expo start --web --port 5000 --host lan
```

## Backend Integration
The app connects to an external backend at:
`https://mypa-ai-backend--khalidmuflahi81.replit.app/voice`

## Features
- Voice recording with tap-to-speak interface
- Multiple voice options (nova, shimmer, echo, onyx, fable, alloy, ash, sage, coral)
- Language mode selection (Auto, English, Arabic)
- Animated waveform visualization
- Beautiful animated gradient background
- Settings persistence

## Web Compatibility
The app has been adapted for web with:
- Platform detection for audio APIs
- Web Audio API for recording (MediaRecorder)
- Native Audio element for playback
- CSS-based animations as fallback for Skia

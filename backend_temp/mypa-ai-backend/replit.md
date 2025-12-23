# MyPA AI Backend

## Overview

MyPA (My Personal Assistant) is an AI-powered backend service built with Node.js and Express. The application provides an API that integrates with OpenAI's services, with support for file uploads and processing. It includes robust error handling with automatic retry logic for network-related failures.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Backend Framework
- **Express.js** serves as the HTTP server framework
- Uses ES modules (`"type": "module"` in package.json)
- Single entry point at `index.js`

### Core Components

**API Layer**
- Express handles HTTP routing and middleware
- CORS enabled for cross-origin requests
- Multer configured for handling file uploads (multipart/form-data)

**AI Integration**
- OpenAI SDK for AI/LLM capabilities
- Likely uses GPT models for text processing or generation
- May include audio transcription or other OpenAI features (indicated by execFile usage suggesting possible ffmpeg integration)

**Error Handling**
- Custom retry mechanism with exponential backoff
- Handles common network errors: ECONNRESET, ETIMEDOUT, ECONNREFUSED, ERR_HTTP2_STREAM_ERROR
- Configurable retry count (default 5) and base delay (default 1000ms)

### Design Patterns
- Async/await throughout for asynchronous operations
- Utility functions (`sleep`, `withRetry`) for resilience
- Child process execution available for external tool integration

## External Dependencies

### NPM Packages
| Package | Purpose |
|---------|---------|
| express | Web server framework |
| cors | Cross-origin resource sharing |
| multer | File upload handling |
| openai | OpenAI API client |

### External Services
- **OpenAI API** - Primary AI/ML service integration (requires API key)

### System Dependencies
- Node.js runtime with ES module support
- Possibly requires external CLI tools (suggested by `execFile` import)
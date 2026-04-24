# Prompt to ESP32: Action System

This project allows you to control an ESP32 (LEDs and Motors) using natural language commands (English or Tamil) through a web interface. It supports Over-the-Air (OTA) updates.

## Deployment Instructions

### 1. GitHub Push
When pushing to GitHub, ensure you do **NOT** include your `.env` file to protect your API keys.

### 2. Backend Deployment (Domain)
To host the backend on a public domain (like a VPS, AWS, or DigitalOcean):
- **Install Arduino CLI**: The server must have `arduino-cli` installed and configured for ESP32.
- **Environment Variables**: Set `OPENROUTER_API_KEY`, `ESP32_PORT`, and `ESP32_IP` on your hosting platform.
- **Local Network Note**: OTA updates only work if the server can "see" the ESP32 IP over the network. If your server is public and your ESP32 is on a home network, you will need a tunnel (e.g., Ngrok) or VPN.

### 3. ESP32 Setup
1. Upload the provided `Sketch.ino` via USB first to bootstrap OTA.
2. Ensure the ESP32 is on the same network as the backend server.
3. The sketch is non-blocking to ensure OTA reliability.

## Project Structure
- `/frontend`: Web UI (HTML/JS/CSS)
- `/backend`: Node.js server and Arduino CLI logic
- `/backend/Sketch`: The ESP32 firmware source

## Credits
Built with ⚡ by TEAM ENGINUITY

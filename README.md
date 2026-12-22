# LYRU — Live Synced Lyrics for Windows

A lightweight, transparent, always-on-top Electron desktop widget that displays real-time synchronized lyrics for your currently playing Spotify track.

## Features

- **Floating Frameless Overlay:** Borderless, transparent (`800×350`) always-on-top window that stays out of the way while you work or browse.
- **Spotify Web API Integration:** Authenticates via OAuth 2.0 with automatic access token refresh and live playback/track tracking.
- **Real-Time Synced Lyrics:** Fetches time-synced lyrics via LRCLIB and updates lines dynamically as the track progresses.
- **Minimal Footprint:** Built with Electron and vanilla HTML, CSS, and JavaScript—no bloated frontend frameworks.

## Tech Stack

- **Desktop Runtime:** Electron (`^42.3.1`), Node.js
- **Frontend:** Vanilla JavaScript, HTML5, CSS3
- **APIs & Auth:** Spotify Web API (OAuth 2.0), LRCLIB API

## Project Structure

```text
lyru-desktop/
├── main.js          # Electron main process, window config, Spotify OAuth & playback sync
├── renderer.js      # Frontend UI logic & live lyrics rendering
├── index.html       # Floating widget layout
├── style.css        # Transparent overlay styling
└── package.json     # Dependencies & Electron launch scripts
```

## Run Locally

### 1. Clone the repository & install dependencies

```bash
git clone [https://github.com/TEJ777-coder/lyru-desktop.git](https://github.com/TEJ777-coder/lyru-desktop.git)
cd lyru-desktop
npm install
```

### 2. Configure Spotify API credentials

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. Under **Redirect URIs**, add:
   ```text
   [http://127.0.0.1:8888/callback](http://127.0.0.1:8888/callback)
   ```
3. Copy your **Client ID** and **Client Secret**.

### 3. Launch the app (Windows PowerShell)

```powershell
$env:SPOTIFY_CLIENT_ID="your_spotify_client_id"
$env:SPOTIFY_CLIENT_SECRET="your_spotify_client_secret"
npm start
```

## License

This project is licensed under the [MIT License](LICENSE).

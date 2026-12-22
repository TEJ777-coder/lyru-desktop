const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const clientId = process.env.SPOTIFY_CLIENT_ID || 'YOUR_SPOTIFY_CLIENT_ID';
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET || 'YOUR_SPOTIFY_CLIENT_SECRET';
const redirectUri = 'http://127.0.0.1:8888/callback';

let accessToken = null;
let refreshToken = null;
let mainWindow = null;
let currentTrackId = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 350,
    alwaysOnTop: true,
    transparent: true,
    frame: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

function loginWithSpotify() {
  let authWindow = new BrowserWindow({
    width: 500,
    height: 600,
    show: true
  });
  
  // Real Spotify Auth API
  const authUrl = 'https://accounts.spotify.com/authorize?' + 
    'client_id=' + clientId +
    '&response_type=code' +
    '&redirect_uri=' + encodeURIComponent(redirectUri) +
    '&scope=user-read-currently-playing%20user-read-playback-state';

  authWindow.loadURL(authUrl);
  authWindow.webContents.on('will-redirect', (event, url) => {
    if (url.startsWith(redirectUri)) {
      const urlObj = new URL(url);
      const code = urlObj.searchParams.get('code');
      if (code) {
        authWindow.close();
        getTokens(code);
      }
    }
  });
}

function getTokens(code) {
  // Real Spotify Token API
  fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64')
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri
    })
  })
  .then(res => res.json())
  .then(data => {
    accessToken = data.access_token;
    refreshToken = data.refresh_token;
    startSyncing();
  })
  .catch(err => console.error('Error getting tokens:', err.message)); // Only logs once
}

function startSyncing() {
  setInterval(() => {
    if (!accessToken) return;

    // Real Spotify Player API
    fetch('https://api.spotify.com/v1/me/player/currently-playing', {
      headers: { 'Authorization': 'Bearer ' + accessToken }
    })
    .then(res => {
      if (res.status === 401) {
        refreshMyToken();
        return null;
      }
      return res.status === 200 ? res.json() : null;
    })
    .then(async data => {
      if (!data || !data.item) return;

      const trackName = data.item.name;
      const artistName = data.item.artists[0].name;
      const trackId = data.item.id;

      if (trackId !== currentTrackId) {
        currentTrackId = trackId;
        
        // Scrub the track name of messy brackets and remaster tags
        const cleanTrackName = trackName.split(' (')[0].split(' [')[0].split(' - ')[0].trim();
        
        try {
          const lyricRes = await fetch(`https://lrclib.net/api/search?track_name=${encodeURIComponent(cleanTrackName)}&artist_name=${encodeURIComponent(artistName)}`);
          
          if (!lyricRes.ok) throw new Error('Database unreachable');
          
          const lyricData = await lyricRes.json();
          
          // Default fallback if database has literally nothing
          let lyrics = "🎵 Lyrics are not available for this track yet.";
          
          if (lyricData && lyricData.length > 0) {
            // STRICT MATCH: Force the database to actually match the song title
            const exactMatch = lyricData.find(track => track.trackName.toLowerCase().includes(cleanTrackName.toLowerCase()));
            
            if (exactMatch) {
              lyrics = exactMatch.syncedLyrics || exactMatch.plainLyrics || lyrics;
            } else {
              // It tried to give us the wrong song, reject it!
              lyrics = `🎵 Lyrics are not available for this track yet.`; 
            }
          }

          mainWindow.webContents.send('spotify-data', {
            item: data.item,
            progress_ms: data.progress_ms,
            is_playing: data.is_playing,
            lyrics: lyrics
          });
        } catch (lyricErr) {
          mainWindow.webContents.send('spotify-data', {
            item: data.item,
            progress_ms: data.progress_ms,
            is_playing: data.is_playing,
            lyrics: "⚠️ Network issue: Unable to reach lyrics database."
          });
        }
      } else {
        // Just quietly update the clock if it's the same song
        mainWindow.webContents.send('spotify-data', {
          item: data.item,
          progress_ms: data.progress_ms,
          is_playing: data.is_playing
        });
      }
    })
    .catch(err => {
      // SILENT CATCH: Completely absorbs network/Wi-Fi drops. No more terminal spam!
    }); 
  }, 1000);
}

function refreshMyToken() {
  if (!refreshToken) return;

  fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64')
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    })
  })
  .then(res => res.json())
  .then(data => {
    accessToken = data.access_token;
    if (data.refresh_token) {
      refreshToken = data.refresh_token;
    }
  })
  .catch(err => {}); // Silently fail token refresh if offline
}

ipcMain.on('start-login', () => {
  loginWithSpotify();
});
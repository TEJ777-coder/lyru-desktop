const { ipcRenderer } = require('electron');

const loginContainer = document.getElementById('login-container');
const playerContainer = document.getElementById('player-container');
const trackNameEl = document.getElementById('track-name');
const artistNameEl = document.getElementById('artist-name');
const lyricsEl = document.getElementById('lyrics');

let parsedLyrics = [];
let localProgressMs = 0;
let lastSyncTime = 0;
let isPlaying = false;
let animationFrameId = null;
let isSynced = true; 

function parseLrc(lrcText) {
  const lines = lrcText.split('\n');
  const result = [];
  const timeRegEx = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;
  
  let hasTimestamps = false;

  lines.forEach(line => {
    const match = timeRegEx.exec(line);
    if (match) {
      hasTimestamps = true;
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const milliseconds = parseInt(match[3].padEnd(3, '0'), 10);
      
      const totalMs = (minutes * 60 * 1000) + (seconds * 1000) + milliseconds;
      const text = line.replace(timeRegEx, '').trim();
      
      if (text) result.push({ time: totalMs, text: text });
    } else if (line.trim()) {
      result.push({ time: 0, text: line.trim() });
    }
  });

  isSynced = hasTimestamps; 
  return result.sort((a, b) => a.time - b.time);
}

function startLocalClock() {
  if (animationFrameId) clearInterval(animationFrameId);
  
  animationFrameId = setInterval(() => {
    if (!isPlaying || parsedLyrics.length === 0 || !isSynced) return;

    const now = Date.now();
    const dt = now - lastSyncTime;
    const currentProgress = localProgressMs + dt;

    let activeLine = parsedLyrics[0].text;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (currentProgress >= parsedLyrics[i].time) {
        activeLine = parsedLyrics[i].text;
      } else {
        break;
      }
    }
    
    if (lyricsEl.innerText !== activeLine) {
      lyricsEl.innerText = activeLine;
    }
  }, 100);
}

document.getElementById('login-btn').addEventListener('click', () => {
  ipcRenderer.send('start-login');
});

ipcRenderer.on('spotify-data', (event, data) => {
  if (!data) return;

  if (data.item) {
    loginContainer.style.display = 'none';
    playerContainer.style.display = 'block';
    
    trackNameEl.innerText = data.item.name;
    artistNameEl.innerText = data.item.artists.map(a => a.name).join(', ');

    isPlaying = data.is_playing;
    localProgressMs = data.progress_ms;
    lastSyncTime = Date.now();

    if (data.lyrics && data.lyrics !== lyricsEl.dataset.raw) {
      lyricsEl.dataset.raw = data.lyrics;
      parsedLyrics = parseLrc(data.lyrics);
      
      // SCENARIO 1: The database doesn't have the song or network dropped
      if (data.lyrics.includes("are not available") || data.lyrics.includes("Network issue")) {
        lyricsEl.style.maxHeight = 'none';
        lyricsEl.style.overflowY = 'hidden';
        lyricsEl.style.fontSize = '16px';
        lyricsEl.style.webkitAppRegion = 'drag'; 
        lyricsEl.style.pointerEvents = 'none';
        lyricsEl.innerText = data.lyrics;
      } 
      // SCENARIO 2: The database only has plain text (no timestamps)
      else if (!isSynced) {
        lyricsEl.style.maxHeight = '150px'; 
        lyricsEl.style.overflowY = 'auto';
        lyricsEl.style.fontSize = '14px';
        lyricsEl.style.webkitAppRegion = 'no-drag'; // Unblocks scrolling
        lyricsEl.style.pointerEvents = 'auto';
        lyricsEl.innerText = "🎵 Unsynced Lyrics (Scrollable):\n\n" + data.lyrics;
      } 
      // SCENARIO 3: Perfect synced lyrics
      else {
        lyricsEl.style.maxHeight = 'none';
        lyricsEl.style.overflowY = 'hidden';
        lyricsEl.style.fontSize = '16px';
        lyricsEl.style.webkitAppRegion = 'drag'; // Restores drag behavior
        lyricsEl.style.pointerEvents = 'none';
      }
    }

    startLocalClock();
  }
});
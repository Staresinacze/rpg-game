const $ = id => document.getElementById(id);

let player = null;
let playerReady = false;
let apiReady = false;
let apiRequested = false;
let pendingVideoId = null;

function setStatus(text) {
  $('status').textContent = text;
}

function isValidVideoId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
}

function extractVideoId(value) {
  const input = String(value || '').trim();
  if (isValidVideoId(input)) return input;

  try {
    const normalized = /^[A-Za-z][A-Za-z\d+.-]*:/.test(input) ? input : `https://${input}`;
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return isValidVideoId(id) ? id : null;
    }

    const isYoutubeHost = host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com';
    if (!isYoutubeHost) return null;

    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v');
      return isValidVideoId(id) ? id : null;
    }

    const parts = url.pathname.split('/').filter(Boolean);
    if (['embed', 'shorts', 'live'].includes(parts[0])) {
      return isValidVideoId(parts[1]) ? parts[1] : null;
    }
  } catch (error) {
    return null;
  }

  return null;
}

function updateMediaSession(state) {
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined' || !player) return;

  try {
    const data = player.getVideoData();
    navigator.mediaSession.metadata = new MediaMetadata({
      title: data.title || 'YouTube video',
      artist: data.author || 'YouTube',
      album: 'YouTube na pozadí'
    });
    navigator.mediaSession.playbackState = state;
  } catch (error) {
    return;
  }
}

function setupMediaSession() {
  if (!('mediaSession' in navigator) || !player) return;

  try {
    navigator.mediaSession.setActionHandler('play', () => player.playVideo());
    navigator.mediaSession.setActionHandler('pause', () => player.pauseVideo());
  } catch (error) {
    return;
  }
}

function handlePlayerState(event) {
  if (!window.YT) return;

  if (event.data === YT.PlayerState.PLAYING) {
    $('playBtn').disabled = false;
    $('pauseBtn').disabled = false;
    setStatus('Přehrává se.');
    updateMediaSession('playing');
  } else if (event.data === YT.PlayerState.PAUSED) {
    $('playBtn').disabled = false;
    $('pauseBtn').disabled = true;
    setStatus('Pozastaveno.');
    updateMediaSession('paused');
  } else if (event.data === YT.PlayerState.ENDED) {
    $('playBtn').disabled = false;
    $('pauseBtn').disabled = true;
    setStatus('Video skončilo.');
    updateMediaSession('none');
  }
}

function createPlayer() {
  player = new YT.Player('player', {
    playerVars: {
      playsinline: 1,
      rel: 0
    },
    events: {
      onReady: () => {
        playerReady = true;
        $('playBtn').disabled = false;
        setupMediaSession();
        if (pendingVideoId) {
          setStatus('Načítám video…');
          player.loadVideoById(pendingVideoId);
          pendingVideoId = null;
        } else {
          setStatus('Připraveno k přehrání.');
        }
      },
      onStateChange: handlePlayerState
    }
  });
}

function requestYouTubeApi() {
  if (apiRequested) return;
  apiRequested = true;

  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = () => setStatus('YouTube přehrávač se nepodařilo načíst. Zkontroluj internet.');
  document.head.appendChild(script);
}

window.onYouTubeIframeAPIReady = () => {
  apiReady = true;
  createPlayer();
};

$('loadBtn').addEventListener('click', () => {
  const videoId = extractVideoId($('videoUrl').value);
  if (!videoId) {
    setStatus('Zadej platný odkaz na YouTube video.');
    return;
  }

  pendingVideoId = videoId;
  $('playerContainer').classList.remove('hidden');
  requestYouTubeApi();

  if (apiReady && playerReady) {
    setStatus('Načítám video…');
    player.loadVideoById(videoId);
    pendingVideoId = null;
  } else {
    setStatus('Načítám YouTube přehrávač…');
  }
});

$('playBtn').addEventListener('click', () => {
  if (playerReady) player.playVideo();
});

$('pauseBtn').addEventListener('click', () => {
  if (playerReady) player.pauseVideo();
});

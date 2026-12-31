const $ = id => document.getElementById(id);

let activePlayer = null;
let currentObjectUrl = null;
let currentTitle = 'Přehrávané médium';
let ytPlayer = null;
let ytApiReady = false;
let ytApiRequested = false;
let ytPlayerReady = false;
let ytQueue = [];
let ytIndex = -1;

function setStatus(text) {
  $('status').textContent = text;
}

function isVideoSource(source, mimeType = '') {
  if (mimeType.startsWith('video/')) return true;
  if (mimeType.startsWith('audio/')) return false;

  try {
    const url = new URL(source, window.location.href);
    return /\.(mp4|m4v|webm|mov|ogv)$/i.test(url.pathname);
  } catch (error) {
    return false;
  }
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
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;

  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTitle,
      artist: 'Můj přehrávač',
      album: 'Vlastní média'
    });
    navigator.mediaSession.playbackState = state;
  } catch (error) {
    return;
  }
}

function playActive() {
  if (!activePlayer) return;

  const player = activePlayer;
  const promise = player.play();
  if (promise && typeof promise.catch === 'function') {
    promise.catch(() => {
      if (activePlayer === player) {
        setStatus('Přehrávání se nepodařilo spustit. Zkontroluj soubor nebo odkaz.');
      }
    });
  }
}

function setupMediaSession() {
  if (!('mediaSession' in navigator)) return;

  try {
    navigator.mediaSession.setActionHandler('play', playActive);
    navigator.mediaSession.setActionHandler('pause', () => {
      if (activePlayer) activePlayer.pause();
    });
  } catch (error) {
    return;
  }
}

function handlePlay(event) {
  if (event.target !== activePlayer) return;
  $('playBtn').disabled = false;
  $('pauseBtn').disabled = false;
  setStatus('Přehrává se.');
  updateMediaSession('playing');
}

function handlePause(event) {
  if (event.target !== activePlayer) return;
  $('pauseBtn').disabled = true;
  setStatus('Pozastaveno.');
  updateMediaSession('paused');
}

function handleEnded(event) {
  if (event.target !== activePlayer) return;
  $('pauseBtn').disabled = true;
  setStatus('Médium skončilo.');
  updateMediaSession('none');
}

function attachPlayerEvents(player) {
  player.addEventListener('play', handlePlay);
  player.addEventListener('pause', handlePause);
  player.addEventListener('ended', handleEnded);
  player.addEventListener('error', () => {
    if (player.getAttribute('src')) {
      setStatus('Médium se nepodařilo načíst. Zkontroluj soubor nebo odkaz.');
    }
  });
}

function renderYoutubePlaylist() {
  const list = $('youtubePlaylistList');
  list.replaceChildren();
  ytQueue.forEach((id, index) => {
    const item = document.createElement('li');
    item.textContent = `Video ${index + 1}: ${id}`;
    if (index === ytIndex) item.classList.add('active');
    list.appendChild(item);
  });
  $('youtubeNextBtn').disabled = !ytQueue.length || ytIndex >= ytQueue.length - 1;
}

function createYoutubePlayer() {
  if (ytPlayer || !window.YT) return;

  ytPlayer = new YT.Player('youtubePlayer', {
    width: '100%',
    height: '390',
    playerVars: {
      playsinline: 1,
      rel: 0
    },
    events: {
      onReady: () => {
        ytPlayerReady = true;
        $('youtubePlayBtn').disabled = false;
        $('youtubePauseBtn').disabled = false;
        if (ytQueue.length) loadYoutubeAt(ytIndex < 0 ? 0 : ytIndex);
        else setStatus('YouTube přehrávač je připraven.');
      },
      onStateChange: handleYoutubeState
    }
  });
}

function loadYoutubeAt(index) {
  if (!ytPlayerReady || index < 0 || index >= ytQueue.length) return;
  ytIndex = index;
  renderYoutubePlaylist();
  setStatus(`Načítám video ${ytIndex + 1} z ${ytQueue.length}.`);
  ytPlayer.loadVideoById(ytQueue[ytIndex]);
}

function playNextYoutube() {
  if (!ytPlayerReady || !ytQueue.length) return;

  if (ytIndex < ytQueue.length - 1) {
    loadYoutubeAt(ytIndex + 1);
  } else {
    ytIndex = ytQueue.length;
    ytPlayer.stopVideo();
    renderYoutubePlaylist();
    setStatus('Playlist skončil.');
  }
}

function handleYoutubeState(event) {
  if (!window.YT || !ytQueue.length) return;

  if (event.data === YT.PlayerState.PLAYING && ytIndex < ytQueue.length) {
    setStatus(`Přehrává se video ${ytIndex + 1} z ${ytQueue.length}.`);
  } else if (event.data === YT.PlayerState.PAUSED) {
    setStatus('Pozastaveno.');
  } else if (event.data === YT.PlayerState.ENDED) {
    if (ytIndex < ytQueue.length - 1) loadYoutubeAt(ytIndex + 1);
    else setStatus('Playlist skončil.');
  }
}

function requestYoutubeApi() {
  if (ytApiRequested) return;
  ytApiRequested = true;

  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = () => setStatus('YouTube přehrávač se nepodařilo načíst. Zkontroluj internet.');
  document.head.appendChild(script);
}

window.onYouTubeIframeAPIReady = () => {
  ytApiReady = true;
  if (ytQueue.length && !ytPlayer) createYoutubePlayer();
};

function stopYoutube() {
  if (ytPlayerReady && ytPlayer) ytPlayer.pauseVideo();
  ytQueue = [];
  ytIndex = -1;
}

function openMedia(source, title, isVideo) {
  if (activePlayer) activePlayer.pause();
  stopYoutube();
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  const nextPlayer = isVideo ? $('videoPlayer') : $('audioPlayer');
  const otherPlayer = isVideo ? $('audioPlayer') : $('videoPlayer');

  if (otherPlayer.getAttribute('src')) {
    otherPlayer.pause();
    otherPlayer.removeAttribute('src');
    otherPlayer.load();
  }
  otherPlayer.classList.add('hidden');

  activePlayer = nextPlayer;
  currentTitle = title || 'Přehrávané médium';
  activePlayer.src = source;
  activePlayer.classList.remove('hidden');
  $('startMenu').classList.add('hidden');
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('youtubePanel').classList.add('hidden');
  $('youtubeContainer').classList.add('hidden');
  $('playerContainer').classList.remove('hidden');
  $('instructionsCard').classList.remove('hidden');
  $('playBtn').disabled = false;
  $('pauseBtn').disabled = true;
  activePlayer.load();
  setStatus('Připraveno k přehrání.');
  updateMediaSession('none');
  playActive();
}

function showStartMenu() {
  if (activePlayer) activePlayer.pause();
  stopYoutube();
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('youtubePanel').classList.add('hidden');
  $('playerContainer').classList.add('hidden');
  $('youtubeContainer').classList.add('hidden');
  $('instructionsCard').classList.add('hidden');
  $('startMenu').classList.remove('hidden');
  $('fileInput').value = '';
  setStatus('');
}

function openYoutubePlaylist() {
  const ids = $('youtubeLinks').value
    .split(/\r?\n/)
    .map(line => extractVideoId(line.trim()))
    .filter(Boolean);

  if (!ids.length) {
    setStatus('Zadej alespoň jeden platný YouTube odkaz.');
    return;
  }

  if (activePlayer) activePlayer.pause();
  ytQueue = ids;
  ytIndex = 0;
  $('startMenu').classList.add('hidden');
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('youtubePanel').classList.add('hidden');
  $('playerContainer').classList.add('hidden');
  $('instructionsCard').classList.add('hidden');
  $('youtubeContainer').classList.remove('hidden');
  renderYoutubePlaylist();
  requestYoutubeApi();
  if (ytApiReady && !ytPlayer) createYoutubePlayer();
  if (ytPlayerReady) loadYoutubeAt(0);
  else setStatus('Načítám YouTube přehrávač…');
}

attachPlayerEvents($('audioPlayer'));
attachPlayerEvents($('videoPlayer'));
setupMediaSession();

$('chooseFileBtn').addEventListener('click', () => {
  $('startMenu').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('youtubePanel').classList.add('hidden');
  $('filePanel').classList.remove('hidden');
  $('fileInput').click();
});

$('chooseUrlBtn').addEventListener('click', () => {
  $('startMenu').classList.add('hidden');
  $('filePanel').classList.add('hidden');
  $('youtubePanel').classList.add('hidden');
  $('urlPanel').classList.remove('hidden');
  $('mediaUrl').focus();
});

$('chooseYoutubeBtn').addEventListener('click', () => {
  $('startMenu').classList.add('hidden');
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('youtubePanel').classList.remove('hidden');
  $('youtubeLinks').focus();
});

$('backFromFileBtn').addEventListener('click', showStartMenu);
$('backFromUrlBtn').addEventListener('click', showStartMenu);
$('backFromYoutubeBtn').addEventListener('click', showStartMenu);
$('backFromPlayerBtn').addEventListener('click', showStartMenu);
$('youtubeBackBtn').addEventListener('click', showStartMenu);

$('fileInput').addEventListener('change', event => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const objectUrl = URL.createObjectURL(file);
  openMedia(objectUrl, file.name, isVideoSource(file.name, file.type));
  currentObjectUrl = objectUrl;
});

$('loadUrlBtn').addEventListener('click', () => {
  let url;
  try {
    url = new URL($('mediaUrl').value.trim());
  } catch (error) {
    setStatus('Zadej platný odkaz na médium.');
    return;
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    setStatus('Odkaz musí začínat http:// nebo https://.');
    return;
  }

  const parts = url.pathname.split('/').filter(Boolean);
  const title = parts[parts.length - 1] || 'Přímý odkaz';
  openMedia(url.href, title, isVideoSource(url.href));
});

$('mediaUrl').addEventListener('keydown', event => {
  if (event.key === 'Enter') $('loadUrlBtn').click();
});

$('playBtn').addEventListener('click', playActive);

$('pauseBtn').addEventListener('click', () => {
  if (activePlayer) activePlayer.pause();
});

$('loadYoutubeBtn').addEventListener('click', openYoutubePlaylist);

$('youtubePlayBtn').addEventListener('click', () => {
  if (!ytPlayerReady || !ytQueue.length) return;
  if (ytIndex < 0 || ytIndex >= ytQueue.length) loadYoutubeAt(0);
  else ytPlayer.playVideo();
});

$('youtubePauseBtn').addEventListener('click', () => {
  if (ytPlayerReady && ytPlayer) ytPlayer.pauseVideo();
});

$('youtubeNextBtn').addEventListener('click', playNextYoutube);

window.addEventListener('beforeunload', () => {
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
});

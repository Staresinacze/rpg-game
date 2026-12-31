const $ = id => document.getElementById(id);

let activePlayer = null;
let currentObjectUrl = null;
let currentTitle = 'Přehrávané médium';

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

function openMedia(source, title, isVideo) {
  if (activePlayer) activePlayer.pause();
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
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('playerContainer').classList.add('hidden');
  $('instructionsCard').classList.add('hidden');
  $('startMenu').classList.remove('hidden');
  $('fileInput').value = '';
  setStatus('');
}

attachPlayerEvents($('audioPlayer'));
attachPlayerEvents($('videoPlayer'));
setupMediaSession();

$('chooseFileBtn').addEventListener('click', () => {
  $('startMenu').classList.add('hidden');
  $('urlPanel').classList.add('hidden');
  $('filePanel').classList.remove('hidden');
  $('fileInput').click();
});

$('chooseUrlBtn').addEventListener('click', () => {
  $('startMenu').classList.add('hidden');
  $('filePanel').classList.add('hidden');
  $('urlPanel').classList.remove('hidden');
  $('mediaUrl').focus();
});

$('backFromFileBtn').addEventListener('click', showStartMenu);
$('backFromUrlBtn').addEventListener('click', showStartMenu);
$('backFromPlayerBtn').addEventListener('click', showStartMenu);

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

window.addEventListener('beforeunload', () => {
  if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
});

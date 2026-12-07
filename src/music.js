/* Soundtrack manager for Grammar: Battleships.
 * - 'menu'   : The Battleship and the Whale (Splash / Loading, Main Menu, Lobby, Setup, Post-Game)
 * - 'battle' : Pirates (Active Battle OST)
 * Supports smooth crossfading, browser autoplay unlock on first gesture, and independent soundtrack mute. */

const TRACK_URLS = {
  menu: '/audio/battleship-and-the-whale.mp3',
  battle: '/audio/pirates.mp3'
};

const TARGET_VOLUME = 0.42;
const FADE_MS = 650;
const STORAGE_KEY = 'gb-music-mute';

let muted = localStorage.getItem(STORAGE_KEY) === '1';
let desiredTrack = null;
let playingTrack = null;
let needsUnlock = false;

const players = {};
const fadeTimers = {};
const listeners = new Set();

function notify() {
  listeners.forEach(fn => {
    try { fn({ muted, track: desiredTrack, needsUnlock }); } catch {}
  });
}

function getAudio(name) {
  if (!TRACK_URLS[name]) return null;
  if (!players[name]) {
    const a = new Audio(TRACK_URLS[name]);
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    players[name] = a;
  }
  return players[name];
}

function stopFade(name) {
  if (fadeTimers[name]) {
    clearInterval(fadeTimers[name]);
    delete fadeTimers[name];
  }
}

function fadeAudio(name, toVol, durMs, onDone) {
  const a = players[name];
  if (!a) { if (onDone) onDone(); return; }
  stopFade(name);
  const fromVol = a.volume;
  const steps = Math.max(1, Math.round(durMs / 25));
  let step = 0;
  fadeTimers[name] = setInterval(() => {
    step++;
    const t = Math.min(1, step / steps);
    const next = fromVol + (toVol - fromVol) * t;
    a.volume = Math.max(0, Math.min(1, next));
    if (t >= 1) {
      stopFade(name);
      if (onDone) onDone();
    }
  }, 25);
}

function startPlayback(name, restart = false) {
  if (muted || !name) return;
  const a = getAudio(name);
  if (!a) return;
  if (restart) {
    try { a.currentTime = 0; } catch {}
  }
  const p = a.play();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      needsUnlock = false;
      playingTrack = name;
      fadeAudio(name, TARGET_VOLUME, FADE_MS);
      notify();
    }).catch(() => {
      needsUnlock = true;
      notify();
    });
  } else {
    needsUnlock = false;
    playingTrack = name;
    fadeAudio(name, TARGET_VOLUME, FADE_MS);
    notify();
  }
}

export function setTrack(name, { restart = false } = {}) {
  if (!TRACK_URLS[name]) return;
  const isSame = desiredTrack === name;
  desiredTrack = name;

  if (muted) {
    notify();
    return;
  }

  const cur = players[name];
  if (isSame && playingTrack === name && cur && !cur.paused && !restart) {
    return;
  }

  // Fade out any other track
  Object.keys(players).forEach(k => {
    if (k !== name && players[k] && !players[k].paused) {
      fadeAudio(k, 0, FADE_MS, () => {
        if (desiredTrack !== k) {
          players[k].pause();
        }
      });
    }
  });

  startPlayback(name, restart);
}

export function isMusicMuted() {
  return muted;
}

export function toggleMusicMute() {
  muted = !muted;
  localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  if (muted) {
    needsUnlock = false;
    Object.keys(players).forEach(k => {
      stopFade(k);
      if (players[k]) {
        players[k].volume = 0;
        players[k].pause();
      }
    });
    playingTrack = null;
  } else if (desiredTrack) {
    startPlayback(desiredTrack, false);
  }
  notify();
  return muted;
}

export function unlockMusic() {
  if (muted || !desiredTrack) return;
  const a = players[desiredTrack];
  if (!a || a.paused || needsUnlock) {
    startPlayback(desiredTrack, false);
  }
}

export function subscribeMusic(fn) {
  listeners.add(fn);
  fn({ muted, track: desiredTrack, needsUnlock });
  return () => listeners.delete(fn);
}

// Automatically unlock audio on first user gesture if browser blocked initial autoplay
function handleFirstGesture(e) {
  if (e && e.target && typeof e.target.closest === 'function' && e.target.closest('#btn-music-float, #btn-music-mute')) {
    return;
  }
  if (!muted && desiredTrack) {
    const a = players[desiredTrack];
    if (!a || a.paused || needsUnlock) {
      startPlayback(desiredTrack, false);
    }
  }
}

['pointerdown', 'keydown', 'touchstart', 'click'].forEach(evt => {
  window.addEventListener(evt, handleFirstGesture, { capture: true, passive: true });
});

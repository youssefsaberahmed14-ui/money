/**
 * CashFlow - Authentication Module
 * PIN-based authentication with auto-lock and data encryption.
 * @module auth
 */

import { getSetting, setSetting } from './db.js';

const AUTO_LOCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
let lockTimer = null;
let _isLocked = true;
let _onLockChange = null;

/**
 * Hash a PIN using SHA-256.
 * @param {string} pin
 * @returns {Promise<string>} Hex hash
 */
async function hashPIN(pin) {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin + 'cashflow_salt_2025');

  if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function') {
    try {
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
      console.warn('crypto.subtle.digest unavailable, using fallback SHA-256:', error);
    }
  }

  return sha256Fallback(data);
}

function sha256Fallback(data) {
  if (typeof data === 'string') {
    data = new TextEncoder().encode(data);
  }

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  const l = data.length * 8;
  const withPadding = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  withPadding.set(data);
  withPadding[data.length] = 0x80;
  const view = new DataView(withPadding.buffer);
  view.setUint32(withPadding.length - 4, l, false);

  function rotr(value, shift) {
    return (value >>> shift) | (value << (32 - shift));
  }

  function choice(x, y, z) {
    return (x & y) ^ (~x & z);
  }

  function majority(x, y, z) {
    return (x & y) ^ (x & z) ^ (y & z);
  }

  function sigma0(x) {
    return rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22);
  }

  function sigma1(x) {
    return rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25);
  }

  function gamma0(x) {
    return rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
  }

  function gamma1(x) {
    return rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10);
  }

  const W = new Uint32Array(64);

  for (let i = 0; i < withPadding.length; i += 64) {
    for (let t = 0; t < 16; t++) {
      W[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      W[t] = (gamma1(W[t - 2]) + W[t - 7] + gamma0(W[t - 15]) + W[t - 16]) >>> 0;
    }

    let a = H[0];
    let b = H[1];
    let c = H[2];
    let d = H[3];
    let e = H[4];
    let f = H[5];
    let g = H[6];
    let h = H[7];

    for (let t = 0; t < 64; t++) {
      const T1 = (h + sigma1(e) + choice(e, f, g) + K[t] + W[t]) >>> 0;
      const T2 = (sigma0(a) + majority(a, b, c)) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + T1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (T1 + T2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map(h => h.toString(16).padStart(8, '0')).join('');
}

/**
 * Check if a PIN has been set up.
 * @returns {Promise<boolean>}
 */
export async function hasPIN() {
  const pinHash = await getSetting('pin_hash');
  return !!pinHash;
}

/**
 * Set up a new PIN.
 * @param {string} pin - 4-digit PIN
 * @returns {Promise<void>}
 */
export async function setupPIN(pin) {
  if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
    throw new Error('PIN must be exactly 4 digits');
  }
  const hash = await hashPIN(pin);
  await setSetting('pin_hash', hash);
}

/**
 * Verify a PIN against the stored hash.
 * @param {string} pin
 * @returns {Promise<boolean>}
 */
export async function verifyPIN(pin) {
  const storedHash = await getSetting('pin_hash');
  if (!storedHash) return false;
  const inputHash = await hashPIN(pin);
  return storedHash === inputHash;
}

/**
 * Change the PIN (requires old PIN verification).
 * @param {string} oldPin
 * @param {string} newPin
 * @returns {Promise<boolean>}
 */
export async function changePIN(oldPin, newPin) {
  const valid = await verifyPIN(oldPin);
  if (!valid) return false;
  await setupPIN(newPin);
  return true;
}

/**
 * Lock the app.
 */
export function lockApp() {
  _isLocked = true;
  clearAutoLockTimer();
  if (_onLockChange) _onLockChange(true);
}

/**
 * Unlock the app and start auto-lock timer.
 */
export function unlockApp() {
  _isLocked = false;
  resetAutoLockTimer();
  if (_onLockChange) _onLockChange(false);
}

/**
 * Check if the app is currently locked.
 * @returns {boolean}
 */
export function isLocked() {
  return _isLocked;
}

/**
 * Set a callback for lock state changes.
 * @param {Function} callback
 */
export function onLockChange(callback) {
  _onLockChange = callback;
}

/**
 * Reset the auto-lock inactivity timer.
 */
export function resetAutoLockTimer() {
  clearAutoLockTimer();
  lockTimer = setTimeout(() => {
    lockApp();
  }, AUTO_LOCK_TIMEOUT);
}

/**
 * Clear the auto-lock timer.
 */
function clearAutoLockTimer() {
  if (lockTimer) {
    clearTimeout(lockTimer);
    lockTimer = null;
  }
}

/**
 * Set up activity listeners to reset the auto-lock timer.
 */
export function setupActivityListeners() {
  const events = ['mousedown', 'touchstart', 'keydown', 'scroll'];
  events.forEach(event => {
    document.addEventListener(event, () => {
      if (!_isLocked) {
        resetAutoLockTimer();
      }
    }, { passive: true });
  });

  // Lock when tab is hidden for too long
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !_isLocked) {
      // Start a shorter timer when tab is hidden
      clearAutoLockTimer();
      lockTimer = setTimeout(() => {
        lockApp();
      }, 60000); // 1 minute when hidden
    } else if (!document.hidden && !_isLocked) {
      resetAutoLockTimer();
    }
  });
}

/**
 * Render the lock screen.
 * @param {HTMLElement} container
 * @param {'verify'|'setup'|'confirm'} mode
 * @returns {Promise<boolean>} Resolves when PIN is verified/set up
 */
export function renderLockScreen(container, mode = 'verify') {
  return new Promise((resolve) => {
    let enteredPIN = '';
    let firstPIN = ''; // For confirm mode
    let currentMode = mode;

    const titles = {
      verify: 'Enter your PIN',
      setup: 'Create a PIN',
      confirm: 'Confirm your PIN',
    };

    const subtitles = {
      verify: 'Enter your 4-digit PIN to unlock',
      setup: 'Set a 4-digit PIN to secure your data',
      confirm: 'Enter the PIN again to confirm',
    };

    const lockScreen = document.createElement('div');
    lockScreen.className = 'lock-screen';
    lockScreen.innerHTML = `
      <div class="lock-screen-content">
        <div class="lock-icon">🔐</div>
        <h2 class="pin-title" id="pin-title">${titles[currentMode]}</h2>
        <p class="pin-subtitle" id="pin-subtitle">${subtitles[currentMode]}</p>
        <div class="pin-dots" id="pin-dots">
          <div class="pin-dot" data-index="0"></div>
          <div class="pin-dot" data-index="1"></div>
          <div class="pin-dot" data-index="2"></div>
          <div class="pin-dot" data-index="3"></div>
        </div>
        <p class="pin-error" id="pin-error"></p>
        <div class="pin-keypad">
          ${[1,2,3,4,5,6,7,8,9,'','0','⌫'].map(key => {
            if (key === '') return '<div class="pin-key empty"></div>';
            if (key === '⌫') return `<div class="pin-key backspace" data-key="backspace">⌫</div>`;
            return `<div class="pin-key" data-key="${key}">${key}</div>`;
          }).join('')}
        </div>
      </div>
    `;

    container.appendChild(lockScreen);

    const dots = lockScreen.querySelectorAll('.pin-dot');
    const errorEl = lockScreen.querySelector('#pin-error');
    const titleEl = lockScreen.querySelector('#pin-title');
    const subtitleEl = lockScreen.querySelector('#pin-subtitle');

    function updateDots() {
      dots.forEach((dot, i) => {
        dot.classList.toggle('filled', i < enteredPIN.length);
        dot.classList.remove('error');
      });
    }

    function showError(message) {
      errorEl.textContent = message;
      errorEl.classList.add('visible');
      dots.forEach(dot => dot.classList.add('error'));
      lockScreen.querySelector('.pin-dots').classList.add('animate-shake');
      setTimeout(() => {
        lockScreen.querySelector('.pin-dots').classList.remove('animate-shake');
        errorEl.classList.remove('visible');
        enteredPIN = '';
        updateDots();
      }, 800);
    }

    async function handleComplete() {
      if (currentMode === 'verify') {
        const valid = await verifyPIN(enteredPIN);
        if (valid) {
          unlockApp();
          lockScreen.classList.add('lock-screen-exit');
          setTimeout(() => {
            lockScreen.remove();
            resolve(true);
          }, 400);
        } else {
          showError('Wrong PIN. Try again.');
        }
      } else if (currentMode === 'setup') {
        firstPIN = enteredPIN;
        enteredPIN = '';
        currentMode = 'confirm';
        titleEl.textContent = titles.confirm;
        subtitleEl.textContent = subtitles.confirm;
        updateDots();
      } else if (currentMode === 'confirm') {
        if (enteredPIN === firstPIN) {
          await setupPIN(enteredPIN);
          unlockApp();
          lockScreen.classList.add('lock-screen-exit');
          setTimeout(() => {
            lockScreen.remove();
            resolve(true);
          }, 400);
        } else {
          showError('PINs don\'t match. Try again.');
          currentMode = 'setup';
          firstPIN = '';
          titleEl.textContent = titles.setup;
          subtitleEl.textContent = subtitles.setup;
        }
      }
    }

    lockScreen.addEventListener('click', (e) => {
      const key = e.target.closest('.pin-key');
      if (!key || key.classList.contains('empty')) return;

      // Ripple effect
      key.classList.add('pin-key-press');
      setTimeout(() => key.classList.remove('pin-key-press'), 200);

      const value = key.dataset.key;

      if (value === 'backspace') {
        enteredPIN = enteredPIN.slice(0, -1);
        updateDots();
      } else if (enteredPIN.length < 4) {
        enteredPIN += value;
        updateDots();

        if (enteredPIN.length === 4) {
          setTimeout(handleComplete, 200);
        }
      }
    });
  });
}

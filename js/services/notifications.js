/**
 * @fileoverview In-app notification system for CashFlow.
 * Provides toast messages, browser push notifications, and a
 * notification center with badge count and observer pattern.
 * @module services/notifications
 */

/* ──────────────────────────────────────────────
 * Internal State
 * ────────────────────────────────────────────── */

/** @type {Array<AppNotification>} */
let _notifications = [];

/** @type {Set<Function>} Subscriber callbacks */
const _listeners = new Set();

/**
 * @typedef {Object} AppNotification
 * @property {string}  id        - Unique identifier.
 * @property {string}  title     - Notification title.
 * @property {string}  body      - Notification body text.
 * @property {'info'|'success'|'warning'|'error'} type - Notification type.
 * @property {Date}    timestamp - When the notification was created.
 * @property {boolean} read      - Whether the notification has been read.
 */

/* ──────────────────────────────────────────────
 * Toast Configuration
 * ────────────────────────────────────────────── */

/** Icon map for toast types */
const TOAST_ICONS = {
  success: '✓',
  error: '✕',
  warning: '⚠',
  info: 'ℹ',
};

/** Background color map for toast types */
const TOAST_COLORS = {
  success: { bg: 'rgba(16, 185, 129, 0.95)', border: '#10B981' },
  error:   { bg: 'rgba(239, 68, 68, 0.95)',   border: '#EF4444' },
  warning: { bg: 'rgba(245, 158, 11, 0.95)',  border: '#F59E0B' },
  info:    { bg: 'rgba(59, 130, 246, 0.95)',   border: '#3B82F6' },
};

/* ──────────────────────────────────────────────
 * Toast Container (lazy-created)
 * ────────────────────────────────────────────── */

/**
 * Returns the toast container element, creating it on first use.
 * @private
 * @returns {HTMLElement}
 */
function _getToastContainer() {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.style.cssText = `
      position: fixed;
      top: env(safe-area-inset-top, 16px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 10000;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      pointer-events: none;
      width: 100%;
      max-width: 420px;
      padding: 16px;
      box-sizing: border-box;
    `;
    document.body.appendChild(container);

    // Inject toast animation styles
    if (!document.getElementById('cashflow-toast-styles')) {
      const style = document.createElement('style');
      style.id = 'cashflow-toast-styles';
      style.textContent = `
        @keyframes cashflow-toast-in {
          from {
            transform: translateY(-100%) scale(0.95);
            opacity: 0;
          }
          to {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
        @keyframes cashflow-toast-out {
          from {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
          to {
            transform: translateY(-100%) scale(0.95);
            opacity: 0;
          }
        }
      `;
      document.head.appendChild(style);
    }
  }
  return container;
}

/* ──────────────────────────────────────────────
 * Public API — Toast
 * ────────────────────────────────────────────── */

/**
 * Displays an animated toast notification.
 *
 * @param {string} message - The message text.
 * @param {'success'|'error'|'warning'|'info'} [type='info'] - Toast type.
 * @param {number} [duration=3000] - Time in ms before auto-dismiss.
 *
 * @example
 * showToast('Transaction saved!', 'success');
 * showToast('Network error', 'error', 5000);
 */
export function showToast(message, type = 'info', duration = 3000) {
  const container = _getToastContainer();
  const colors = TOAST_COLORS[type] || TOAST_COLORS.info;
  const icon = TOAST_ICONS[type] || TOAST_ICONS.info;

  const toast = document.createElement('div');
  toast.style.cssText = `
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 20px;
    border-radius: 12px;
    background: ${colors.bg};
    border: 1px solid ${colors.border};
    color: #FFFFFF;
    font-family: 'Inter', -apple-system, sans-serif;
    font-size: 14px;
    font-weight: 500;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    backdrop-filter: blur(12px);
    pointer-events: all;
    animation: cashflow-toast-in 300ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
    cursor: pointer;
    max-width: 100%;
    word-break: break-word;
  `;

  // Icon element
  const iconEl = document.createElement('span');
  iconEl.textContent = icon;
  iconEl.style.cssText = `
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.2);
    font-size: 12px;
  `;

  // Message element
  const msgEl = document.createElement('span');
  msgEl.textContent = message;
  msgEl.style.flex = '1';

  toast.appendChild(iconEl);
  toast.appendChild(msgEl);
  container.appendChild(toast);

  // Dismiss on click
  toast.addEventListener('click', () => _dismissToast(toast));

  // Auto-dismiss
  setTimeout(() => _dismissToast(toast), duration);
}

/**
 * Dismisses a toast with an exit animation.
 * @private
 * @param {HTMLElement} toast
 */
function _dismissToast(toast) {
  if (toast._dismissing) return;
  toast._dismissing = true;
  toast.style.animation = 'cashflow-toast-out 250ms cubic-bezier(0.32, 0.72, 0, 1) forwards';
  toast.addEventListener('animationend', () => toast.remove());
  // Safety fallback
  setTimeout(() => toast.remove(), 300);
}

/* ──────────────────────────────────────────────
 * Public API — Browser Notifications
 * ────────────────────────────────────────────── */

/**
 * Requests permission to display browser push notifications.
 *
 * @returns {Promise<boolean>} True if permission was granted.
 */
export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    console.warn('[CashFlow] Browser does not support notifications');
    return false;
  }

  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  const result = await Notification.requestPermission();
  return result === 'granted';
}

/**
 * Sends a browser push notification. Falls back to an in-app toast
 * if the Notification API is not available or permission is denied.
 *
 * @param {string} title - Notification title.
 * @param {string} body  - Notification body.
 * @param {Object} [options={}] - Additional Notification API options (icon, tag, etc.).
 */
export function sendPushNotification(title, body, options = {}) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: options.icon || '/icons/icon-192.png',
        badge: options.badge || '/icons/badge-72.png',
        tag: options.tag || `cashflow-${Date.now()}`,
        ...options,
      });
      return;
    } catch {
      // Falls through to toast fallback
    }
  }

  // Fallback: in-app toast
  showToast(`${title}: ${body}`, 'info');
}

/* ──────────────────────────────────────────────
 * Public API — Notification Center
 * ────────────────────────────────────────────── */

/**
 * Adds a notification to the internal store and notifies subscribers.
 *
 * @param {AppNotification} notification - The notification object.
 */
export function addNotification(notification) {
  const record = {
    id: notification.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: notification.title || '',
    body: notification.body || '',
    type: notification.type || 'info',
    timestamp: notification.timestamp ? new Date(notification.timestamp) : new Date(),
    read: notification.read || false,
  };

  _notifications.unshift(record);
  _emit();
}

/**
 * Returns all stored notifications, newest first.
 *
 * @returns {AppNotification[]} Copy of the notifications array.
 */
export function getNotifications() {
  return [..._notifications];
}

/**
 * Returns the count of unread notifications.
 *
 * @returns {number}
 */
export function getUnreadCount() {
  return _notifications.filter((n) => !n.read).length;
}

/**
 * Marks a specific notification as read.
 *
 * @param {string} id - Notification ID to mark as read.
 */
export function markAsRead(id) {
  const notification = _notifications.find((n) => n.id === id);
  if (notification && !notification.read) {
    notification.read = true;
    _emit();
  }
}

/**
 * Marks all notifications as read.
 */
export function markAllAsRead() {
  let changed = false;
  for (const n of _notifications) {
    if (!n.read) {
      n.read = true;
      changed = true;
    }
  }
  if (changed) _emit();
}

/**
 * Removes all notifications from the store.
 */
export function clearNotifications() {
  if (_notifications.length > 0) {
    _notifications = [];
    _emit();
  }
}

/**
 * Registers a callback to be invoked whenever notifications change.
 *
 * @param {Function} callback - Called with the current notifications array.
 * @returns {Function} Unsubscribe function — call it to stop receiving updates.
 *
 * @example
 * const unsub = onNotificationChange((notifications) => {
 *   badge.textContent = notifications.filter(n => !n.read).length;
 * });
 * // Later: unsub();
 */
export function onNotificationChange(callback) {
  _listeners.add(callback);
  return () => _listeners.delete(callback);
}

/* ──────────────────────────────────────────────
 * Private — Observer Emit
 * ────────────────────────────────────────────── */

/**
 * Notifies all subscribers with the current notifications state.
 * @private
 */
function _emit() {
  const snapshot = getNotifications();
  for (const cb of _listeners) {
    try {
      cb(snapshot);
    } catch (err) {
      console.error('[CashFlow Notifications] Listener error:', err);
    }
  }
}

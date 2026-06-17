/**
 * @fileoverview DOM animation utilities for CashFlow.
 * Provides smooth, performant animations using requestAnimationFrame
 * and CSS transitions. All functions return Promises for chaining.
 * @module utils/animations
 */

/**
 * Easing function: easeOutExpo — fast start, smooth deceleration.
 * @private
 * @param {number} t - Progress 0–1.
 * @returns {number} Eased value 0–1.
 */
function _easeOutExpo(t) {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Animates an element's text content from 0 to a target numeric value.
 * Uses requestAnimationFrame with easeOutExpo easing.
 *
 * @param {HTMLElement} element - The DOM element whose textContent to animate.
 * @param {number} targetValue - The final numeric value.
 * @param {number} [duration=1000] - Animation duration in milliseconds.
 * @param {string} [prefix=''] - Text prepended to the number (e.g. 'EGP ').
 * @param {string} [suffix=''] - Text appended to the number.
 * @returns {Promise<void>} Resolves when the animation completes.
 *
 * @example
 * await animateCounter(el, 1500, 800, 'EGP ', '');
 */
export function animateCounter(element, targetValue, duration = 1000, prefix = '', suffix = '') {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    const startTime = performance.now();
    const startValue = 0;

    /**
     * Determines decimal places from the target value.
     * @returns {number}
     */
    const decimals = Number.isInteger(targetValue) ? 0 : 2;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = _easeOutExpo(progress);

      const current = startValue + (targetValue - startValue) * eased;
      const formatted = current.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

      element.textContent = `${prefix}${formatted}${suffix}`;

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        element.textContent = `${prefix}${targetValue.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}${suffix}`;
        resolve();
      }
    }

    requestAnimationFrame(tick);
  });
}

/**
 * Animates an element's width (progress bar) from current to target percentage.
 *
 * @param {HTMLElement} element - The progress bar element.
 * @param {number} targetPercent - Target width percentage (0–100).
 * @param {number} [duration=800] - Animation duration in milliseconds.
 * @returns {Promise<void>} Resolves when the animation completes.
 */
export function animateProgress(element, targetPercent, duration = 800) {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    const startTime = performance.now();
    const startPercent = parseFloat(element.style.width) || 0;

    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = _easeOutExpo(progress);

      const current = startPercent + (targetPercent - startPercent) * eased;
      element.style.width = `${current}%`;

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        element.style.width = `${targetPercent}%`;
        resolve();
      }
    }

    requestAnimationFrame(tick);
  });
}

/**
 * Fades an element in by transitioning opacity from 0 to 1.
 *
 * @param {HTMLElement} element - The DOM element to fade in.
 * @param {number} [duration=300] - Transition duration in milliseconds.
 * @returns {Promise<void>} Resolves when the transition completes.
 */
export function fadeIn(element, duration = 300) {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    element.style.opacity = '0';
    element.style.display = '';
    element.style.transition = `opacity ${duration}ms ease`;

    // Force reflow so the browser registers the initial opacity
    void element.offsetHeight;

    element.style.opacity = '1';

    const onEnd = () => {
      element.removeEventListener('transitionend', onEnd);
      resolve();
    };
    element.addEventListener('transitionend', onEnd);

    // Safety timeout in case transitionend doesn't fire
    setTimeout(resolve, duration + 50);
  });
}

/**
 * Fades an element out by transitioning opacity from current to 0.
 *
 * @param {HTMLElement} element - The DOM element to fade out.
 * @param {number} [duration=300] - Transition duration in milliseconds.
 * @returns {Promise<void>} Resolves when the transition completes.
 */
export function fadeOut(element, duration = 300) {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    element.style.transition = `opacity ${duration}ms ease`;

    // Force reflow
    void element.offsetHeight;

    element.style.opacity = '0';

    const onEnd = () => {
      element.removeEventListener('transitionend', onEnd);
      element.style.display = 'none';
      resolve();
    };
    element.addEventListener('transitionend', onEnd);

    setTimeout(() => {
      element.style.display = 'none';
      resolve();
    }, duration + 50);
  });
}

/**
 * Slides an element up from below the viewport (for bottom sheets / modals).
 * Assumes the element has a transform translateY(100%) initially or will be set.
 *
 * @param {HTMLElement} element - The DOM element to slide up.
 * @param {number} [duration=300] - Transition duration in milliseconds.
 * @returns {Promise<void>} Resolves when the transition completes.
 */
export function slideUp(element, duration = 300) {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    element.style.display = '';
    element.style.transform = 'translateY(100%)';
    element.style.transition = `transform ${duration}ms cubic-bezier(0.32, 0.72, 0, 1)`;

    // Force reflow
    void element.offsetHeight;

    element.style.transform = 'translateY(0)';

    const onEnd = () => {
      element.removeEventListener('transitionend', onEnd);
      resolve();
    };
    element.addEventListener('transitionend', onEnd);

    setTimeout(resolve, duration + 50);
  });
}

/**
 * Slides an element down out of view (dismissing bottom sheets / modals).
 *
 * @param {HTMLElement} element - The DOM element to slide down.
 * @param {number} [duration=300] - Transition duration in milliseconds.
 * @returns {Promise<void>} Resolves when the transition completes.
 */
export function slideDown(element, duration = 300) {
  return new Promise((resolve) => {
    if (!element) { resolve(); return; }

    element.style.transition = `transform ${duration}ms cubic-bezier(0.32, 0.72, 0, 1)`;

    // Force reflow
    void element.offsetHeight;

    element.style.transform = 'translateY(100%)';

    const onEnd = () => {
      element.removeEventListener('transitionend', onEnd);
      element.style.display = 'none';
      resolve();
    };
    element.addEventListener('transitionend', onEnd);

    setTimeout(() => {
      element.style.display = 'none';
      resolve();
    }, duration + 50);
  });
}

/**
 * Applies a staggered fadeInUp animation to children matching a selector.
 * Each child appears sequentially with the given delay between them.
 *
 * @param {HTMLElement} parent - The parent container element.
 * @param {string} selector - CSS selector to match children.
 * @param {number} [delay=50] - Delay in milliseconds between each child's animation.
 */
export function staggerChildren(parent, selector, delay = 50) {
  if (!parent) return;

  const children = parent.querySelectorAll(selector);

  children.forEach((child, index) => {
    child.style.opacity = '0';
    child.style.transform = 'translateY(20px)';
    child.style.transition = `opacity 400ms ease, transform 400ms ease`;
    child.style.transitionDelay = `${index * delay}ms`;

    // Force reflow
    void child.offsetHeight;

    // Use rAF to ensure initial styles are painted before animating
    requestAnimationFrame(() => {
      child.style.opacity = '1';
      child.style.transform = 'translateY(0)';
    });
  });
}

/**
 * Creates a Material Design-style ripple effect at the click/touch point.
 * Appends a temporary span to the event target and removes it after animation.
 *
 * @param {MouseEvent|TouchEvent} event - The click or touch event.
 */
export function rippleEffect(event) {
  const target = event.currentTarget || event.target;
  if (!target) return;

  // Ensure parent can contain absolute positioned ripple
  const position = getComputedStyle(target).position;
  if (position !== 'relative' && position !== 'absolute' && position !== 'fixed') {
    target.style.position = 'relative';
  }
  target.style.overflow = 'hidden';

  const rect = target.getBoundingClientRect();

  // Support touch events
  const clientX = event.touches ? event.touches[0].clientX : event.clientX;
  const clientY = event.touches ? event.touches[0].clientY : event.clientY;

  const x = clientX - rect.left;
  const y = clientY - rect.top;

  // Ripple radius should cover the entire element
  const radius = Math.max(
    Math.hypot(x, y),
    Math.hypot(rect.width - x, y),
    Math.hypot(x, rect.height - y),
    Math.hypot(rect.width - x, rect.height - y)
  );

  const ripple = document.createElement('span');
  ripple.style.cssText = `
    position: absolute;
    top: ${y - radius}px;
    left: ${x - radius}px;
    width: ${radius * 2}px;
    height: ${radius * 2}px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.2);
    transform: scale(0);
    animation: cashflow-ripple 600ms ease-out forwards;
    pointer-events: none;
    z-index: 1;
  `;

  // Inject keyframes if not already present
  if (!document.getElementById('cashflow-ripple-styles')) {
    const style = document.createElement('style');
    style.id = 'cashflow-ripple-styles';
    style.textContent = `
      @keyframes cashflow-ripple {
        to {
          transform: scale(1);
          opacity: 0;
        }
      }
    `;
    document.head.appendChild(style);
  }

  target.appendChild(ripple);

  // Clean up after animation
  ripple.addEventListener('animationend', () => {
    ripple.remove();
  });
}

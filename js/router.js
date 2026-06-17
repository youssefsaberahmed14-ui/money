/**
 * CashFlow - SPA Router
 * Hash-based client-side router with page transitions.
 * @module router
 */

/** @type {Object<string, {render: Function, init: Function, destroy: Function}>} */
let routes = {};

/** @type {string} */
let currentRoute = '';

/** @type {{render: Function, init: Function, destroy: Function}|null} */
let currentComponent = null;

/** @type {HTMLElement|null} */
let contentContainer = null;

/** @type {Function[]} */
let changeListeners = [];

/** @type {string} */
let defaultRoute = '#dashboard';

/**
 * Initialize the router.
 * @param {Object<string, Object>} routeMap - Map of hash routes to components
 * @param {HTMLElement} container - Container element for page content
 * @param {string} [defaultHash='#dashboard'] - Default route
 */
export function initRouter(routeMap, container, defaultHash = '#dashboard') {
  routes = routeMap;
  contentContainer = container;
  defaultRoute = defaultHash;

  // Listen for hash changes
  window.addEventListener('hashchange', handleRouteChange);

  // Handle initial route
  if (!window.location.hash || !routes[window.location.hash]) {
    window.location.hash = defaultRoute;
  } else {
    handleRouteChange();
  }
}

/**
 * Handle route changes with page transitions.
 */
async function handleRouteChange() {
  const hash = window.location.hash || defaultRoute;

  // Don't re-render same route
  if (hash === currentRoute) return;

  const component = routes[hash];
  if (!component) {
    console.warn(`No route found for: ${hash}`);
    window.location.hash = defaultRoute;
    return;
  }

  // Destroy current component
  if (currentComponent && currentComponent.destroy) {
    try {
      currentComponent.destroy();
    } catch (e) {
      console.error('Error destroying component:', e);
    }
  }

  // Page transition: fade out
  if (contentContainer.children.length > 0) {
    const oldPage = contentContainer.children[0];
    if (oldPage) {
      oldPage.classList.add('page-exit');
      await new Promise(resolve => setTimeout(resolve, 150));
    }
  }

  // Clear container
  contentContainer.innerHTML = '';

  // Render new component
  try {
    const pageEl = component.render(contentContainer);
    if (pageEl) {
      pageEl.classList.add('page', 'page-enter');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          pageEl.classList.remove('page-enter');
          pageEl.classList.add('page-enter-active');
        });
      });
    }

    // Initialize component
    if (component.init) {
      await component.init();
    }
  } catch (e) {
    console.error(`Error rendering route ${hash}:`, e);
    contentContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3 class="empty-title">Something went wrong</h3>
        <p class="empty-text">${e.message}</p>
      </div>
    `;
  }

  // Update state
  const previousRoute = currentRoute;
  currentRoute = hash;
  currentComponent = component;

  // Notify listeners
  changeListeners.forEach(fn => fn(hash, previousRoute));
}

/**
 * Navigate to a route.
 * @param {string} hash - Route hash (e.g., '#dashboard')
 */
export function navigate(hash) {
  if (!hash.startsWith('#')) hash = '#' + hash;
  window.location.hash = hash;
}

/**
 * Get the current route hash.
 * @returns {string}
 */
export function getCurrentRoute() {
  return currentRoute || window.location.hash || defaultRoute;
}

/**
 * Register a route change listener.
 * @param {Function} callback - Called with (newRoute, previousRoute)
 * @returns {Function} Unsubscribe function
 */
export function onRouteChange(callback) {
  changeListeners.push(callback);
  return () => {
    changeListeners = changeListeners.filter(fn => fn !== callback);
  };
}

/**
 * Check if a route is the current route.
 * @param {string} hash
 * @returns {boolean}
 */
export function isCurrentRoute(hash) {
  return currentRoute === hash;
}

/**
 * Destroy the router and clean up.
 */
export function destroyRouter() {
  window.removeEventListener('hashchange', handleRouteChange);
  changeListeners = [];
  if (currentComponent && currentComponent.destroy) {
    currentComponent.destroy();
  }
  currentComponent = null;
  currentRoute = '';
}

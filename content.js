/*
 * Twitter/X Feed Blocker — Content Script
 *
 * Detects SPA navigation and toggles a `tfb-home-feed` class on <body>
 * so the CSS hiding rules only activate on the home page.
 * Runs at document_start, so we wait for <body> to exist.
 */
(function () {
  "use strict";

  const REPLACEMENT_ID = "tfb-replacement";
  const BODY_CLASS = "tfb-home-feed";

  /** Returns true if the current URL is the home feed (/ or /home). */
  function isHomeFeed() {
    const path = location.pathname;
    return path === "/" || path === "/home";
  }

  /** Injects the replacement message into the primary column. */
  function injectReplacement() {
    if (document.getElementById(REPLACEMENT_ID)) return;
    const primaryColumn = document.querySelector(
      '[data-testid="primaryColumn"]'
    );
    if (!primaryColumn) return;

    const container = document.createElement("div");
    container.id = REPLACEMENT_ID;
    container.innerHTML =
      '<div class="tfb-icon">\u{1F6E1}\uFE0F</div>' +
      '<div class="tfb-title">Feed hidden</div>' +
      '<div class="tfb-subtitle">' +
      "Your home timeline is hidden by Twitter/X Feed Blocker. " +
      "Use the sidebar to navigate to Messages, Notifications, Search, or Profiles." +
      "</div>" +
      '<div class="tfb-nav-hints">' +
      "To disable, visit chrome://extensions and toggle this extension off." +
      "</div>";

    primaryColumn.prepend(container);
  }

  /** Removes the replacement message if present. */
  function removeReplacement() {
    const el = document.getElementById(REPLACEMENT_ID);
    if (el) el.remove();
  }

  /** Tell the background worker to block/unblock video.twimg.com. */
  var lastBlockingState = null;
  function setMediaBlocking(enabled) {
    if (enabled === lastBlockingState) return;
    lastBlockingState = enabled;
    chrome.runtime.sendMessage({ type: "tfb-set-blocking", enabled: enabled });
  }

  /** Applies the correct state based on current URL. */
  function applyState() {
    var home = isHomeFeed();
    setMediaBlocking(home);

    if (!document.body) return;

    if (home) {
      document.body.classList.add(BODY_CLASS);
      injectReplacement();
    } else {
      document.body.classList.remove(BODY_CLASS);
      removeReplacement();
    }
  }

  // === History API patching ===
  // Wrap pushState/replaceState so we detect SPA navigations.
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;

  history.pushState = function () {
    originalPushState.apply(this, arguments);
    window.dispatchEvent(new Event("locationchange"));
  };

  history.replaceState = function () {
    originalReplaceState.apply(this, arguments);
    window.dispatchEvent(new Event("locationchange"));
  };

  window.addEventListener("popstate", function () {
    window.dispatchEvent(new Event("locationchange"));
  });

  window.addEventListener("locationchange", applyState);

  // Send blocking state immediately (before body exists)
  setMediaBlocking(isHomeFeed());

  // === Wait for <body> to exist (script runs at document_start) ===
  function onBodyReady() {
    applyState();

    // MutationObserver: watch for the primary column to appear
    // (Twitter loads content asynchronously)
    const observer = new MutationObserver(function () {
      if (isHomeFeed()) {
        const primaryColumn = document.querySelector(
          '[data-testid="primaryColumn"]'
        );
        if (primaryColumn && !document.getElementById(REPLACEMENT_ID)) {
          injectReplacement();
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    // Auto-disconnect after 10 seconds to avoid performance overhead
    setTimeout(function () {
      observer.disconnect();
    }, 10000);
  }

  if (document.body) {
    onBodyReady();
  } else {
    // Observe <html> until <body> appears
    const htmlObserver = new MutationObserver(function () {
      if (document.body) {
        htmlObserver.disconnect();
        onBodyReady();
      }
    });
    htmlObserver.observe(document.documentElement, { childList: true });
  }
})();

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

  /** Active MutationObserver for watching primaryColumn appearance. */
  var columnObserver = null;

  /** Returns true if the current URL is a page we fully blank out. */
  function isBlockedPage() {
    const path = location.pathname;
    return (
      path === "/" ||
      path === "/home" ||
      path.startsWith("/explore") ||
      path.startsWith("/compose/") ||
      path.endsWith("/communities/explore")
    );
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
    const imgURL = chrome.runtime.getURL("aqua.png");
    container.innerHTML =
      '<img class="tfb-icon" src="' + imgURL + '" alt="" />' +
      '<div class="tfb-title">Nothing to see here</div>' +
      '<div class="tfb-subtitle">' +
      "Go outside, call a friend, read a book. " +
      "Your future self will thank you." +
      "</div>";

    primaryColumn.prepend(container);
  }

  /** Removes the replacement message if present. */
  function removeReplacement() {
    const el = document.getElementById(REPLACEMENT_ID);
    if (el) el.remove();
  }

  /** Stops any active column observer. */
  function stopColumnObserver() {
    if (columnObserver) {
      columnObserver.disconnect();
      columnObserver = null;
    }
  }

  /**
   * Starts a MutationObserver that watches for the primary column to appear
   * and injects the replacement. Re-created on each navigation to /home
   * so it works across SPA navigations.
   */
  function startColumnObserver() {
    stopColumnObserver();
    if (!document.body) return;

    columnObserver = new MutationObserver(function () {
      if (!isBlockedPage()) return;
      var primaryColumn = document.querySelector(
        '[data-testid="primaryColumn"]'
      );
      if (primaryColumn && !document.getElementById(REPLACEMENT_ID)) {
        injectReplacement();
      }
    });

    columnObserver.observe(document.body, { childList: true, subtree: true });
  }

  /** Applies the correct state based on current URL. */
  function applyState() {
    if (!document.body) return;

    if (isBlockedPage()) {
      document.body.classList.add(BODY_CLASS);
      injectReplacement();
      // Always observe — Twitter may re-render primaryColumn after
      // our initial injection, removing #tfb-replacement.
      startColumnObserver();
    } else {
      document.body.classList.remove(BODY_CLASS);
      removeReplacement();
      stopColumnObserver();
    }
  }

  // === SPA navigation detection ===
  // Content scripts run in an isolated world — patching history.pushState
  // here does NOT intercept calls from Twitter's main-world JS.
  // Instead, poll location.pathname to reliably detect all navigations.
  window.addEventListener("popstate", applyState);

  var lastPathname = location.pathname;
  setInterval(function () {
    if (location.pathname !== lastPathname) {
      lastPathname = location.pathname;
      applyState();
    }
  }, 50);

  // === Wait for <body> to exist (script runs at document_start) ===
  function onBodyReady() {
    applyState();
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

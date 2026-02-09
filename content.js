/*
 * Feed Blocker — Content Script (Twitter/X & LinkedIn)
 *
 * Detects SPA navigation and toggles body classes so CSS hiding rules
 * only activate on blocked pages. Works on both Twitter/X and LinkedIn.
 * Runs at document_start, so we wait for <body> to exist.
 */
(function () {
  "use strict";

  var REPLACEMENT_ID = "tfb-replacement";
  var TWITTER_BODY_CLASS = "tfb-home-feed";
  var LINKEDIN_BODY_CLASS = "tfb-linkedin-feed";

  /** Active MutationObserver for watching primaryColumn (Twitter only). */
  var columnObserver = null;

  // === Site detection ===

  function isLinkedIn() {
    return location.hostname === "www.linkedin.com";
  }

  // === Blocked-page checks ===

  function isTwitterBlockedPage() {
    var path = location.pathname;
    return (
      path === "/" ||
      path === "/home" ||
      path.startsWith("/explore") ||
      path.startsWith("/compose/") ||
      path.endsWith("/communities/explore")
    );
  }

  function isLinkedInBlockedPage() {
    var path = location.pathname;
    return path === "/feed" || path === "/feed/";
  }

  function isBlockedPage() {
    if (isLinkedIn()) return isLinkedInBlockedPage();
    return isTwitterBlockedPage();
  }

  // === Body class helpers ===

  function getBodyClass() {
    return isLinkedIn() ? LINKEDIN_BODY_CLASS : TWITTER_BODY_CLASS;
  }

  function removeAllBodyClasses() {
    if (!document.body) return;
    document.body.classList.remove(TWITTER_BODY_CLASS);
    document.body.classList.remove(LINKEDIN_BODY_CLASS);
  }

  // === LinkedIn right-sidebar tagging ===

  /** Whether we've already tagged the LinkedIn right sidebar. */
  var linkedInSidebarTagged = false;

  function tagLinkedInSidebar() {
    if (linkedInSidebarTagged) return;
    var mainFeed = document.querySelector('[data-testid="mainFeed"]');
    if (!mainFeed) return;
    var centerCol = mainFeed.parentElement;
    var rightCol = centerCol && centerCol.nextElementSibling;
    if (rightCol) {
      rightCol.setAttribute("data-tfb-sidebar", "");
      linkedInSidebarTagged = true;
    }
  }

  // === Overlay injection/removal ===

  /** Creates the overlay element. */
  function createOverlayElement() {
    var el = document.createElement("div");
    el.id = REPLACEMENT_ID;
    // Guard against stale extension context (after reload at chrome://extensions)
    var imgURL = "";
    try { imgURL = chrome.runtime.getURL("aqua.png"); } catch (e) {}
    var imgTag = imgURL
      ? '<img class="tfb-icon" src="' + imgURL + '" alt="" />'
      : "";
    el.innerHTML =
      imgTag +
      '<div class="tfb-title">Nothing to see here</div>' +
      '<div class="tfb-subtitle">' +
      "Go outside, call a friend, read a book. " +
      "Your future self will thank you." +
      "</div>";
    return el;
  }

  /**
   * Injects the replacement overlay.
   * - Twitter: prepends into [data-testid="primaryColumn"] (needs container)
   * - LinkedIn: appends to document.body (avoids touching feed DOM entirely)
   */
  function injectReplacement() {
    if (document.getElementById(REPLACEMENT_ID)) return;

    if (isLinkedIn()) {
      // Append to body — never touch the feed container.
      // The overlay is position:fixed so it covers the feed regardless.
      document.body.appendChild(createOverlayElement());
    } else {
      var container = document.querySelector('[data-testid="primaryColumn"]');
      if (!container) return;
      container.prepend(createOverlayElement());
    }
  }

  /** Removes the replacement message if present. */
  function removeReplacement() {
    var el = document.getElementById(REPLACEMENT_ID);
    if (el) el.remove();
  }

  // === MutationObserver for Twitter primaryColumn appearance ===
  // LinkedIn does NOT use this — overlay is on body, no observer needed.

  function stopColumnObserver() {
    if (columnObserver) {
      columnObserver.disconnect();
      columnObserver = null;
    }
  }

  function startColumnObserver() {
    stopColumnObserver();
    if (!document.body) return;

    columnObserver = new MutationObserver(function () {
      if (!isBlockedPage()) return;
      if (!document.getElementById(REPLACEMENT_ID)) {
        var target = document.querySelector('[data-testid="primaryColumn"]');
        if (target) injectReplacement();
      }
    });

    columnObserver.observe(document.body, { childList: true, subtree: true });
  }

  // === State application ===

  /** Applies the correct state based on current URL. */
  function applyState() {
    if (!document.body) return;

    if (isBlockedPage()) {
      removeAllBodyClasses();
      document.body.classList.add(getBodyClass());
      injectReplacement();
      if (isLinkedIn()) {
        tagLinkedInSidebar();
        // No MutationObserver for LinkedIn — overlay lives on body,
        // sidebar is tagged once. Polling handles SPA navigation.
      } else {
        startColumnObserver();
      }
    } else {
      removeAllBodyClasses();
      removeReplacement();
      stopColumnObserver();
      linkedInSidebarTagged = false;
    }
  }

  // === SPA navigation detection ===
  window.addEventListener("popstate", applyState);

  var lastPathname = location.pathname;
  setInterval(function () {
    if (location.pathname !== lastPathname) {
      lastPathname = location.pathname;
      applyState();
    }
  }, 50);

  // === Wait for <body> to exist (script runs at document_start) ===
  if (document.body) {
    applyState();
  } else {
    var htmlObserver = new MutationObserver(function () {
      if (document.body) {
        htmlObserver.disconnect();
        applyState();
      }
    });
    htmlObserver.observe(document.documentElement, { childList: true });
  }
})();

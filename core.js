/*
 * Feed Blocker — Core (shared across all sites)
 *
 * Provides SPA navigation detection, overlay creation/injection,
 * body class management, and an optional MutationObserver.
 * Site modules call window.__tfb.register(config) to activate.
 * Runs at document_start, so we wait for <body> to exist.
 */
(function () {
  "use strict";

  var REPLACEMENT_ID = "tfb-replacement";
  var config = null;
  var observer = null;
  var lastPathname = location.pathname;

  /** Creates the overlay element. */
  function createOverlayElement() {
    var el = document.createElement("div");
    el.id = REPLACEMENT_ID;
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

  /** Injects the overlay into the parent returned by config. */
  function injectOverlay() {
    if (document.getElementById(REPLACEMENT_ID)) return;
    var parent = config.getOverlayParent ? config.getOverlayParent() : document.body;
    if (!parent) return; // container not rendered yet — observer will retry
    parent.prepend(createOverlayElement());
  }

  /** Removes the overlay if present. */
  function removeOverlay() {
    var el = document.getElementById(REPLACEMENT_ID);
    if (el) el.remove();
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function startObserver() {
    stopObserver();
    if (!document.body || !config.containerSelector) return;

    observer = new MutationObserver(function () {
      if (!config.isBlocked(location.pathname)) return;
      if (!document.getElementById(REPLACEMENT_ID)) {
        var target = document.querySelector(config.containerSelector);
        if (target) injectOverlay();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  /** Applies the correct state based on current URL. */
  function applyState() {
    if (!document.body || !config) return;

    if (config.isBlocked(location.pathname)) {
      document.body.classList.add(config.bodyClass);
      injectOverlay();
      if (config.useMutationObserver) startObserver();
      if (config.onBlock) config.onBlock();
    } else {
      document.body.classList.remove(config.bodyClass);
      removeOverlay();
      stopObserver();
      if (config.onUnblock) config.onUnblock();
    }
  }

  // === SPA navigation detection ===
  window.addEventListener("popstate", function () { applyState(); });

  setInterval(function () {
    if (location.pathname !== lastPathname) {
      lastPathname = location.pathname;
      applyState();
    }
  }, 50);

  // === Public API ===
  window.__tfb = {
    register: function (siteConfig) {
      config = siteConfig;

      // Wait for <body> to exist (script runs at document_start)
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
    }
  };
})();

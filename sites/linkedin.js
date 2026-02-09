/*
 * Feed Blocker — LinkedIn site module
 */
(function () {
  var sidebarTagged = false;

  window.__tfb.register({
    bodyClass: "tfb-linkedin-feed",
    isBlocked: function (path) {
      return path === "/feed" || path === "/feed/";
    },
    getOverlayParent: function () {
      return document.body;
    },
    useMutationObserver: false,
    onBlock: function () {
      if (sidebarTagged) return;
      var feed = document.querySelector('[data-testid="mainFeed"]');
      if (!feed) return;
      var right = feed.parentElement && feed.parentElement.nextElementSibling;
      if (right) {
        right.setAttribute("data-tfb-sidebar", "");
        sidebarTagged = true;
      }
    },
    onUnblock: function () {
      sidebarTagged = false;
    }
  });
})();

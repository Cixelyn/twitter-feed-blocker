/*
 * Feed Blocker — YouTube site module
 */
(function () {
  var pauseInterval = null;

  function pauseAllVideos() {
    document.querySelectorAll("video").forEach(function (v) {
      if (!v.paused) v.pause();
    });
  }

  window.__tfb.register({
    bodyClass: "tfb-yt-blocked",
    isBlocked: function (path) {
      return path === "/" || path.startsWith("/shorts");
    },
    getOverlayParent: function () {
      return document.body;
    },
    useMutationObserver: true,
    containerSelector: "ytd-app",
    onBlock: function () {
      document.body.classList.remove("tfb-yt-hide-sidebar");
      pauseAllVideos();
      if (pauseInterval) clearInterval(pauseInterval);
      pauseInterval = setInterval(pauseAllVideos, 100);
    },
    onUnblock: function () {
      if (pauseInterval) {
        clearInterval(pauseInterval);
        pauseInterval = null;
      }
      if (location.pathname === "/watch") {
        document.body.classList.add("tfb-yt-hide-sidebar");
      } else {
        document.body.classList.remove("tfb-yt-hide-sidebar");
      }
    }
  });
})();

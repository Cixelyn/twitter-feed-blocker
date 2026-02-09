/*
 * Feed Blocker — Reddit site module
 */
window.__tfb.register({
  bodyClass: "tfb-reddit-blocked",
  isBlocked: function (path) {
    if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
    return (
      path === "/" ||
      path === "/home" ||
      path === "/hot" || path === "/new" || path === "/rising" ||
      path === "/r/all" || path.startsWith("/r/all/") ||
      path === "/r/popular" || path.startsWith("/r/popular/")
    );
  },
  getOverlayParent: function () {
    return document.body;
  },
  useMutationObserver: false
});

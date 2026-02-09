/*
 * Feed Blocker — Twitter/X site module
 */
window.__tfb.register({
  bodyClass: "tfb-home-feed",
  isBlocked: function (path) {
    return (
      path === "/" ||
      path === "/home" ||
      path.startsWith("/explore") ||
      path.startsWith("/compose/") ||
      path.endsWith("/communities/explore")
    );
  },
  getOverlayParent: function () {
    return document.querySelector('[data-testid="primaryColumn"]');
  },
  useMutationObserver: true,
  containerSelector: '[data-testid="primaryColumn"]'
});

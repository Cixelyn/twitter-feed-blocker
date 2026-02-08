# Twitter/X Feed Blocker

Chrome extension that hides the Twitter/X home feed to help the user avoid doomscrolling.

## Architecture

Four files, no build step:

- **`manifest.json`** — MV3 manifest. Content scripts only (CSS + JS), no background worker, no extra permissions. Declares `aqua.png` as a web-accessible resource.
- **`content.css`** — All visual hiding. Feed-blocking rules scoped to `body.tfb-home-feed`; sidebar hiding (trending, who to follow) is global across all pages.
- **`content.js`** — Toggles `body.tfb-home-feed` class on SPA navigation. Injects `#tfb-replacement` overlay into `[data-testid="primaryColumn"]`.
- **`aqua.png`** — Character image displayed on the overlay instead of generic emoji.

## Blocked pages (full overlay)

- `/` and `/home` — Home feed
- `/explore` and `/explore/*` — Explore/trending
- `*/communities/explore` — Communities explore
- `/compose/*` — Tweet composer modal (keeps feed hidden underneath)

## Sidebar hiding (all pages)

Trending ("What's happening"), "Who to follow", user suggestions, and sidebar `aside` elements are hidden globally via `visibility: hidden`. This affects notifications, bookmarks, profiles, and all other pages. Sidebar navigation is explicitly preserved with `visibility: visible`.

## How the hiding works

**Use `visibility: hidden`, not `display: none`.** This is critical. Twitter uses a virtual list for the timeline — `display: none` causes an infinite re-render loop and crashes the browser. `visibility: hidden` keeps elements in layout flow so the virtual list stays stable.

An opaque `position: fixed` overlay (`#tfb-replacement`) covers the feed area with a friendly message and character image. Scrolling is blocked via `overflow: hidden` on body.

## What failed before (don't retry these)

- **`display: none`** — Twitter's HLS player still downloads GBs of video in the background.
- **DOM removal** — Breaks Twitter's virtual list, causes infinite re-render loop and browser crash.
- **`fetch`/XHR monkey-patching (MAIN world)** — HLS player captures XHR reference at bundle init before the patch runs.
- **`declarativeNetRequest`** — Works but heavyweight (background worker, extra permission). Overkill when the overlay approach is sufficient.
- **`history.pushState`/`replaceState` patching** — Content scripts run in an isolated world; patches don't intercept calls from Twitter's main-world JS.

## Dark mode

CSS handles three Twitter themes via `body[style*="background-color: ..."]` selectors:
- Light: `#ffffff` (default)
- Dim: `rgb(21, 32, 43)`
- Dark: `rgb(0, 0, 0)`

Also respects `prefers-color-scheme: dark` as a fallback.

## SPA navigation detection

`content.js` listens to `popstate` for browser back/forward and polls `location.pathname` every 50ms to catch Twitter's main-world `pushState`/`replaceState` calls (which can't be intercepted from the content script's isolated world). A `MutationObserver` watches for the primary column to appear or be re-rendered by Twitter, re-injecting the overlay as needed.

## Testing

Manual only. Load unpacked at `chrome://extensions`, visit `x.com/home`:
1. Feed should be hidden with overlay message, no flash of content
2. Scrolling should be blocked
3. Navigate to DMs/notifications/profiles — main content works, sidebar recommendations hidden
4. Back/forward and in-app navigation — state toggles correctly
5. Explore page and communities/explore — fully blocked
6. Compose modal — feed stays hidden underneath
7. No console errors, no infinite loops

# Feed Blocker — Twitter/X & LinkedIn

Chrome extension that hides the Twitter/X and LinkedIn feeds to help the user avoid doomscrolling.

## Architecture

Four files, no build step:

- **`manifest.json`** — MV3 manifest. Content scripts only (CSS + JS), no background worker, no extra permissions. Declares `aqua.png` as a web-accessible resource. Runs on Twitter/X and LinkedIn.
- **`content.css`** — All visual hiding. Twitter rules scoped to `body.tfb-home-feed`; LinkedIn rules scoped to `body.tfb-linkedin-feed`. Twitter sidebar hiding (trending, who to follow) is global across all Twitter pages.
- **`content.js`** — Detects site via `location.hostname`, toggles appropriate body class on SPA navigation. Injects `#tfb-replacement` overlay into `[data-testid="primaryColumn"]` (Twitter) or `[data-testid="mainFeed"]` (LinkedIn).
- **`aqua.png`** — Character image displayed on the overlay instead of generic emoji.

## Twitter/X — Blocked pages (full overlay)

- `/` and `/home` — Home feed
- `/explore` and `/explore/*` — Explore/trending
- `*/communities/explore` — Communities explore
- `/compose/*` — Tweet composer modal (keeps feed hidden underneath)

## Twitter/X — Sidebar hiding (all pages)

Trending ("What's happening"), "Who to follow", user suggestions, and sidebar `aside` elements are hidden globally via `visibility: hidden`. This affects notifications, bookmarks, profiles, and all other pages. Sidebar navigation is explicitly preserved with `visibility: visible`.

## LinkedIn — Blocked pages (full overlay)

- `/feed` and `/feed/` — Main feed

**Allowed (not blocked):**
- `/feed/update/urn:li:activity:*` — Individual posts
- `/in/*` — Profiles
- `/messaging/*` — Messages
- Everything else — Jobs, notifications, network, etc.

## LinkedIn — DOM structure

```
main#workspace > div > div (3 children)
  child[0] — Left sidebar (profile card, navigation links)
  child[1] — Center column
    └─ div[data-testid="mainFeed"] — THE FEED (stable selector)
  child[2] — Right sidebar (LinkedIn News, ads, footer) — tagged with [data-tfb-sidebar] by JS
```

- All LinkedIn CSS classes are obfuscated hashes, not stable
- `[data-testid="mainFeed"]` is the one stable selector for the feed
- Right sidebar has no stable selector — JS tags it with `data-tfb-sidebar` attribute by finding the sibling after the center column
- No `<aside>` elements exist on LinkedIn
- Messaging panel lives outside `main#workspace`, unaffected by blocking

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

Also respects `prefers-color-scheme: dark` as a fallback. LinkedIn uses `prefers-color-scheme` which is already handled.

## SPA navigation detection

`content.js` listens to `popstate` for browser back/forward and polls `location.pathname` every 50ms to catch main-world `pushState`/`replaceState` calls (which can't be intercepted from the content script's isolated world). This works for both Twitter and LinkedIn SPAs. A `MutationObserver` watches for the feed container to appear or be re-rendered, re-injecting the overlay as needed.

## Testing

Manual only. Load unpacked at `chrome://extensions`.

**Twitter/X** — visit `x.com/home`:
1. Feed should be hidden with overlay message, no flash of content
2. Scrolling should be blocked
3. Navigate to DMs/notifications/profiles — main content works, sidebar recommendations hidden
4. Back/forward and in-app navigation — state toggles correctly
5. Explore page and communities/explore — fully blocked
6. Compose modal — feed stays hidden underneath
7. No console errors, no infinite loops

**LinkedIn** — visit `linkedin.com/feed/`:
1. Feed should be hidden with overlay message, right sidebar hidden
2. Scrolling should be blocked
3. Visit `/feed/update/urn:li:activity:...` — individual post shows normally
4. Visit `/in/someone/` — profile shows normally
5. Visit `/messaging/` — messaging works normally
6. Messaging overlay (bottom-right chat) should work on all pages
7. Click between feed and other LinkedIn pages — state toggles correctly
8. No console errors, no infinite loops

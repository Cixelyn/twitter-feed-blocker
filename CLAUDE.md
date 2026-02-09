# Feed Blocker — Twitter/X, LinkedIn & Reddit

Chrome extension that hides the Twitter/X, LinkedIn, and Reddit feeds to help the user avoid doomscrolling.

## Architecture

Modular per-site design, no build step:

```
core.js              — shared SPA detection, overlay, register() API
core.css             — overlay styles, dark mode
sites/
  twitter.js         — Twitter config + blocked-page rules
  twitter.css        — Twitter hiding rules + sidebar
  linkedin.js        — LinkedIn config + sidebar tagging
  linkedin.css       — LinkedIn overlay offset + sidebar
  reddit.js          — Reddit config + blocked-page rules
  reddit.css         — Reddit hiding rules
aqua.png             — character image displayed on the overlay
manifest.json        — one content_scripts entry per site
```

**Shared core** (`core.js` + `core.css`) handles:
- SPA navigation detection (popstate + pathname polling every 50ms)
- Body class management
- Overlay creation (Aqua image + message) and injection/removal
- Optional MutationObserver for container re-renders
- `window.__tfb.register(config)` API

**Site modules** (`sites/<site>.js` + `sites/<site>.css`) provide a config object:
- `bodyClass` — class toggled on `<body>`
- `isBlocked(path)` — return true to block this path
- `getOverlayParent()` — return element to prepend overlay into, or null for document.body
- `useMutationObserver` — watch DOM for container re-renders
- `containerSelector` — selector for observer target (if useMutationObserver)
- `onBlock()` / `onUnblock()` — optional site-specific hooks

MV3 manifest declares separate `content_scripts` entries per site. Each site loads only `core.js` + its own site file — no other site's code runs.

## Adding a new site

1. Create `sites/<site>.js` with `window.__tfb.register({...})`
2. Create `sites/<site>.css` with body class-scoped rules
3. Add a `content_scripts` entry in `manifest.json`
4. Add domain to `web_accessible_resources` matches
5. Document in this file

No changes to core or other site files.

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

## Reddit — Blocked pages (full overlay)

- `/` and `/home` — Homepage feed
- `/hot`, `/new`, `/rising` — Homepage sort variants
- `/r/all` and `/r/all/*` — r/all aggregate feed
- `/r/popular` and `/r/popular/*` — r/popular aggregate feed

**Allowed (not blocked):**
- `/r/{subreddit}` — Specific subreddits
- `/r/*/comments/*` — Individual posts
- `/user/*` — User profiles
- Everything else

## Reddit — DOM structure

- **new Reddit (www.reddit.com):** React SPA, `<shreddit-app>`, feed in `<shreddit-feed>`. Header is `<reddit-header-large>`. Left sidebar nav for communities/moderation.
- **old Reddit (old.reddit.com):** Server-rendered, feed in `#siteTable` / `.linklisting`. `#header` (position:relative, z-index:99) contains mail/modmail links. `.side` sidebar is a direct child of body.
- Overlay appended to `document.body` at z-index 100
- Header and sidebar are raised to z-index 101 so mail, modmail, nav links, and sidebar remain accessible above the overlay
- No `overflow: hidden` on body — unlike Twitter/LinkedIn, scrolling is not blocked so all nav/sidebar content is reachable
- No MutationObserver needed — overlay is on body, not a re-rendered container
- Core.js polling handles SPA nav on new Reddit; old Reddit does full page reloads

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

`core.js` listens to `popstate` for browser back/forward and polls `location.pathname` every 50ms to catch main-world `pushState`/`replaceState` calls (which can't be intercepted from the content script's isolated world). This works for both Twitter and LinkedIn SPAs. A `MutationObserver` optionally watches for the feed container to appear or be re-rendered, re-injecting the overlay as needed (enabled per site via `useMutationObserver` config).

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

**Reddit** — visit `www.reddit.com/`:
1. Feed should be hidden with overlay message
2. Scrolling should be blocked
3. Visit `/r/all/` and `/r/popular/` — both fully blocked with overlay
4. Visit `/r/programming/` — normal subreddit, no overlay
5. Visit `/r/programming/comments/...` — normal post, no overlay
6. Visit `/user/someone/` — profile shows normally
7. SPA navigation between blocked and allowed pages toggles correctly (new Reddit)
8. Visit `old.reddit.com/` — overlay blocks the feed
9. Visit `old.reddit.com/r/programming/` — normal subreddit, no overlay
10. Twitter and LinkedIn still work unchanged
11. No console errors, no infinite loops

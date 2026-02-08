/*
 * Twitter/X Feed Blocker — Background Service Worker
 *
 * Toggles a declarativeNetRequest rule that blocks video.twimg.com
 * requests. The content script sends messages when the user navigates
 * to/from the home feed, and this worker enables/disables the block.
 */

const RULE_ID = 1;

const VIDEO_BLOCK_RULE = {
  id: RULE_ID,
  priority: 1,
  action: { type: "block" },
  condition: {
    urlFilter: "||video.twimg.com",
    resourceTypes: ["xmlhttprequest", "media", "other"],
  },
};

async function setBlocking(enabled) {
  if (enabled) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [VIDEO_BLOCK_RULE],
      removeRuleIds: [RULE_ID],
    });
  } else {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [RULE_ID],
    });
  }
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "tfb-set-blocking") {
    setBlocking(message.enabled).then(() => sendResponse({ ok: true }));
    return true; // async response
  }
});

// Clear rules on startup (clean slate)
setBlocking(false);

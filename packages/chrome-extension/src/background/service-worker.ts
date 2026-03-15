import { BridgeClient } from "./bridge-client.js";
import { DebuggerManager } from "./debugger-manager.js";
import { Interceptor } from "./interceptor.js";
import type { InterceptionRule } from "../shared/types.js";

const BRIDGE_PORT = 9876;

const debuggerManager = new DebuggerManager();
const interceptor = new Interceptor(debuggerManager);

let connected = false;

const bridgeClient = new BridgeClient(
  BRIDGE_PORT,
  (rules: InterceptionRule[]) => {
    interceptor.updateRules(rules);
    // Store rules for popup access
    chrome.storage.local.set({ rules });
  },
  (isConnected: boolean) => {
    connected = isConnected;
    chrome.storage.local.set({ connected });
  }
);

// Set up debugger event handler
debuggerManager.setRequestPausedHandler((tabId, params) => {
  interceptor.handleRequestPaused(tabId, params);
});

// Start connection to bridge
bridgeClient.connect();

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "get_state") {
    sendResponse({
      connected,
      rules: bridgeClient.getRules(),
      attachedTabs: debuggerManager.getAttachedTabs(),
    });
    return true;
  }

  if (message.type === "attach_tab") {
    debuggerManager
      .attach(message.tabId)
      .then(() => {
        chrome.storage.local.set({
          attachedTabs: debuggerManager.getAttachedTabs(),
        });
        sendResponse({ success: true });
      })
      .catch((err) => {
        sendResponse({ success: false, error: String(err) });
      });
    return true;
  }

  if (message.type === "detach_tab") {
    debuggerManager
      .detach(message.tabId)
      .then(() => {
        chrome.storage.local.set({
          attachedTabs: debuggerManager.getAttachedTabs(),
        });
        sendResponse({ success: true });
      })
      .catch((err) => {
        sendResponse({ success: false, error: String(err) });
      });
    return true;
  }

  if (message.type === "reconnect") {
    bridgeClient.disconnect();
    bridgeClient.connect();
    sendResponse({ success: true });
    return true;
  }

  return false;
});

console.log("[ServiceWorker] Request Interceptor MCP extension loaded");

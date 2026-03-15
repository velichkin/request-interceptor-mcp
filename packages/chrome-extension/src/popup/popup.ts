interface Rule {
  id: string;
  urlPattern: string;
  method?: string;
  enabled: boolean;
  responseStatusCode?: number;
}

interface State {
  connected: boolean;
  rules: Rule[];
  attachedTabs: number[];
}

const statusDot = document.getElementById("statusDot")!;
const statusText = document.getElementById("statusText")!;
const reconnectBtn = document.getElementById("reconnectBtn")!;
const attachBtn = document.getElementById("attachBtn") as HTMLButtonElement;
const tabInfo = document.getElementById("tabInfo")!;
const rulesList = document.getElementById("rulesList")!;
const ruleCount = document.getElementById("ruleCount")!;

let currentTabId: number | null = null;

async function getCurrentTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

function updateStatus(connected: boolean): void {
  statusDot.className = `status-dot ${connected ? "connected" : "disconnected"}`;
  statusText.textContent = connected ? "Connected to MCP Bridge" : "Disconnected";
}

function updateAttachButton(isAttached: boolean): void {
  if (isAttached) {
    attachBtn.textContent = "Detach Debugger";
    attachBtn.classList.add("attached");
  } else {
    attachBtn.textContent = "Attach Debugger";
    attachBtn.classList.remove("attached");
  }
}

function renderRules(rules: Rule[]): void {
  ruleCount.textContent = String(rules.length);

  if (rules.length === 0) {
    rulesList.innerHTML = '<p class="empty-state">No rules configured</p>';
    return;
  }

  rulesList.innerHTML = rules
    .map(
      (rule) => `
    <div class="rule-item ${rule.enabled ? "" : "disabled"}">
      <div class="rule-header">
        <span class="rule-method">${rule.method ?? "ALL"}</span>
        <span class="rule-pattern" title="${escapeHtml(rule.urlPattern)}">${escapeHtml(rule.urlPattern)}</span>
        <span class="rule-status">${rule.responseStatusCode ?? 200}</span>
      </div>
    </div>
  `
    )
    .join("");
}

function escapeHtml(s: string): string {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

async function loadState(): Promise<void> {
  const tab = await getCurrentTab();
  if (tab?.id) {
    currentTabId = tab.id;
    tabInfo.textContent = tab.title || tab.url || "Unknown tab";
  }

  chrome.runtime.sendMessage({ type: "get_state" }, (response: State) => {
    if (chrome.runtime.lastError || !response) return;

    updateStatus(response.connected);
    renderRules(response.rules);

    if (currentTabId !== null) {
      updateAttachButton(response.attachedTabs.includes(currentTabId));
    }
  });
}

reconnectBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "reconnect" });
  statusText.textContent = "Reconnecting...";
});

attachBtn.addEventListener("click", async () => {
  if (currentTabId === null) return;

  const isAttached = attachBtn.classList.contains("attached");
  const messageType = isAttached ? "detach_tab" : "attach_tab";

  chrome.runtime.sendMessage(
    { type: messageType, tabId: currentTabId },
    (response) => {
      if (response?.success) {
        updateAttachButton(!isAttached);
      } else if (response?.error) {
        console.error("Operation failed:", response.error);
      }
    }
  );
});

// Listen for storage changes to update UI in real-time
chrome.storage.onChanged.addListener((changes) => {
  if (changes.connected) {
    updateStatus(changes.connected.newValue);
  }
  if (changes.rules) {
    renderRules(changes.rules.newValue || []);
  }
  if (changes.attachedTabs && currentTabId !== null) {
    const tabs: number[] = changes.attachedTabs.newValue || [];
    updateAttachButton(tabs.includes(currentTabId));
  }
});

loadState();

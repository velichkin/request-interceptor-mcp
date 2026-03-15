type DebuggerTarget = chrome.debugger.Debuggee;

export class DebuggerManager {
  private attachedTabs: Set<number> = new Set();
  private onRequestPaused:
    | ((tabId: number, params: any) => void)
    | null = null;

  constructor() {
    chrome.debugger.onDetach.addListener((source, reason) => {
      if (source.tabId) {
        this.attachedTabs.delete(source.tabId);
        console.log(
          `[DebuggerManager] Tab ${source.tabId} detached: ${reason}`
        );
      }
    });

    chrome.debugger.onEvent.addListener((source, method, params) => {
      if (method === "Fetch.requestPaused" && source.tabId && this.onRequestPaused) {
        this.onRequestPaused(source.tabId, params);
      }
    });
  }

  setRequestPausedHandler(
    handler: (tabId: number, params: any) => void
  ): void {
    this.onRequestPaused = handler;
  }

  async attach(tabId: number): Promise<void> {
    if (this.attachedTabs.has(tabId)) return;

    const target: DebuggerTarget = { tabId };
    await chrome.debugger.attach(target, "1.3");
    await chrome.debugger.sendCommand(target, "Fetch.enable", {
      patterns: [{ urlPattern: "*", requestStage: "Response" }],
    });
    this.attachedTabs.add(tabId);
    console.log(`[DebuggerManager] Attached to tab ${tabId}`);
  }

  async detach(tabId: number): Promise<void> {
    if (!this.attachedTabs.has(tabId)) return;

    try {
      await chrome.debugger.detach({ tabId });
    } catch (e) {
      // Tab may already be closed
    }
    this.attachedTabs.delete(tabId);
    console.log(`[DebuggerManager] Detached from tab ${tabId}`);
  }

  isAttached(tabId: number): boolean {
    return this.attachedTabs.has(tabId);
  }

  getAttachedTabs(): number[] {
    return Array.from(this.attachedTabs);
  }

  async sendCommand(tabId: number, method: string, params?: any): Promise<any> {
    return chrome.debugger.sendCommand({ tabId }, method, params);
  }
}

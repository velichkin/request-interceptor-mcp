import type { InterceptionRule } from "../shared/types.js";
import { matchRule } from "../shared/rule-matcher.js";
import type { DebuggerManager } from "./debugger-manager.js";

export class Interceptor {
  private rules: InterceptionRule[] = [];

  constructor(private debuggerManager: DebuggerManager) {}

  updateRules(rules: InterceptionRule[]): void {
    this.rules = rules;
  }

  async handleRequestPaused(tabId: number, params: any): Promise<void> {
    const { requestId, request, responseStatusCode, responseHeaders } = params;
    const url: string = request.url;
    const method: string = request.method;

    const rule = matchRule(url, method, this.rules);

    if (rule) {
      console.log(`[Interceptor] Matched rule ${rule.id} for ${method} ${url}`);
      await this.fulfillWithRule(tabId, requestId, rule, responseStatusCode, responseHeaders);
    } else {
      // Continue without modification
      await this.continueRequest(tabId, requestId);
    }
  }

  private async fulfillWithRule(
    tabId: number,
    requestId: string,
    rule: InterceptionRule,
    originalStatusCode: number,
    originalHeaders: any[]
  ): Promise<void> {
    const statusCode = rule.responseStatusCode ?? originalStatusCode ?? 200;

    // Build response headers
    let headers: { name: string; value: string }[] = [];
    if (originalHeaders) {
      headers = originalHeaders.map((h: any) => ({
        name: h.name,
        value: h.value,
      }));
    }

    // Override/add headers from rule
    if (rule.responseHeaders) {
      for (const [name, value] of Object.entries(rule.responseHeaders)) {
        const idx = headers.findIndex(
          (h) => h.name.toLowerCase() === name.toLowerCase()
        );
        if (idx >= 0) {
          headers[idx].value = value;
        } else {
          headers.push({ name, value });
        }
      }
    }

    // Encode body to base64
    const body = rule.responseBody ?? "";
    const bodyBase64 = btoa(unescape(encodeURIComponent(body)));

    try {
      await this.debuggerManager.sendCommand(tabId, "Fetch.fulfillRequest", {
        requestId,
        responseCode: statusCode,
        responseHeaders: headers,
        body: bodyBase64,
      });
    } catch (e) {
      console.error("[Interceptor] fulfillRequest failed:", e);
    }
  }

  private async continueRequest(
    tabId: number,
    requestId: string
  ): Promise<void> {
    try {
      await this.debuggerManager.sendCommand(tabId, "Fetch.continueRequest", {
        requestId,
      });
    } catch (e) {
      console.error("[Interceptor] continueRequest failed:", e);
    }
  }
}

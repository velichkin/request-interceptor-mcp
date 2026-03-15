import type { BridgeMessage, InterceptionRule } from "../shared/types.js";

type RulesCallback = (rules: InterceptionRule[]) => void;

const RECONNECT_INTERVAL = 3000;

export class BridgeClient {
  private ws: WebSocket | null = null;
  private rules: InterceptionRule[] = [];
  private onRulesChange: RulesCallback;
  private onConnectionChange: (connected: boolean) => void;
  private bridgeUrl: string;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionallyClosed = false;

  constructor(
    port: number,
    onRulesChange: RulesCallback,
    onConnectionChange: (connected: boolean) => void
  ) {
    this.bridgeUrl = `ws://localhost:${port}`;
    this.onRulesChange = onRulesChange;
    this.onConnectionChange = onConnectionChange;
  }

  connect(): void {
    this.intentionallyClosed = false;
    this.tryConnect();
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  getRules(): InterceptionRule[] {
    return this.rules;
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private tryConnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    try {
      this.ws = new WebSocket(this.bridgeUrl);

      this.ws.onopen = () => {
        console.log("[BridgeClient] Connected");
        this.onConnectionChange(true);
      };

      this.ws.onmessage = (event) => {
        try {
          const msg: BridgeMessage = JSON.parse(event.data as string);
          this.handleMessage(msg);
        } catch (e) {
          console.error("[BridgeClient] Failed to parse message:", e);
        }
      };

      this.ws.onclose = () => {
        console.log("[BridgeClient] Disconnected");
        this.onConnectionChange(false);
        this.ws = null;
        if (!this.intentionallyClosed) {
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = (err) => {
        console.error("[BridgeClient] WebSocket error:", err);
      };
    } catch (e) {
      console.error("[BridgeClient] Connection failed:", e);
      if (!this.intentionallyClosed) {
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.tryConnect();
    }, RECONNECT_INTERVAL);
  }

  private handleMessage(msg: BridgeMessage): void {
    switch (msg.type) {
      case "rules_updated":
        if (msg.payload.rules) {
          this.rules = msg.payload.rules;
          this.onRulesChange(this.rules);
        }
        break;
      case "rule_added":
        if (msg.payload.rule) {
          this.rules = this.rules.filter((r) => r.id !== msg.payload.rule!.id);
          this.rules.push(msg.payload.rule);
          this.onRulesChange(this.rules);
        }
        break;
      case "rule_removed":
        if (msg.payload.ruleId) {
          this.rules = this.rules.filter((r) => r.id !== msg.payload.ruleId);
          this.onRulesChange(this.rules);
        }
        break;
      case "rule_toggled":
        if (msg.payload.rule) {
          this.rules = this.rules.map((r) =>
            r.id === msg.payload.rule!.id ? msg.payload.rule! : r
          );
          this.onRulesChange(this.rules);
        }
        break;
    }
  }
}

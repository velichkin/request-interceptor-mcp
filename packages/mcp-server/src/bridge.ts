import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { RulesStore } from "./rules-store.js";
import type { BridgeMessage, InterceptionRule } from "./types.js";

export class Bridge {
  private wss: WebSocketServer | null = null;
  private httpServer: ReturnType<typeof createServer> | null = null;
  private clients: Set<WebSocket> = new Set();

  constructor(private store: RulesStore) {}

  start(port: number): Promise<void> {
    return new Promise((resolve) => {
      this.httpServer = createServer((req, res) => this.handleHttp(req, res));
      this.wss = new WebSocketServer({ server: this.httpServer });

      this.wss.on("connection", (ws) => {
        this.clients.add(ws);
        // Send current rules on connect
        const msg: BridgeMessage = {
          type: "rules_updated",
          payload: { rules: this.store.getAllRules() },
        };
        ws.send(JSON.stringify(msg));

        ws.on("close", () => {
          this.clients.delete(ws);
        });
      });

      this.store.on("rule_added", (rule: InterceptionRule) => {
        this.broadcast({ type: "rule_added", payload: { rule } });
      });

      this.store.on("rule_removed", (ruleId: string) => {
        this.broadcast({
          type: "rule_removed",
          payload: { ruleId, rules: this.store.getAllRules() },
        });
      });

      this.store.on("rule_toggled", (rule: InterceptionRule) => {
        this.broadcast({ type: "rule_toggled", payload: { rule } });
      });

      this.httpServer.listen(port, () => {
        console.error(`Bridge listening on http://localhost:${port}`);
        resolve();
      });
    });
  }

  private handleHttp(req: IncomingMessage, res: ServerResponse): void {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", clients: this.clients.size }));
      return;
    }

    if (req.url === "/rules") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(this.store.getAllRules()));
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  }

  private broadcast(message: BridgeMessage): void {
    const data = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    }
  }
}

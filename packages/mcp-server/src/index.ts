import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { RulesStore } from "./rules-store.js";
import { Bridge } from "./bridge.js";
import { createMcpServer } from "./server.js";

const BRIDGE_PORT = parseInt(process.env.INTERCEPTOR_BRIDGE_PORT || "9876", 10);

async function main() {
  const store = new RulesStore();
  const bridge = new Bridge(store);
  const mcpServer = createMcpServer(store);

  await bridge.start(BRIDGE_PORT);

  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);

  console.error("MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

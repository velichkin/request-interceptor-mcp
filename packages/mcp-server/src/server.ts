import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { RulesStore } from "./rules-store.js";

const BODY_PREVIEW_LIMIT = 200;

function ruleForDisplay(rule: any) {
  if (rule.responseBody && rule.responseBody.length > BODY_PREVIEW_LIMIT) {
    return {
      ...rule,
      responseBody: `[${rule.responseBody.length} bytes, truncated]`,
    };
  }
  return rule;
}

export function createMcpServer(store: RulesStore): McpServer {
  const server = new McpServer({
    name: "request-interceptor",
    version: "1.0.0",
  });

  server.tool(
    "add_rule",
    "Add an HTTP interception rule. The Chrome extension will intercept matching requests and return the specified response.",
    {
      urlPattern: z
        .string()
        .describe("URL pattern to match (supports * wildcards, e.g. '*://api.example.com/users/*')"),
      method: z
        .string()
        .optional()
        .describe("HTTP method to match (GET, POST, etc.). If omitted, matches all methods."),
      responseBody: z
        .string()
        .optional()
        .describe("Response body to return (typically JSON string)"),
      responseBodyFile: z
        .string()
        .optional()
        .describe("Path to a local file to use as response body (alternative to responseBody)"),
      responseStatusCode: z
        .number()
        .int()
        .min(100)
        .max(599)
        .optional()
        .describe("HTTP status code to return (default: 200)"),
      responseHeaders: z
        .record(z.string())
        .optional()
        .describe("Response headers to return as key-value pairs"),
    },
    async (params) => {
      const rule = store.addRule(params);
      return {
        content: [
          {
            type: "text" as const,
            text: `Rule created:\n${JSON.stringify(ruleForDisplay(rule), null, 2)}`,
          },
        ],
      };
    }
  );

  server.tool(
    "list_rules",
    "List all interception rules currently configured.",
    {},
    async () => {
      const rules = store.getAllRules();
      return {
        content: [
          {
            type: "text" as const,
            text:
              rules.length === 0
                ? "No interception rules configured."
                : JSON.stringify(rules.map(ruleForDisplay), null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "remove_rule",
    "Remove an interception rule by its ID.",
    {
      ruleId: z.string().describe("The ID of the rule to remove"),
    },
    async ({ ruleId }) => {
      const removed = store.removeRule(ruleId);
      return {
        content: [
          {
            type: "text" as const,
            text: removed
              ? `Rule ${ruleId} removed.`
              : `Rule ${ruleId} not found.`,
          },
        ],
      };
    }
  );

  server.tool(
    "toggle_rule",
    "Enable or disable an interception rule.",
    {
      ruleId: z.string().describe("The ID of the rule to toggle"),
      enabled: z.boolean().describe("Whether the rule should be enabled"),
    },
    async ({ ruleId, enabled }) => {
      const rule = store.toggleRule(ruleId, enabled);
      return {
        content: [
          {
            type: "text" as const,
            text: rule
              ? `Rule ${ruleId} is now ${enabled ? "enabled" : "disabled"}.`
              : `Rule ${ruleId} not found.`,
          },
        ],
      };
    }
  );

  return server;
}

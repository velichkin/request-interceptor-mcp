import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { v4 as uuidv4 } from "uuid";
import type { InterceptionRule } from "./types.js";

export class RulesStore extends EventEmitter {
  private rules: Map<string, InterceptionRule> = new Map();

  addRule(params: {
    urlPattern: string;
    method?: string;
    responseBody?: string;
    responseBodyFile?: string;
    responseStatusCode?: number;
    responseHeaders?: Record<string, string>;
  }): InterceptionRule {
    if (params.responseBodyFile) {
      params.responseBody = readFileSync(params.responseBodyFile, "utf8");
    }
    const now = new Date().toISOString();
    const rule: InterceptionRule = {
      id: uuidv4(),
      urlPattern: params.urlPattern,
      method: params.method,
      enabled: true,
      responseBody: params.responseBody,
      responseStatusCode: params.responseStatusCode,
      responseHeaders: params.responseHeaders,
      createdAt: now,
      updatedAt: now,
    };
    this.rules.set(rule.id, rule);
    this.emit("rule_added", rule);
    return rule;
  }

  removeRule(ruleId: string): boolean {
    const existed = this.rules.delete(ruleId);
    if (existed) {
      this.emit("rule_removed", ruleId);
    }
    return existed;
  }

  toggleRule(ruleId: string, enabled: boolean): InterceptionRule | null {
    const rule = this.rules.get(ruleId);
    if (!rule) return null;
    rule.enabled = enabled;
    rule.updatedAt = new Date().toISOString();
    this.emit("rule_toggled", rule);
    return rule;
  }

  getRule(ruleId: string): InterceptionRule | undefined {
    return this.rules.get(ruleId);
  }

  getAllRules(): InterceptionRule[] {
    return Array.from(this.rules.values());
  }
}

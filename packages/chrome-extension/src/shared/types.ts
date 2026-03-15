export interface InterceptionRule {
  id: string;
  urlPattern: string;
  method?: string;
  enabled: boolean;
  responseBody?: string;
  responseStatusCode?: number;
  responseHeaders?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export type BridgeMessageType =
  | "rules_updated"
  | "rule_added"
  | "rule_removed"
  | "rule_toggled";

export interface BridgeMessage {
  type: BridgeMessageType;
  payload: {
    rules?: InterceptionRule[];
    rule?: InterceptionRule;
    ruleId?: string;
  };
}

export interface ExtensionState {
  connected: boolean;
  rules: InterceptionRule[];
  attachedTabs: Set<number>;
}

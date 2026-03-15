import type { InterceptionRule } from "./types.js";

/**
 * Convert a URL pattern with wildcards to a RegExp.
 * Supports * as wildcard (matches any characters).
 */
function patternToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  const withWildcards = escaped.replace(/\*/g, ".*");
  return new RegExp(`^${withWildcards}$`);
}

export function matchRule(
  url: string,
  method: string,
  rules: InterceptionRule[]
): InterceptionRule | undefined {
  return rules.find((rule) => {
    if (!rule.enabled) return false;
    if (rule.method && rule.method.toUpperCase() !== method.toUpperCase()) return false;
    return patternToRegex(rule.urlPattern).test(url);
  });
}

/**
 * Routes: situation rules the sales team adds in the Tuning tab ("when the customer asks about X, do Y" or
 * "…hand off to a colleague"). Rendered into the live-notes system block; they cannot override the binding rules.
 */
export type RouteAction = "instruct" | "handoff";
export type Route = { id?: number; name: string; trigger: string; action: RouteAction; instruction: string; enabled: boolean; sort?: number; updated_at?: string; updated_by?: string | null };
export const ROUTE_LIMITS = { count: 25, name: 80, trigger: 300, instruction: 800 };

export function validateRoute(x: Record<string, unknown>): { route?: Route; errors: string[] } {
  const errors: string[] = [];
  const name = String(x.name ?? "").trim(), trigger = String(x.trigger ?? "").trim(), instruction = String(x.instruction ?? "").trim();
  const action = String(x.action ?? "") as RouteAction;
  if (!name) errors.push("name is required");
  if (name.length > ROUTE_LIMITS.name) errors.push(`name: max ${ROUTE_LIMITS.name} characters`);
  if (!trigger) errors.push("“When” is required");
  if (trigger.length > ROUTE_LIMITS.trigger) errors.push(`“When”: max ${ROUTE_LIMITS.trigger} characters`);
  if (action !== "instruct" && action !== "handoff") errors.push("action must be instruct or handoff");
  if (action === "instruct" && !instruction) errors.push("instructions are required for “Hans answers”");
  if (instruction.length > ROUTE_LIMITS.instruction) errors.push(`instructions: max ${ROUTE_LIMITS.instruction} characters`);
  if (errors.length) return { errors };
  return { route: { name, trigger, action, instruction, enabled: x.enabled !== false, sort: Number.isFinite(Number(x.sort)) ? Number(x.sort) : 0 }, errors };
}

export function routesPrompt(routes: Route[]): string {
  const on = routes.filter((r) => r.enabled);
  if (!on.length) return "";
  const lines = on.map((r, i) => {
    const what = r.action === "handoff"
      ? `call handoff_to_human with reason "route: ${r.name}" and a short summary${r.instruction ? `; tell the customer: ${r.instruction}` : ""}`
      : r.instruction;
    return `${i + 1}. ${r.name}\n   When: ${r.trigger}\n   Then: ${what}`;
  });
  return `Special situations (routes). When a customer message matches one of these, follow it:\n${lines.join("\n")}`;
}

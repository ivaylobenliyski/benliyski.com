export type Check = { name: string; pass: boolean; detail?: string };
export type TestResult = {
  id: string;
  title: string;
  kind: "engine" | "live";
  pass: boolean;
  checks: Check[];
  transcript?: { role: "customer" | "hans"; text: string }[];
  usd?: number;
  ms: number;
  error?: string;
};

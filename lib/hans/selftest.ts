/**
 * Self-test for the TypeScript port (no test framework, no API calls):  npx tsx lib/hans/selftest.ts
 * The same checks run from the team view's Tuning tab ("Engine checks").
 */
import { engineChecks } from "./autotest/engine";

engineChecks().then((results) => {
  for (const r of results) console.log(`${r.pass ? "ok" : "FAIL"} - ${r.title}${r.error ? `\n    ${r.error}` : ""}`);
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  if (failed) process.exit(1);
});

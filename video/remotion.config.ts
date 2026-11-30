import { existsSync } from "node:fs";
import { Config } from "@remotion/cli/config";

// Reuse the website's /public folder (logo etc.) instead of copying files.
Config.setPublicDir("../public");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(18);

// Cloud sessions ship a pre-installed headless Chrome; use it when present
// instead of letting Remotion download its own.
const preinstalled = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
if (existsSync(preinstalled)) Config.setBrowserExecutable(preinstalled);

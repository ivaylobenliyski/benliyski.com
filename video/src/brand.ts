import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/400-italic.css";
import "@fontsource/lora/500.css";

/** Same palette as app/globals.css and the Foundations figures on the site. */
export const C = {
  bg: "#16302B",
  card: "#1e3d35",
  line: "#2b4c43",
  fg: "#F3E9D7",
  sage: "#9DBFA8",
  muted: "#a89880",
  sand: "#d9b98a",
  sky: "#9fc3e0",
  coral: "#e3a08a",
} as const;

/** Token chip tints, in the same order as the site's TokenStrip figure. */
export const TINTS = [C.sage, C.sand, C.sky, C.coral] as const;

export const TECH = "'Space Grotesk', sans-serif";
export const CASUAL = "'Lora', serif";

/** Instagram Reels: 9:16 at 1080×1920, 30 fps. */
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;

/**
 * Instagram draws its own UI over a reel: account name and caption at the
 * bottom, like/comment/share buttons on the right. Keep text inside this box.
 */
export const SAFE = { top: 220, bottom: 1560, left: 90, right: 960 } as const;

export const sec = (s: number) => Math.round(s * FPS);

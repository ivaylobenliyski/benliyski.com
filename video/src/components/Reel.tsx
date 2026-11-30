import { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Img,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, CASUAL, SAFE, TECH } from "../brand";

/** Blocks rendering until the brand fonts are loaded, so no frame uses a fallback font. */
export function useBrandFonts() {
  const [handle] = useState(() => delayRender("Loading brand fonts"));
  useEffect(() => {
    Promise.all([
      document.fonts.load(`700 100px 'Space Grotesk'`),
      document.fonts.load(`500 100px 'Space Grotesk'`),
      document.fonts.load(`400 100px 'Space Grotesk'`),
      document.fonts.load(`italic 400 100px 'Lora'`),
      document.fonts.load(`500 100px 'Lora'`),
    ]).then(() => continueRender(handle), () => continueRender(handle));
  }, [handle]);
}

/** A timed caption line. Wrap words in *asterisks* to highlight them. */
export type Cue = { from: number; to: number; text: string };

/** Background, faint grid, series label and progress bar shared by every reel. */
export const ReelFrame: React.FC<{ term: string; children: React.ReactNode }> = ({ term, children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = frame / (durationInFrames - 1);

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, fontFamily: TECH, color: C.fg }}>
      {/* Soft glow + dot grid so the dark green never looks flat. */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 90% 55% at 50% 42%, ${C.card} 0%, ${C.bg} 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${C.line} 2px, transparent 2px)`,
          backgroundSize: "54px 54px",
          opacity: 0.55,
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 45%, black 30%, transparent 80%)",
        }}
      />

      {/* Series label */}
      <div
        style={{
          position: "absolute",
          top: SAFE.top,
          left: SAFE.left,
          right: 1080 - SAFE.right,
          display: "flex",
          alignItems: "center",
          gap: 18,
        }}
      >
        <Img src={staticFile("logo.svg")} style={{ width: 52, height: 52 }} />
        <span style={{ fontSize: 30, letterSpacing: "0.18em", textTransform: "uppercase", color: C.sage, fontWeight: 500 }}>
          AI Vocabulary
        </span>
        <span style={{ fontSize: 30, color: C.fg, opacity: 0.35 }}>·</span>
        <span style={{ fontSize: 30, letterSpacing: "0.18em", textTransform: "uppercase", color: C.fg, fontWeight: 700 }}>
          {term}
        </span>
      </div>

      {/* Progress bar under the label */}
      <div
        style={{
          position: "absolute",
          top: SAFE.top + 82,
          left: SAFE.left,
          width: SAFE.right - SAFE.left,
          height: 6,
          borderRadius: 3,
          backgroundColor: C.line,
          overflow: "hidden",
        }}
      >
        <div style={{ width: `${progress * 100}%`, height: "100%", backgroundColor: C.sage }} />
      </div>

      {children}
    </AbsoluteFill>
  );
};

/** The burned-in caption band. Most people watch reels muted, so this carries the story. */
export const Captions: React.FC<{ cues: Cue[] }> = ({ cues }) => {
  const frame = useCurrentFrame();
  const cue = cues.find((c) => frame >= c.from && frame < c.to);
  if (!cue) return null;

  const local = frame - cue.from;
  const opacity = (cue.from === 0 ? 1 : interpolate(local, [0, 6], [0, 1], { extrapolateRight: "clamp" })) *
    interpolate(frame, [cue.to - 5, cue.to], [1, 0], { extrapolateLeft: "clamp" });
  const y = cue.from === 0 ? 0 : interpolate(local, [0, 8], [16, 0], { extrapolateRight: "clamp" });

  const parts = cue.text.split(/(\*[^*]+\*)/g).filter(Boolean);

  return (
    <div
      style={{
        position: "absolute",
        top: 1330,
        left: SAFE.left,
        width: SAFE.right - SAFE.left,
        textAlign: "center",
        fontFamily: CASUAL,
        fontSize: 52,
        lineHeight: 1.3,
        color: C.fg,
        opacity,
        transform: `translateY(${y}px)`,
        textWrap: "balance",
      }}
    >
      {parts.map((p, i) =>
        p.startsWith("*") ? (
          <span key={i} style={{ color: C.coral, fontStyle: "italic" }}>
            {p.slice(1, -1)}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </div>
  );
};

/** Fades a whole scene in and out so cuts never feel abrupt. */
export const SceneFade: React.FC<{ duration: number; fadeIn?: boolean; children: React.ReactNode }> = ({
  duration,
  fadeIn = true,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 8, duration - 8, duration], [fadeIn ? 0 : 1, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

/** A spring from 0 to 1 starting at `delay` frames — the house easing for pop-ins. */
export function usePop(delay = 0, damping = 14) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness: 140, mass: 0.8 } });
}

/** One token, drawn as a tinted chip like the site's TokenStrip figure. */
export const Chip: React.FC<{
  text: string;
  tint: string;
  fontSize?: number;
  style?: React.CSSProperties;
}> = ({ text, tint, fontSize = 64, style }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      padding: `${fontSize * 0.16}px ${fontSize * 0.26}px`,
      borderRadius: fontSize * 0.2,
      backgroundColor: `${tint}40`,
      border: `3px solid ${tint}`,
      fontSize,
      fontWeight: 500,
      whiteSpace: "pre",
      color: C.fg,
      ...style,
    }}
  >
    {text}
  </div>
);

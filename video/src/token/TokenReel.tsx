import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, CASUAL, SAFE, TINTS, sec } from "../brand";
import { Captions, Chip, ReelFrame, SceneFade, type Cue, useBrandFonts, usePop } from "../components/Reel";
import { QUESTION, SENTENCE, STRAWBERRY, TOKENIZER_NOTE } from "./data";

/* ── Timeline ───────────────────────────────────────────────────────────────
 * Scene lengths in seconds. Captions below are timed against these, so a
 * voiceover can be recorded straight from the caption text (see SCRIPT.md).
 */
const SCENES = [
  { id: "hook", len: 3.5 },
  { id: "split", len: 6.5 },
  { id: "number", len: 6 },
  { id: "pieces", len: 7 },
  { id: "rule", len: 6 },
  { id: "why", len: 6.5 },
  { id: "cta", len: 4.5 },
] as const;

type SceneId = (typeof SCENES)[number]["id"];

const START: Record<SceneId, number> = {} as Record<SceneId, number>;
const LEN: Record<SceneId, number> = {} as Record<SceneId, number>;
{
  let t = 0;
  for (const s of SCENES) {
    START[s.id] = t;
    LEN[s.id] = sec(s.len);
    t += sec(s.len);
  }
}

export const TOKEN_REEL_FRAMES = SCENES.reduce((n, s) => n + sec(s.len), 0);

/** Caption cues, in seconds relative to the start of each scene. */
const CUES: Array<[SceneId, number, number, string]> = [
  ["hook", 0, 3.5, "Why can AI stumble on a question *this easy*?"],
  ["split", 0, 3, "Because AI doesn’t read *letters*."],
  ["split", 3, 6.5, "It reads *tokens*: chunks of text."],
  ["number", 0, 3, "To the model, *strawberry* is one token…"],
  ["number", 3, 6, "…just the number *101830*. The r’s are out of sight."],
  ["pieces", 0, 3.3, "Common words are usually *one token*."],
  ["pieces", 3.3, 7, "Long or rare words get *split into pieces*."],
  ["rule", 0, 2.6, "Rule of thumb in English:"],
  ["rule", 2.6, 6, "*100 tokens* is about *75 words*."],
  ["why", 0, 3.2, "Why it matters: you *pay* per token…"],
  ["why", 3.2, 6.5, "…and a model can only *hold* so many at once."],
  ["cta", 0, 4.5, "One AI term at a time. *Follow* for the next one."],
];

const cues: Cue[] = CUES.map(([scene, from, to, text]) => ({
  from: START[scene] + sec(from),
  to: START[scene] + sec(to),
  text,
}));

export const TokenReel: React.FC = () => {
  useBrandFonts();
  return (
    <ReelFrame term="Token">
      <Scene id="hook"><Hook /></Scene>
      <Scene id="split"><Split /></Scene>
      <Scene id="number"><AsNumber /></Scene>
      <Scene id="pieces"><Pieces /></Scene>
      <Scene id="rule"><Rule /></Scene>
      <Scene id="why"><Why /></Scene>
      <Scene id="cta"><Cta /></Scene>
      <Captions cues={cues} />
    </ReelFrame>
  );
};

const Scene: React.FC<{ id: SceneId; children: React.ReactNode }> = ({ id, children }) => (
  <Sequence from={START[id]} durationInFrames={LEN[id]} name={id}>
    <SceneFade duration={LEN[id]} fadeIn={START[id] > 0}>{children}</SceneFade>
  </Sequence>
);

/** The stage between the series label and the captions. */
const Stage: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      position: "absolute",
      top: 360,
      bottom: 1920 - 1290,
      left: SAFE.left,
      right: 1080 - SAFE.right,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      ...style,
    }}
  >
    {children}
  </div>
);

const Kicker: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => {
  const p = usePop(delay);
  return (
    <div
      style={{
        fontSize: 34,
        letterSpacing: "0.16em",
        textTransform: "uppercase",
        color: C.sage,
        marginBottom: 40,
        opacity: p,
      }}
    >
      {children}
    </div>
  );
};

/* ── 1. Hook ─────────────────────────────────────────────────────────────── */

const WORD = "strawberry";

const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const lineIn = 1;
  let r = 0;
  return (
    <Stage>
      <div style={{ fontSize: 76, color: C.fg, opacity: 0.8 * lineIn, marginBottom: 10 }}>How many r’s in</div>
      <div style={{ display: "flex", fontSize: 140, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
        {WORD.split("").map((ch, i) => {
          const isR = ch === "r";
          const nthR = isR ? r++ : -1;
          // The whole question is on screen from frame 0 (it's the scroll-stopper); each r then lights up in turn.
          const shown = 1;
          const lit = isR ? interpolate(frame, [18 + nthR * 9, 24 + nthR * 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
          return (
            <span
              key={i}
              style={{
                opacity: shown,
                color: lit > 0.5 ? C.coral : C.fg,
                transform: `translateY(${(1 - shown) * 30}px) scale(${1 + lit * 0.12 * (1 - Math.min(1, Math.max(0, (frame - 24 - nthR * 9) / 10)))})`,
                display: "inline-block",
              }}
            >
              {ch}
            </span>
          );
        })}
        <span>?</span>
      </div>
      <Answer />
    </Stage>
  );
};

const Answer: React.FC = () => {
  const p = usePop(56, 10);
  return (
    <div
      style={{
        marginTop: 70,
        width: 170,
        height: 170,
        borderRadius: 85,
        border: `5px solid ${C.coral}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 110,
        fontWeight: 700,
        color: C.coral,
        transform: `scale(${p})`,
      }}
    >
      3
    </div>
  );
};

/* ── 2. The question splits into tokens ──────────────────────────────────── */

const Split: React.FC = () => {
  const frame = useCurrentFrame();
  // 0 = one plain line of text, 1 = seven separate tinted chips.
  const apart = interpolate(frame, [18, 42], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const count = usePop(60);
  const tally = Math.round(interpolate(frame, [60, 84], [0, QUESTION.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  return (
    <Stage>
      <Kicker>What the model actually reads</Kicker>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          columnGap: apart * 18,
          rowGap: 26,
          maxWidth: 880,
        }}
      >
        {QUESTION.map((t, i) => {
          const lift = interpolate(frame, [18 + i * 3, 30 + i * 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const tint = TINTS[i % TINTS.length];
          return (
            <Chip
              key={i}
              text={t.text.trimStart()}
              tint={tint}
              fontSize={78}
              style={{
                backgroundColor: `${tint}${alphaHex(0.25 * apart)}`,
                borderColor: `${tint}${alphaHex(apart)}`,
                transform: `translateY(${-lift * 10 + lift * 10 * (i % 2 ? 1 : -1) * 0.3}px)`,
              }}
            />
          );
        })}
      </div>
      <div style={{ marginTop: 80, display: "flex", alignItems: "baseline", gap: 22, opacity: count, transform: `scale(${0.8 + 0.2 * count})` }}>
        <span style={{ fontSize: 150, fontWeight: 700, color: C.sage, lineHeight: 1 }}>{tally}</span>
        <span style={{ fontSize: 56, color: C.fg, opacity: 0.85 }}>tokens</span>
      </div>
    </Stage>
  );
};

/* ── 3. "strawberry" is one token: a number ─────────────────────────────── */

const AsNumber: React.FC = () => {
  const frame = useCurrentFrame();
  const grow = usePop(4, 16);
  // The chip flips over (scaleY 1 → 0 → 1) and comes back as its token ID.
  const flip = interpolate(frame, [70, 80, 90], [1, 0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const showId = frame >= 80;
  const idLabel = usePop(92);
  const letters = interpolate(frame, [100, 120], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Stage>
      {/* The rest of the question, dimmed */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", opacity: 0.35, marginBottom: 90 }}>
        {QUESTION.map((t, i) => (
          <Chip
            key={i}
            text={t.text.trimStart()}
            tint={TINTS[i % TINTS.length]}
            fontSize={38}
            style={{ visibility: i === STRAWBERRY ? "hidden" : "visible" }}
          />
        ))}
      </div>

      <div style={{ transform: `scale(${(0.5 + 0.5 * grow) * 1}) scaleY(${flip})` }}>
        {showId ? (
          <Chip text="101830" tint={C.sky} fontSize={150} style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }} />
        ) : (
          <Chip text="strawberry" tint={TINTS[STRAWBERRY % TINTS.length]} fontSize={130} />
        )}
      </div>

      <div style={{ marginTop: 34, fontSize: 36, color: C.sky, opacity: idLabel, letterSpacing: "0.04em" }}>
        token #101830 · one number, no letters
      </div>

      {/* The letters the model never gets to look at */}
      <div style={{ display: "flex", gap: 10, marginTop: 70, opacity: letters }}>
        {WORD.split("").map((ch, i) => (
          <div
            key={i}
            style={{
              width: 66,
              height: 80,
              borderRadius: 12,
              border: `2px dashed ${ch === "r" ? C.coral : C.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 46,
              color: ch === "r" ? C.coral : C.fg,
              opacity: ch === "r" ? 0.75 : 0.3,
            }}
          >
            {ch}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 50, fontSize: 28, color: C.fg, opacity: 0.45 * letters }}>{TOKENIZER_NOTE}</div>
    </Stage>
  );
};

/* ── 4. Common words vs. long words ─────────────────────────────────────── */

const Pieces: React.FC = () => {
  const frame = useCurrentFrame();
  const rows = [SENTENCE.slice(0, 2), SENTENCE.slice(2)];
  const oneToken = usePop(40);
  const split = usePop(105);
  const apart = interpolate(frame, [100, 118], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <Stage>
      <Kicker>Tokenization isn’t magic!</Kicker>

      {/* Row 2 first: the common words, each one token */}
      <div style={{ display: "flex", gap: 22, alignItems: "flex-start", opacity: interpolate(frame, [4, 14], [0, 1], { extrapolateRight: "clamp" }) }}>
        {rows[1].map((t, i) => (
          <TokenWithId key={i} text={t.text.trimStart()} id={t.id} tint={TINTS[(i + 2) % TINTS.length]} idDelay={20 + i * 6} />
        ))}
      </div>
      <Label color={C.sage} p={oneToken}>1 word → 1 token</Label>

      <div style={{ height: 70 }} />

      {/* Row 1: one long word, two pieces */}
      <div style={{ display: "flex", gap: apart * 22, alignItems: "flex-start", opacity: split }}>
        {rows[0].map((t, i) => (
          <TokenWithId key={i} text={t.text} id={t.id} tint={TINTS[i % TINTS.length]} idDelay={115 + i * 6} joined={1 - apart} side={i === 0 ? "left" : "right"} />
        ))}
      </div>
      <Label color={C.coral} p={usePop(125)}>1 word → 2 tokens</Label>
    </Stage>
  );
};

const TokenWithId: React.FC<{
  text: string;
  id: number;
  tint: string;
  idDelay: number;
  joined?: number;
  side?: "left" | "right";
}> = ({ text, id, tint, idDelay, joined = 0, side }) => {
  const idIn = usePop(idDelay);
  const radius = 20;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <Chip
        text={text}
        tint={tint}
        fontSize={84}
        style={{
          borderTopLeftRadius: side === "right" ? radius * (1 - joined) : radius,
          borderBottomLeftRadius: side === "right" ? radius * (1 - joined) : radius,
          borderTopRightRadius: side === "left" ? radius * (1 - joined) : radius,
          borderBottomRightRadius: side === "left" ? radius * (1 - joined) : radius,
        }}
      />
      <span style={{ fontSize: 34, color: C.sky, opacity: idIn, fontVariantNumeric: "tabular-nums" }}>#{id}</span>
    </div>
  );
};

const Label: React.FC<{ color: string; p: number; children: React.ReactNode }> = ({ color, p, children }) => (
  <div
    style={{
      marginTop: 26,
      fontSize: 40,
      fontWeight: 700,
      color,
      opacity: p,
      transform: `translateY(${(1 - p) * 12}px)`,
    }}
  >
    {children}
  </div>
);

/* ── 5. Rule of thumb ───────────────────────────────────────────────────── */

const Rule: React.FC = () => {
  const frame = useCurrentFrame();
  const a = usePop(4);
  const b = usePop(18);
  const c = usePop(32);
  const big = usePop(78);
  const tokens = Math.round(interpolate(frame, [80, 120], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const words = Math.round(tokens * 0.75);

  const Row: React.FC<{ p: number; left: string; right: string }> = ({ p, left, right }) => (
    <div style={{ display: "flex", alignItems: "baseline", gap: 26, opacity: p, transform: `translateX(${(1 - p) * -40}px)`, fontSize: 64 }}>
      <span style={{ width: 90, textAlign: "right", color: C.fg, opacity: 0.5 }}>{left}</span>
      <span style={{ fontWeight: 700 }}>{right}</span>
    </div>
  );

  return (
    <Stage style={{ alignItems: "stretch" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Chip text="1 token" tint={C.sage} fontSize={84} style={{ opacity: a, transform: `scale(${0.7 + 0.3 * a})`, fontWeight: 700 }} />
        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 18 }}>
          <Row p={b} left="≈" right="4 characters" />
          <Row p={c} left="≈" right="¾ of a word" />
        </div>
      </div>

      <div
        style={{
          marginTop: 90,
          display: "flex",
          justifyContent: "center",
          alignItems: "baseline",
          gap: 30,
          opacity: big,
          transform: `translateY(${(1 - big) * 30}px)`,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ fontSize: 120, fontWeight: 700, color: C.sage }}>{tokens}</span>
        <span style={{ fontSize: 44, opacity: 0.8 }}>tokens</span>
        <span style={{ fontSize: 80, opacity: 0.5 }}>≈</span>
        <span style={{ fontSize: 120, fontWeight: 700, color: C.sand }}>{words}</span>
        <span style={{ fontSize: 44, opacity: 0.8 }}>words</span>
      </div>
    </Stage>
  );
};

/* ── 6. Why it matters: price and memory ────────────────────────────────── */

const Why: React.FC = () => {
  const frame = useCurrentFrame();
  const first = usePop(2);
  const second = usePop(sec(3.2));
  const used = Math.round(interpolate(frame, [10, sec(3)], [0, 1248], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const fill = interpolate(frame, [sec(3.4), sec(5.6)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const SEGMENTS = 24;

  return (
    <Stage>
      <Card p={first} icon="$" tint={C.coral} title="Price" body="AI services bill by the token.">
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, fontVariantNumeric: "tabular-nums" }}>
          <span style={{ fontSize: 84, fontWeight: 700, color: C.coral }}>{used.toLocaleString("en-US")}</span>
          <span style={{ fontSize: 36, opacity: 0.7 }}>tokens used</span>
        </div>
      </Card>

      <div style={{ height: 40 }} />

      <Card p={second} icon="▦" tint={C.sky} title="Memory" body="Its context window is measured in tokens.">
        <div style={{ display: "flex", gap: 5, padding: 8, borderRadius: 14, border: `3px solid ${C.sky}`, width: "100%" }}>
          {Array.from({ length: SEGMENTS }, (_, i) => {
            const on = interpolate(fill * SEGMENTS - i, [0, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div
                key={i}
                style={{ flex: 1, height: 54, borderRadius: 5, backgroundColor: TINTS[i % TINTS.length], opacity: 0.15 + 0.75 * on }}
              />
            );
          })}
        </div>
        <div style={{ marginTop: 14, fontSize: 30, opacity: 0.65 * fill, color: C.fg }}>
          {fill >= 1 ? "Full: anything more won’t fit." : "Filling up…"}
        </div>
      </Card>
    </Stage>
  );
};

const Card: React.FC<{ p: number; icon: string; tint: string; title: string; body: string; children: React.ReactNode }> = ({
  p,
  icon,
  tint,
  title,
  body,
  children,
}) => (
  <div
    style={{
      width: "100%",
      padding: "38px 44px",
      borderRadius: 32,
      backgroundColor: C.card,
      border: `2px solid ${C.line}`,
      opacity: p,
      transform: `translateY(${(1 - p) * 40}px)`,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 22, marginBottom: 10 }}>
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: `${tint}33`,
          border: `3px solid ${tint}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 34,
          fontWeight: 700,
          color: tint,
        }}
      >
        {icon}
      </div>
      <span style={{ fontSize: 50, fontWeight: 700 }}>{title}</span>
    </div>
    <div style={{ fontFamily: CASUAL, fontSize: 38, opacity: 0.8, marginBottom: 26 }}>{body}</div>
    {children}
  </div>
);

/* ── 7. Call to action ──────────────────────────────────────────────────── */

const Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const logo = usePop(0, 18);
  const word = usePop(8);
  const def = usePop(20);
  const url = usePop(36, 12);
  return (
    <AbsoluteFill>
      <Stage>
        <Img
          src={staticFile("logo.svg")}
          style={{ width: 190, height: 190, opacity: logo, transform: `scale(${logo}) rotate(${frame * 0.6}deg)` }}
        />
        <div style={{ marginTop: 50, fontSize: 150, fontWeight: 700, letterSpacing: "-0.02em", opacity: word, transform: `translateY(${(1 - word) * 20}px)` }}>
          Token
        </div>
        <div
          style={{
            marginTop: 20,
            fontFamily: CASUAL,
            fontStyle: "italic",
            fontSize: 46,
            lineHeight: 1.35,
            textAlign: "center",
            opacity: 0.9 * def,
            maxWidth: 820,
            textWrap: "balance",
          }}
        >
          A chunk of text, often a word or part of one, that an AI model reads as a number.
        </div>
        <div
          style={{
            marginTop: 64,
            padding: "22px 44px",
            borderRadius: 999,
            backgroundColor: C.fg,
            color: C.bg,
            fontSize: 44,
            fontWeight: 700,
            opacity: url,
            transform: `scale(${0.85 + 0.15 * url})`,
          }}
        >
          benliyski.com/vocabulary
        </div>
      </Stage>
    </AbsoluteFill>
  );
};

/* ── helpers ────────────────────────────────────────────────────────────── */

/** 0–1 opacity as a two-digit hex suffix for #rrggbb colours. */
function alphaHex(a: number) {
  return Math.round(Math.min(1, Math.max(0, a)) * 255)
    .toString(16)
    .padStart(2, "0");
}

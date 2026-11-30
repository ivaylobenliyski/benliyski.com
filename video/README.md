# Reels

Instagram reels for the AI Vocabulary series, made with [Remotion](https://www.remotion.dev) (videos written as React components). This is a separate project from the website: it has its own `package.json`, and the site's `tsconfig.json` and ESLint config ignore this folder, so it never affects `next build`.

It reuses the site's palette, fonts (Space Grotesk + Lora) and `../public` folder (for the logo).

## Commands

Run these from `video/`:

```bash
npm install
npm run studio          # live preview in the browser, scrub the timeline
npm run render:token    # → out/token.mp4 (1080×1920, 30 fps, H.264)
npm run still:token     # → out/token-cover.png (cover image)
npm run tokens -- "any text"   # show how GPT-4o's tokenizer splits text
```

Rendered files go to `out/`, which git ignores.

## Layout

```
src/
  brand.ts              colours, fonts, 1080×1920 size, Instagram safe area
  components/Reel.tsx   shared frame (series label, progress bar), captions, chips, animation helpers
  token/
    TokenReel.tsx       the "Token" reel: scene timeline, captions, scenes
    data.ts             real tokenizer output used on screen
    SCRIPT.md           voiceover script, Instagram caption, posting notes
```

## Adding the next term

1. Copy `src/token/` to `src/<term>/` and rewrite the scenes and the `CUES` list.
2. Register it in `src/Root.tsx` with a new `<Composition id="<term>" …>`.
3. Add `render:<term>` and `still:<term>` scripts to `package.json`.

Keep text inside `SAFE` (see `brand.ts`): Instagram covers the bottom of the reel with the caption and the right edge with its buttons.

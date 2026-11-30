# Reel: Token (AI Vocabulary #1)

**Length:** 40 s · 1080×1920 · 30 fps · no audio track (add music in Instagram, or record the voiceover below)
**Links to:** benliyski.com/vocabulary → Foundations → Language models → Tokens
**Fact source:** token splits and IDs come from GPT-4o's tokenizer (`o200k_base`, via `npm run tokens`). The "¾ of a word / 4 characters" rule of thumb matches the site's language-models guide and OpenAI's help article cited there.

## Voiceover script

Each line matches the caption on screen at that moment, so a recording drops straight in.

| Time | Scene | Line |
|---|---|---|
| 0.0–3.5 | Hook | Why can AI stumble on a question this easy? |
| 3.5–6.5 | Split | Because AI doesn't read letters. |
| 6.5–10.0 | Split | It reads tokens: chunks of text. |
| 10.0–13.0 | Number | To the model, "strawberry" is one token… |
| 13.0–16.0 | Number | …just the number 101830. The r's are out of sight. |
| 16.0–19.3 | Pieces | Common words are usually one token. |
| 19.3–23.0 | Pieces | Long or rare words get split into pieces. |
| 23.0–25.6 | Rule | Rule of thumb in English: |
| 25.6–29.0 | Rule | 100 tokens is about 75 words. |
| 29.0–32.2 | Why | Why it matters: you pay per token… |
| 32.2–35.5 | Why | …and a model can only hold so many at once. |
| 35.5–40.0 | CTA | One AI term at a time. Follow for the next one. |

## Instagram caption (draft)

> Why can AI trip over "how many r's in strawberry?" 🍓
>
> Because it never sees letters. It reads **tokens**: chunks of text that each become a number. To GPT-4o, " strawberry" is a single token: #101830.
>
> Rule of thumb: 100 tokens ≈ 75 English words. And that's what you're billed on, and what fills up a model's memory.
>
> AI Vocabulary, one term at a time. The full plain-language guide (with sources) is at benliyski.com/vocabulary, link in bio.
>
> #AI #ArtificialIntelligence #ChatGPT #LLM #MachineLearning #TechExplained #LearnAI #AIVocabulary

## Posting notes

- **Cover:** `out/token-cover.png` (frame 60: the question with the r's highlighted). Set it as the reel cover so the grid shows the hook.
- **Link:** Instagram captions aren't clickable. Put benliyski.com/vocabulary in your bio. If you boost the reel as an ad, use a tracked link, e.g. `https://benliyski.com/vocabulary/foundations/language-models?utm_source=instagram&utm_medium=reel&utm_campaign=ai-vocab&utm_content=token`.
- **Accuracy caveat:** other models split text differently, and newer models often do count the r's correctly. The reel says "can stumble", not "always fails", and notes on screen that every model has its own tokenizer.

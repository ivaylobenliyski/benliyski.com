// Prints how GPT-4o's tokenizer (o200k_base) splits the reel's example text.
// The reel hard-codes these splits in src/token/data.ts — re-run this if you
// change the examples:  npm run tokens -- "your text" "more text"
import { getEncoding } from "js-tiktoken";

const enc = getEncoding("o200k_base");
const texts = process.argv.slice(2);
const inputs = texts.length ? texts : ["strawberry", " strawberry", "Tokenization isn't magic!", "I love pizza", "unbelievably"];

for (const text of inputs) {
  const ids = enc.encode(text);
  const pieces = ids.map((id) => enc.decode([id]));
  console.log(JSON.stringify(text), "→", ids.length, "tokens");
  console.log("  pieces:", JSON.stringify(pieces));
  console.log("  ids:   ", JSON.stringify(ids));
}

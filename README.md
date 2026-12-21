# Iwasea · 𘝞𗗚
**A translation desk for reading and writing Tangut with Chinese and English.** Paste an inscription, read a line of the sutras, or start with a modern sentence and compose in Tangut. The translation appears first; the words and source passages that informed it are one scroll away.

**[Open Iwasea](https://iwasea.runnelzhang.com/)** · **Tangut ⇄ 中文 · Tangut ⇄ English** · [Start here](#run-it) · [Deploy a model-backed preview](docs/deploy.md) · [How translation works](docs/translation.md) · [Sources & licenses](public/data/SOURCES.md)

| Try this | One result |
| :--- | :--- |
| 𘝶𗦜𘃞。 | 何以故？ · *Why is that?* |
| The mother does not ride the horse. | 𗴺𘆝𗅋𗍰。 |
| 两只鸟没有听见风声。 | 𗍫𘎃𗍄𗙏𗅋𗔘。 |

The first row comes from a historical parallel; its English is a modern reading. The last two are newly composed examples, not quotations. Swap a speaker, an object or a number and try again.

## Run it

Requires **Node.js 22+**. No application-package install or remote font request is necessary.

```sh
npm start
```

Open **http://127.0.0.1:3000**. This runs the offline reading and composition layer: 503 Tangut–Chinese aligned passages, 58 editorial English readings, two searchable dictionaries, numbers and small productive constructions. Noto Serif Tangut ships with the app so the same characters render on a phone or on a desktop without a Tangut font installed.

For unrestricted sentences, connect a model to the same server. Iwasea works with one OpenAI-compatible API endpoint. Set the gateway base URL, key and model on the server, or use an existing model endpoint. See the [deployment example](docs/deploy.md) for our DeepSeek Flash configuration. For a local endpoint:

```sh
TANGUT_LLM_BASE_URL=http://127.0.0.1:11434/v1 \
TANGUT_LLM_MODEL=your-installed-model npm start
```

On Windows PowerShell, set `$env:TANGUT_LLM_BASE_URL` and `$env:TANGUT_LLM_MODEL`, then run `npm start`. A hosted model also needs its HTTPS URL and, if required, `TANGUT_LLM_API_KEY` in the server environment. Secrets stay server-side. The model is used automatically for text not resolved by the offline layer. A static-file copy by itself does not host a model. Small general models can produce fluent but incorrect interpretations; see [observed examples](docs/translation.md#what-the-model-test-actually-showed).

## Behind a translation

1. **Recover a known parallel.** A passage match links back to the aligned source. Modern Chinese paraphrases and editorial English have distinct labels.
2. **Compose from known forms.** Cardinal numbers, third-person clauses, negation and attributed speech use productive word-order rules. An inferred sentence is never marked as a manuscript quotation.
3. **Translate the rest by sense.** The model receives dictionary alternatives and nearby passages. For Chinese or English input, it identifies participants and predicates, queries bilingual synonyms, selects senses and realizes them in Tangut. Negation, quantities and multiple clauses get explicit checks; unreadable candidates are not offered as translations.
4. **Inspect the evidence.** Competing word senses remain below the answer. A related quotation supplies context; it is not automatically substituted for the requested text.

The same translator runs in Node and in the browser. A user-supplied Doge-style dictionary can be loaded in the tab; it stays on that device. A server operator may supply a local file via `TANGUT_DICTIONARY`. This repository does not redistribute that optional external dictionary.

## Interface & checks

`POST /api/translate` accepts `{ "text": "母亲不骑马。", "direction": "zh-txg", "generate": true }`. Directions: `txg-zh`, `zh-txg`, `txg-en`, `en-txg`. The response distinguishes an attested `passage`, a productive `composed` sentence, a `lexeme`, a `numeral`, and a model `draft`; `GET /api/status` reports installed data and model availability. `generate: false` performs local analysis only.

```sh
npm test
node scripts/check-browser.mjs   # Chromium/Edge via EDGE_PATH if needed
node scripts/check-service.mjs   # actual production HTTP route and configured model
```

**Origins.** This standalone product grew out of the original Tangut–Chinese translator and the [Doge Tangut plugin](https://github.com/ChouYuanjue/doge-repo/tree/master/doge-v4/tangut). The historical Glitch service is no longer the entry point.

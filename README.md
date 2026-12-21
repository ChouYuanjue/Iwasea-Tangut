[![Iwasea. Read Tangut. Write back. Two typeset characters give the title Sea of Characters.](docs/gallery/masthead.png)](https://iwasea.runnelzhang.com/)

# Iwasea

**A translation desk for Tangut, Chinese and English.** Read a line of Tangut beside its Classical Chinese parallel and an English reading. Or turn the desk around: write a sentence in Chinese or English and see how its words fit together in Tangut.

[**Open the reading desk →**](https://iwasea.runnelzhang.com/) · [Copy a sample](docs/gallery/examples.txt) · [Run it yourself](#run-iwasea) · [中文说明](README.zh-CN.md)

[![Four directions](docs/gallery/directions.svg)](#four-ways-through-the-desk) [![503 paired lines](docs/gallery/witnesses.svg)](#the-collection) [![Typeface included](docs/gallery/type.svg)](#type-and-edition)

## Read a manuscript line

![An attested line from the Avataṃsaka Sūtra, its Chinese parallel 何以故？, and its English reading “Why is that?”](docs/gallery/historical.png)

Start with [the three-character question](docs/gallery/examples.txt) illustrated here. In **Tangut → Chinese**, the desk finds *何以故？* at passage 34 of the *Avataṃsaka Sūtra*, volume 77. Switch to **Tangut → English** and the same line reads *Why is that?* The Chinese is the paired historical text; the English was written for this edition. The passage identifier below the answer lets you find the line again.

A single character is another way in. Look up its senses, then read passages where it actually occurs. When a nearby line is a useful parallel rather than a match, it appears as context rather than taking the place of the submitted sentence.

## Write in the other direction

![The mother does not ride the horse: the written Tangut signs follow the order mother, horse, not, ride.](docs/gallery/construction.png)

Type **The mother does not ride the horse.** This is a newly composed sentence, not a quotation. English puts *does not* before *ride* and *horse* afterward. The Tangut construction moves the object before the verb and places the negative immediately before *ride*. All four pieces can be read in the plate above.

For a different test, try **两只鸟没有听见风声** (“Two birds did not hear the sound of the wind”). The quantity, animal, sound and negation each matter. [The example sheet](docs/gallery/examples.txt) includes both the inputs and the Tangut outputs as selectable text.

## Four ways through the desk

| Starting text | Read or compose | API direction |
| --- | --- | --- |
| Tangut | Find the Chinese parallel or a Chinese interpretation | `txg-zh` |
| Tangut | Read an English rendering and inspect its source | `txg-en` |
| Chinese | Compose Tangut from a Chinese sentence | `zh-txg` |
| English | Compose Tangut from an English sentence | `en-txg` |

The answer comes first. Beneath it, the desk distinguishes a passage match from a word sense, numeral, productive construction or model draft. Look there to compare dictionary senses or to see why a familiar line has surfaced. Numerals, supported constructions and bundled source lookup work without a model. For unrestricted text, a configured endpoint can draft against retrieved dictionary senses and passages in all four directions.

<details>
<summary><strong>See the desk with the historical example loaded</strong></summary>

![Actual Iwasea interface displaying the Tangut question, the English answer “Why is that?”, and the source passage below.](docs/gallery/reading-desk.png)

</details>

## The collection

| Shelf | In this edition |
| --- | --- |
| Historical parallels | **503 aligned Tangut–Chinese passages** from UD Tangut–MiCA: 84 from the *Lotus Sūtra*, chapter 25, and 419 from the *Avataṃsaka Sūtra*, volume 77. |
| English readings | **58 editorial readings**, prepared from the Chinese parallels for this edition. |
| Dictionaries | **124 Chinese headwords** from Chinese Wiktionary; **508 English headwords and 658 senses** from English Wiktionary via Wiktextract. |
| Chinese search | OpenCC character variants allow simplified and traditional spellings to retrieve the same evidence; the original passage keeps its spelling. |

Bring your own compatible JSON dictionary through **Dictionaries and sources**. A file opened in the browser stays in that tab. Operators may instead set `TANGUT_DICTIONARY` to a dictionary on the server. The [source catalogue](public/data/SOURCES.md) records origins, snapshots and licenses; [translation notes](docs/translation.md) describe how passages, vocabulary and grammar reach the answer.

## Run Iwasea

Requires **Node.js 22 or later**. No application dependencies to install.

```sh
git clone https://github.com/ChouYuanjue/Iwasea.git
cd Iwasea
npm start
```

Open **http://127.0.0.1:3000**. For model-backed translation, set `TANGUT_LLM_BASE_URL`, `TANGUT_LLM_MODEL` and, for authenticated endpoints, `TANGUT_LLM_API_KEY` **on the server**. The interface accepts an OpenAI-compatible endpoint; the browser never needs the key. See the [deployment guide](docs/deploy.md) for a DeepSeek configuration and public hosting.

### Use the HTTP interface

```sh
curl -s http://127.0.0.1:3000/api/translate \
  -H 'Content-Type: application/json' \
  -d '{"direction":"en-txg","text":"The mother does not ride the horse.","generate":false}'
```

Read the `translation` field for the output string. With `generate: false`, the request uses only local resources; use `true` to let the configured model contribute when needed. `GET /api/status` reports the loaded resources and model availability. Run the test suite with `npm test`.

## Type and edition

The masthead pairs the Tangut signs for **writing** and **sea**: *Sea of Characters*, the title of a Tangut dictionary. The characters on this page are typeset with **Noto Serif Tangut** and reproduced as images, so they remain visible even in a GitHub app without a Tangut font. On the live desk the same font is served with the page, while the characters themselves remain selectable Unicode text. [Copy the texts](docs/gallery/examples.txt) or [rebuild the plates](docs/gallery/README.md).

[MIT-licensed code](LICENSE) · [Data attribution and licenses](public/data/SOURCES.md) · [Bundled typeface](public/fonts)

[How the sentence model uses a character dictionary and handles unfamiliar concepts](docs/sentence-translation.md).

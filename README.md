[![Iwasea. Read Tangut. Write back. Two typeset characters give the title Sea of Characters.](docs/gallery/masthead.png)](https://iwasea.runnelzhang.com/)

# Iwasea

**A translation desk for Tangut, Chinese and English.** Read a line of Tangut beside its Classical Chinese parallel and an English reading. Or turn the desk around: write a sentence in Chinese or English and see how its words fit together in Tangut.

[**Open the reading desk →**](https://iwasea.runnelzhang.com/) · [Copy a sample](docs/gallery/examples.txt) · [How it works](#how-iwasea-translates) · [Run it yourself](#run-iwasea) · [中文说明](README.zh-CN.md)

[![Four directions](docs/gallery/directions.svg)](#four-ways-through-the-desk) [![503 paired lines](docs/gallery/witnesses.svg)](#the-collection) [![Source-linked reading](docs/gallery/evidence.svg)](#how-iwasea-translates)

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

## How Iwasea translates

A Tangut sentence can put a translator in two very different situations. *Why is that?* is already there in the *Avataṃsaka*: the Chinese and Tangut witnesses can be opened side by side. *Meet us by the river before sunrise* has no reason to be there. A system that treats both requests as free writing may rewrite the first. One that treats both as a search may answer the second with the nearest sentence about a river. Iwasea starts by deciding which kind of work is needed, then uses the same collection from two directions: to find Tangut forms for an intended meaning, or to recover a meaning from the forms in front of it.

### A passage is a witness, not a prompt

The first stop is a concordance. Iwasea indexes the Tangut transcription and the paired Chinese text of each passage, and keeps the reference with the result. It normalizes spelling and punctuation **for search**, without altering the presented source. A modern Chinese paraphrase can lead back to a passage, but stays distinct from its Classical Chinese text; an English editorial reading is another layer again. If the concordance has an exact match, the translator can return it directly. A phrase that merely resembles the input stays below the translation as supporting material. That distinction matters in a small collection: two passages may reuse a stock opening and then say entirely different things.

Between a quotation and a completely new passage is a useful middle ground. Quantities, common constructions and reported speech can be built from words and rules. In the horse example above, the important thing isn't that the system knows four characters. It's that the horse belongs to *ride*, and that the negative belongs to the riding, not to the mother. Those roles are small enough to assign explicitly. A known passage or a sentence this layer can handle is resolved before the model is called.

### Writing: plan the sentence before choosing the characters

For an unfamiliar sentence, the [character reference](docs/sentence-translation.md) opens a different path. Rather than ask a model to recall rare characters from memory, Iwasea first asks for a plan in ordinary words. Each clause gets its own sequence of meanings, including the people or things involved, number, time and negation. English and Chinese inputs enter the same planner. Each meaning can carry a short English lemma, a Chinese equivalent and alternative names for the **same sense**. Those labels are search keys, not words to concatenate and not an instruction to translate through a finished English sentence.

Then the meaning units become dictionary queries. The sense index gathers the bundled lexicons and, when installed, an additional character reference; it can look for entries in either language and retains distinct Tangut candidates. An absent headword is not the end of a clause. The planner can describe a concept through familiar parts, then reopen the lexicon for those parts. *Sunrise*, for example, can be conveyed as *the sun rises*. That still leaves *before* to do its own job: it connects sunrise to the meeting, not to an ambiguous fragment about the river. The same device can help with a modern term by expressing what it does, rather than swapping it for a vaguely related historical object.

The model then chooses among numbered candidate senses. It can arrange the choices inside each clause, but the renderer takes the characters from the indexed entries, not from identifiers or glyphs made up by the model. Exact quantities can draw on the numeral composer. The sentence plan keeps the clauses apart: moving the verb of an embedded event into a different clause can change the story even if every character is individually plausible.

### Reading: start again with only the Tangut

Turn the desk around and the information available to the system changes. The reader receives the Tangut text, not the original Chinese or English sentence or the plan used to write it. It walks through the characters in order, looking for known multi-character forms. Where a longer form matches, the reader can also see the senses of its constituent characters; a transparent description need not be read as a stock word. The model then uses these alternatives, with nearby passages as context, to resolve the roles and write a natural Chinese or English sentence. It is a fresh act of reading, not a reconstruction from a hidden copy of the source.

One public run shows why we wanted both directions. We wrote **明天日出之前，我们在河边见面。** and submitted [the resulting Tangut](docs/gallery/examples.txt) in a new request. The reader returned **明天太阳升起之前，我们在河边相见。** The words are different, but the timing, the meeting and its location survive. For another sentence, a missing *before* or a switched participant would be more informative than a nearly identical choice of words. That's what the [round-trip tool](docs/sentence-translation.md#what-the-model-does) helps expose. It lets us ask what the Tangut text actually carries, without confusing the answer with a historical attestation or a judgment of grammaticality by a human reader.

### Four directions, one collection

The interface puts the translation first and keeps its origin with it. The person reading an inscription can move from a line to a word and then to a parallel; the person writing can reverse a sentence to see what made it across. New evidence improves both journeys: a better gloss gives the writer a better option and the reader a better interpretation. The model is part of that design, but the passage index, the dictionary and the constructions each do work of their own. See the [sentence architecture and reproducible probes](docs/sentence-translation.md), or explore the collection behind the desk below.

## The collection

| Shelf | In this edition |
| --- | --- |
| Historical parallels | **503 aligned Tangut–Chinese passages** from UD Tangut–MiCA: 84 from the *Lotus Sūtra*, chapter 25, and 419 from the *Avataṃsaka Sūtra*, volume 77. |
| English readings | **58 editorial readings**, prepared from the Chinese parallels for this edition. |
| Dictionaries | **124 Chinese headwords** from Chinese Wiktionary; **508 English headwords and 658 senses** from English Wiktionary via Wiktextract. |
| Character reference | Optional server-side reference with **6,000 source rows**; [installation and attribution](docs/sentence-translation.md#install-the-reference). |
| Chinese search | OpenCC character variants allow simplified and traditional spellings to retrieve the same evidence; the original passage keeps its spelling. |

Bring your own compatible JSON dictionary through **Dictionaries and sources**. A file opened in the browser stays in that tab. Operators may instead set `TANGUT_DICTIONARY` to a dictionary on the server. The [source catalogue](public/data/SOURCES.md) records origins, snapshots and licenses; [translation notes](docs/translation.md) describe how passages, vocabulary and grammar reach the answer.

## Run Iwasea

Requires **Node.js 22 or later**. No application dependencies to install.

```sh
git clone https://github.com/ChouYuanjue/Iwasea.git
cd Iwasea
npm start
```

Open **http://127.0.0.1:3000**. For model-backed translation, set `TANGUT_LLM_BASE_URL`, `TANGUT_LLM_MODEL` and, for authenticated endpoints, `TANGUT_LLM_API_KEY` **on the server**. The interface accepts an OpenAI-compatible endpoint; the browser never needs the key. See the [deployment guide](docs/deploy.md) for a generic endpoint example and public hosting.

### Use the HTTP interface

```sh
curl -s http://127.0.0.1:3000/api/translate \
  -H 'Content-Type: application/json' \
  -d '{"direction":"en-txg","text":"The mother does not ride the horse.","generate":false}'
```

Read `translation` for a local result, or `draft` for a model-assisted result. With `generate: false`, the request uses only local resources; use `true` to let the configured model contribute when needed. `GET /api/status` reports the loaded resources and model availability. Run the test suite with `npm test`.

## The name

*Sea of Characters* is the title of a Tangut dictionary. Its two signs, **writing** and **sea**, appear in Iwasea's masthead.

[Code license](LICENSE) · [Source catalogue and data licenses](public/data/SOURCES.md)

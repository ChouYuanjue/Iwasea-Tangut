[![Iwasea. Read Tangut. Write back.](docs/gallery/masthead.png)](https://iwasea.runnelzhang.com/)

# Iwasea

**A translation desk for Tangut, Chinese and English.** Read a Tangut manuscript alongside its Classical Chinese parallel and English reading, or compose in Tangut from either language.

[**Open the reading desk →**](https://iwasea.runnelzhang.com/) · [Copy a sample](docs/gallery/examples.txt) · [How it works](#how-iwasea-translates) · [Run it yourself](#run-iwasea) · [中文说明](README.zh-CN.md)

[![Four directions](docs/gallery/directions.svg)](#four-ways-through-the-desk) [![503 paired lines](docs/gallery/witnesses.svg)](#the-collection) [![Source-linked reading](docs/gallery/evidence.svg)](#how-iwasea-translates)

## Read a manuscript line

![A Tangut line from the Avataṃsaka Sūtra, its Chinese parallel 何以故？, and its English reading “Why is that?”](docs/gallery/historical.png)

Paste [the three-character question](docs/gallery/examples.txt). In **Tangut → Chinese**, the desk finds *何以故？* in the *Avataṃsaka Sūtra*, volume 77, passage `avatamsaka_sutra_0034`. Switch to **Tangut → English** for the editorial reading *Why is that?* Try a single character to explore its senses and see where it occurs.

## Write in the other direction

![The mother does not ride the horse: mother, horse, not, ride.](docs/gallery/construction.png)

Type **The mother does not ride the horse.** In the Tangut construction, *horse* precedes the verb, and the negative sits next to *ride*. The four characters read in order: mother, horse, not, ride.

Next try **两只鸟没有听见风声** (“Two birds did not hear the sound of the wind”). The count belongs with the birds, and the negative applies to hearing. [The example sheet](docs/gallery/examples.txt) has the inputs and Tangut outputs.

## Four ways through the desk

| Starting text | Read or compose | API direction |
| --- | --- | --- |
| Tangut | Chinese parallel or interpretation | `txg-zh` |
| Tangut | English reading | `txg-en` |
| Chinese | Tangut composition | `zh-txg` |
| English | Tangut composition | `en-txg` |

Beneath each answer, the desk shows its source: a passage, dictionary sense, numeral, construction or model draft. Passage lookup, numerals and supported constructions run locally. An OpenAI-compatible endpoint adds model-assisted translation in all four directions.

<details>
<summary><strong>Open the reading desk preview</strong></summary>

![Iwasea showing the Tangut question, its English reading and the linked source passage.](docs/gallery/reading-desk.png)

</details>

## How Iwasea translates

*Why is that?* leads into a manuscript. *Meet us by the river before sunrise* starts with an intended meaning. Iwasea uses the same collection for both tasks: the concordance finds a documented passage; the sense index and sentence planner compose new ones.

### Start with the concordance

Iwasea indexes each Tangut transcription alongside its Classical Chinese parallel and passage identifier. Search folds Chinese character variants and punctuation; the result displays the original text with its modern Chinese and English readings where available. The concordance returns exact passages and shows related lines as context. Numerals, common constructions and reported speech can also be resolved locally: the horse belongs to *ride*, and the negative applies to the action.

### When a word spells a name

A pair of Tangut characters may spell a speaker’s name even when each character has a plausible meaning of its own. For Chinese readings, Iwasea scores spans of two to four characters using their position, neighbours and recorded sound loans. It then looks for Chinese names that match the possible pronunciations. A parallel passage can help identify the speaker before a quotation.

Exact readings take priority. If none match, the reader takes up to eight likely pronunciation sequences and searches names of the same length under the same first syllable. It compares the remaining sounds by their initials and first vowels. The index is built on the first miss and reused for later lines. The resulting spellings are candidates for contextual review. [Build the optional indexes and check their coverage](docs/phonetic-readings.md).

When the dictionary has no entry for a whole name, Iwasea also searches for the name as a unit. It combines character readings, historical sound correspondences and spellings found in biographies, then checks where the name begins and ends. The translator sees up to three suggestions alongside the ordinary senses. In a [masked retrieval test](docs/phonetic-readings.md#masked-evaluation), the correct spelling appeared in the first three suggestions at **45 of 101** positions, up from **18** with the previous reading threshold. This measures candidate retrieval before translation.

### Plan the clause, then choose the characters

For a new sentence, the planner starts with each clause’s participants, action, quantity, time and polarity. Chinese and English inputs share the same plan. Each meaning unit carries lookup terms in both languages, so the index can retrieve several Tangut senses and forms for the model to choose from.

A meaning can also be expressed through more elementary words. *Sunrise* becomes *the sun rises*, while *before* establishes that the meeting comes earlier. The planner can describe an unfamiliar object through its function using available Tangut vocabulary. The model selects numbered entries and orders them within each clause; the renderer assembles their indexed forms and supplies exact quantities through the numeral composer.

### Read the Tangut again

On the return trip, the reader starts with the Tangut text alone. It searches for multi-character forms and opens their constituent senses alongside nearby passages. Those clues let it read a conventional expression as a whole or interpret a description word by word, then express the sentence in Chinese or English.

In one public run, **明天日出之前，我们在河边见面。** came back as **明天太阳升起之前，我们在河边相见。** The phrasing changed; the time, meeting and place carried through. The [round-trip tool](docs/sentence-translation.md#what-the-model-does) lets you inspect those choices in a fresh reading of [the Tangut output](docs/gallery/examples.txt). See the [sentence architecture](docs/sentence-translation.md) and [coverage checks](docs/translation-coverage.md).

## The collection

| Shelf | In this edition |
| --- | --- |
| Historical parallels | **503 Tangut–Chinese passages** from UD Tangut–MiCA: 84 from the *Lotus Sūtra*, chapter 25, and 419 from the *Avataṃsaka Sūtra*, volume 77. |
| English readings | **58 editorial readings** from the Chinese parallels. |
| Dictionaries | **124 Chinese headwords** from Chinese Wiktionary; **508 English headwords and 658 senses** from English Wiktionary via Wiktextract. |
| Character reference | Optional server-side reference with **6,000 source rows**; [installation and attribution](docs/sentence-translation.md#install-the-reference). |
| Chinese search | OpenCC maps simplified and traditional forms for lookup. |

Load a compatible JSON dictionary through **Dictionaries and sources** for the current browser tab, or set `TANGUT_DICTIONARY` for a server-side dictionary. See the [source catalogue](public/data/SOURCES.md) for versions and licenses.

## Run Iwasea

Requires **Node.js 22 or later**. Run:

```sh
git clone https://github.com/ChouYuanjue/Iwasea-Tangut.git
cd Iwasea-Tangut

npm start
```

Open **http://127.0.0.1:3000**. To enable model-backed translation, set `TANGUT_LLM_BASE_URL`, `TANGUT_LLM_MODEL` and the optional `TANGUT_LLM_API_KEY` on the server. See the [deployment guide](docs/deploy.md) for OpenAI-compatible endpoint configuration and public hosting.

### Use the HTTP interface

```sh
curl -s http://127.0.0.1:3000/api/translate \
  -H 'Content-Type: application/json' \
  -d '{"direction":"en-txg","text":"The mother does not ride the horse.","generate":false}'
```

`generate: false` returns a local `translation`; `generate: true` enables a model-assisted `draft` when needed. `GET /api/status` lists the loaded resources and model availability. Run `npm test` to check the installation.

## The name

The masthead pairs **writing** and **sea**, the two characters in the title of the Tangut dictionary *Sea of Characters*.

[Code license](LICENSE) · [Source catalogue and data licenses](public/data/SOURCES.md)

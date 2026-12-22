# Sentence translation

Iwasea can consult a character reference while composing and reading sentences. The lookup runs on the host, not in the browser; the client calls the same translation endpoint as before.

## Install the reference

From a checkout with Node 22 or later:

    node scripts/fetch-grounding.mjs

Restart the application after installation. To share a single copy across releases, pass an absolute filename to the installer and set `IWASEA_CHARACTER_REFERENCE` to that path on the server. The hash and source revision are pinned. A fresh install without the extra reference retains the bundled dictionary and the original sentence composer. The public status endpoint reports `characterReferenceRows` and `groundedForms`; the second is the number of distinct indexed forms across all sources, **not** a number of translated sentences.

The installed resource is [C27Ezx/TangutTranslator](https://github.com/C27Ezx/TangutTranslator/tree/a2695dae20af20fc1d2b0c38295eb8b9a743d2eb), which credits Alan Downes and [tangut.info](https://www.tangut.info/) for its 6,000-row indexing of Li Fanwen’s dictionary. The upstream repository publishes an [MIT license](https://github.com/C27Ezx/TangutTranslator/blob/a2695dae20af20fc1d2b0c38295eb8b9a743d2eb/LICENSE). Iwasea does not relicense, bundle, or serve the source file. The sentence index uses meanings, grammatical categories, pronunciation and name hints. Proposed compounds are not treated as dictionary headwords. Bundled Wiktionary and MiCA data keep their own [attributions](../public/data/SOURCES.md).

## Bilingual word evidence

`lib/tangutdata.json.gz` is a compact extraction of [tinbreaker/tangutdata](https://github.com/tinbreaker/tangutdata/tree/b97b82f2dd10a42776e3ae4e0b739a4e8e262d76) ([MIT notice](../lib/TANGUTDATA-LICENSE.txt)). Rebuild with `node scripts/build-reference.mjs [local-tangutdata.json]`. The pinned input has 6,090 character rows and 18,292 word rows. The server indexes 18,228 multi-character forms with a usable reading. Counts refer to entries, not distinct verified senses. Name transcriptions are separate from literal senses. Some English glosses are approximate or narrower than the Chinese. Server-side `TANGUT_DICTIONARY` entries also participate in sentence lookup; browser imports remain local.

The reader considers overlapping word candidates alongside individual character senses. For English readings of compound-rich passages it can check an intermediate Chinese reading against the original Tangut and the same lexical evidence. Established clause repairs and marked modern coinages retain their independent component evidence. A dictionary match is not necessarily the correct segmentation or interpretation.

## What the model does

* **Writing:** plan the propositions and their relationships; look for dictionary senses in English and Chinese; compose an unfamiliar concept from an intelligible description when a single word is missing; choose and arrange the resulting forms within each clause. Exact whole phrases are not necessary.
* **Reading:** independently look up the supplied Tangut forms and their possible senses, retrieve manuscript contexts that share distinctive two- to six-character runs (including Chinese evidence for an English reading), preferring passages that cover different parts of the input, and produce a natural reading of the whole passage. Switching direction does not transmit the initial modern-language sentence or any private code for it.
* **Meaning check:** for longer or ambiguous compositions a separate reader reads only the Tangut. If that reading lost an important detail, the writer tries another expression; a comparison of independently produced readings selects the better candidate. No original sentence is stored or supplied when the user later switches direction.
* **Checking:** `node scripts/roundtrip.mjs cases.jsonl` accepts one JSON object per line with `text` and `direction`. It prints the original, written Tangut, a fresh reverse translation, and elapsed time. Set `IWASEA_TEST_URL` to test a deployed instance instead of local configuration. A readable reverse translation is useful feedback about missing roles and quantities; it is not a substitute for an independent Tangut reader.

Two points of comparison: [Zheng & Yu’s Tangut–Chinese lexicon-aligned prompting](https://aclanthology.org/2025.alp-1.16/) demonstrates the value of explicit word senses for Tangut reading; [Machine Translation from One Book](https://lukemelas.github.io/mtob/) studies giving a model curated grammar and language reference material. Iwasea uses these principles at inference time without borrowing their trained models or claiming their evaluation results.

### Quantity conflicts in the source table

The raw snapshot remains unchanged. When an ordinary cardinal (optionally with 年, 兩 or 時) has the **same Chinese and English glosses** as a longer, canonical form ending in that entry, the index checks the values against the existing [numeral composition](https://www.unicode.org/L2/L2025/25055-ktangutnumeric.pdf). A mismatch is marked `TangutData + numeral composition`, not presented as a verbatim source gloss. This affects seven entries in the pinned snapshot. For example, `𘕕𗤒` is three years, while `𗰗𘕕𗤒` is thirteen years. `𗰗𘉋` is eighteen, not twenty-eight. See also the [TDO example collection](https://github.com/wjhuah/tdo/tree/0f3c6d100f28de2c3651a473a64ddcf451052644), locations 孟子20.7 and 谚语 31B4 respectively. The counted unit can still be ambiguous: 時 need not denote clock time.

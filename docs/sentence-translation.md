# Sentence translation

Iwasea can consult a character reference while composing and reading sentences. The lookup runs on the host, not in the browser; the client calls the same translation endpoint as before.

## Install the reference

From a checkout with Node 22 or later:

    node scripts/fetch-grounding.mjs

Restart the application after installation. To share a single copy across releases, pass an absolute filename to the installer and set `IWASEA_CHARACTER_REFERENCE` to that path on the server. The hash and source revision are pinned. A fresh install without the extra reference retains the bundled dictionary and the original sentence composer. The public status endpoint reports `characterReferenceRows` and `groundedForms`; the second is the number of distinct indexed forms across all sources, **not** a number of translated sentences.

The installed resource is [C27Ezx/TangutTranslator](https://github.com/C27Ezx/TangutTranslator/tree/a2695dae20af20fc1d2b0c38295eb8b9a743d2eb), which credits Alan Downes and [tangut.info](https://www.tangut.info/) for its 6,000-row indexing of Li Fanwen’s dictionary. The upstream repository publishes an [MIT license](https://github.com/C27Ezx/TangutTranslator/blob/a2695dae20af20fc1d2b0c38295eb8b9a743d2eb/LICENSE). Iwasea does not relicense, bundle, or serve the source file. Search consumes the Unicode mapping and short meaning fields, not the phonetic tables or speculative compound list. Bundled Wiktionary and MiCA data keep their own [attributions](../public/data/SOURCES.md).

## What the model does

* **Writing:** plan the propositions and their relationships; look for dictionary senses in English and Chinese; compose an unfamiliar concept from an intelligible description when a single word is missing; choose and arrange the resulting forms within each clause. Exact whole phrases are not necessary.
* **Reading:** independently look up the supplied Tangut forms and their possible senses, retrieve manuscript contexts that share distinctive two- to six-character runs (including Chinese evidence for an English reading), preferring passages that cover different parts of the input, and produce a natural reading of the whole passage. Switching direction does not transmit the initial modern-language sentence or any private code for it.
* **Meaning check:** for longer or ambiguous compositions a separate reader reads only the Tangut. If that reading lost an important detail, the writer tries another expression; a comparison of independently produced readings selects the better candidate. No original sentence is stored or supplied when the user later switches direction.
* **Checking:** `node scripts/roundtrip.mjs cases.jsonl` accepts one JSON object per line with `text` and `direction`. It prints the original, written Tangut, a fresh reverse translation, and elapsed time. Set `IWASEA_TEST_URL` to test a deployed instance instead of local configuration. A readable reverse translation is useful feedback about missing roles and quantities; it is not a substitute for an independent Tangut reader.

Two points of comparison: [Zheng & Yu’s Tangut–Chinese lexicon-aligned prompting](https://aclanthology.org/2025.alp-1.16/) demonstrates the value of explicit word senses for Tangut reading; [Machine Translation from One Book](https://lukemelas.github.io/mtob/) studies giving a model curated grammar and language reference material. Iwasea uses these principles at inference time without borrowing their trained models or claiming their evaluation results.

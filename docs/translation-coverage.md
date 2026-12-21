# Checking whether a translation keeps its meaning

The check is split into three slices:

- **Modern dialogue:** [Tatoeba, Mandarin and English](https://tatoeba.org/en/downloads), contributed sentences (default CC BY 2.0 FR, see linked sentence for attribution). The sample contains general sentences and separate random draws within topic buckets for telephones, computing, transport, and equipment. Buckets use keywords only to select evaluation sentences; the translator never gets the sample or the buckets.
- **Historical vernacular and literary phrases:** [Golden Guide / Grains of Gold Placed in the Palm](https://www.babelstone.co.uk/Tangut/Golden-Guide.html), using Andrew West’s Tangut transcription, with linked Chinese readings and Marc Miyake’s English readings. Its lines represent verse and lists, not modern conversation.
- **Historical Buddhist prose:** [Question Asked by the Dragon King of the Sea (T599)](https://www.babelstone.co.uk/Tangut/DragonKing.html), from Andrew West’s online transcription with the Chinese parallel. Damaged lines with missing characters are not included. This source is separate from the two texts indexed by Iwasea for retrieval.

The manifest contains source IDs and URLs, source-file SHA-256 values, and the deterministic selection seed. Sourcing, model development and the final sample are separate. Do not treat a known source as proof that the underlying model has never seen it. Evaluate modern inputs by translating into Tangut and then in a fresh inverse call that receives only Tangut. Evaluate historical Tangut inputs by translating directly and compare with the independent source reading. Accordingly, modern meaning preservation is **not** evidence of historically idiomatic Tangut.

## Reproduction

1. Save the language data snapshots separately from the app: downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2 as en.bz2; the corresponding cmn/cmn_sentences.tsv.bz2 as zh.bz2; and the two BabelStone pages as golden.html and king.html. Record snapshot hashes; Tatoeba updates, so the linked IDs in the manifest are authoritative for this run.
2. Run python scripts/sample-coverage.py path/to/snapshots. This draws 15 development and 33 test cases into separate files. The manifest is safe to distribute without redistributing the third-party readings or full exports.
3. Run node --env-file=/path/to/your/ignored/model.env scripts/probe-coverage.mjs /path/to/app /path/to/corpus.test.json base /path/to/results.jsonl 3. Use an empty results file or a new path for each run. The runner uses the destination app’s installed character reference. The optional version parameter is for running separately staged experiment builds; the production path uses base. The functional arm tries attested ingredients in new descriptions, while the literal arm tries component meanings.
4. Use scripts/grade-coverage.mjs with the manifest and raw outputs for model-blinded candidate ordering, followed by a human spot-check. Grades: 2 = preserves main event(s), roles, quantity, modality, and referents; 1 = partial; 0 = materially wrong. A nonempty answer only measures availability. The evaluator is still an LLM, and scores are descriptive judgments, not a certified benchmark. Scores may vary between runs even with identical temperature.

## What the first comparison showed

The then-public release produced something for all 33 cases. The review found 4 full, 11 partial and 18 failed meaning readings. The experimental functional-definition branch also produced something for all 33: 3 full, 13 partial and 17 failed. For the 12 English round trips, the public branch had 2 full / 3 partial; the functional branch had 1 full / 5 partial. That does **not** support replacing the translation path by longer descriptions across the board. On the development slice, literal decomposition helped a transparent term like a foot-powered bicycle but made “computer” into a “flashing brain.” A functional rendering can be interpretable as a “device for sending and receiving sound” without distinguishing telephone from radio or preserving the surrounding actions.

A product label for any automatically generated description should distinguish **synthetic composition with attested words** from **an attested historical term**. Never feed the user's source sentence, stored gloss notes or an answer key into the independent reverse call.

## Clause organization diagnostic

The footer’s public sentence about the configured model is useful as a regression check outside the random sample. Assess four independent aspects: condition is truly a condition; the sending act still occurs; the text and evidence are both objects of that act; and the configured model remains the recipient. In a baseline replay the inverse turned the condition into “did not know how,” changed the sending into an inability, and did not preserve the two objects or the recipient. Making the condition explicit before translation and translating condition/result as separate units both recovered an “if … then …” frame, but still lost the two objects and the receiver. Neither experimental variant has been enabled in production.

See the [per-case grades](coverage-assessment.json) for the frozen held-out sample. The files contain source IDs, not user text or source dumps. Individual follow-up reads vary; the result is about the sample, not a general capability claim.

# How Iwasea translates
The result can be **a historical parallel, a composed sentence, or a model-assisted translation**. These three deserve different labels, not three different buttons.

## A word is not a sentence
*The mother does not ride the horse* has four pieces of meaning that must survive writing in Tangut: mother, horse, ride and negation. A dictionary in source order gives mother–not–ride–horse. The construction instead produces **𗴺𘆝𗅋𗍰。** (mother–horse–not–ride). Swap *mother* for *teacher* and the first sign changes; *the teacher hears three horses* keeps the number attached to the object.

For speech verbs the listener has a different role. In **𗢳𗗚𗵃𘟙𗗙𘘥：** the first glyph is the Buddha, not the whole subject phrase; the rest includes the listener and speech frame. The engine reads it as “佛对海龙王说：” or “The Buddha speaks to the dragon king of the sea:”. The reverse composes a semantically similar line with a different attested speech verb; it is not a facsimile of the original. See the [Sea Dragon King transcription](https://www.babelstone.co.uk/Tangut/DragonKing.html) and the attributed speech frames in MiCA `lotus_sutra_0052` and `avatamsaka_sutra_0008`.

For number phrases the current composer uses the unclassified number–noun construction, not a universal prescription for classifiers. Tangut also has other noun/number/classifier orders (Guillaume Jacques, [Tangut Language, examples 8–10](https://www.academia.edu/35181362/Tangut_Language_Encyclopedia_of_Chinese_Language_and_Linguistics)). The renderer makes a semantic rather than a philological draft: e.g. an English do/did negation can lose its tense distinction on a round trip.

## What the model test actually showed
The procedure used a local Ollama instance, Qwen2.5 1.5B, zero temperature, the bundled data and an optionally supplied legacy Doge dictionary. To run the same inputs use `scripts/model-smoke.mjs` and `scripts/check-service.mjs`. No reported score is borrowed from another system.

- Without grounding the model transliterated or repeated the input. For the Sea Dragon King introducing line, one direct Chinese output was “返爾汝譜”; a first retrieval draft said only “The Buddha said”. The explicit speaker and listener construction now preserves both.
- “Two birds did not hear the wind” and “两只鸟没有听见风声” previously returned no usable candidate through the HTTP endpoint. With the general count-and-predicate construction, their outputs are **𗍫𘎃𗍄𗅋𗔘。** and **𗍫𘎃𗍄𗙏𗅋𗔘。**; the second retains the explicit *sound*. These examples helped develop the mechanism and are not blind accuracy measurements.
- On **𘌽𗍊𗔘𗧓：** the model still returned “This is as I hear.” It roughly follows *Thus have I heard* but is not idiomatic. On the numbered classical interrogative from the same source the little model confused the sense of the sentence. For a new specialist text, compare the proposed interpretation to the evidence rather than assuming a fluent result is exact.
- A 1.5B instance is a local connectivity test, not a recommended general translator. Richer models can use the very same server interface. A model being installed, or an endpoint returning HTTP 200, is not evidence that it translated a specific new sentence correctly.

## Design references
- [Zheng & Yu (ALP 2025)](https://aclanthology.org/2025.alp-1.16/) compare dictionary-conditioned literal and free Tangut-to-Chinese translations. Their experiments are not a demonstration of English or reverse translation.
- [Tanzer et al., Machine Translation from One Book](https://arxiv.org/abs/2309.16575) provide a useful precedent for working from grammar, dictionaries and parallel examples for an unfamiliar language.
- [MiCA treebank](https://github.com/UniversalDependencies/UD_Tangut-MiCA), [Unicode Tangut numerals](https://www.unicode.org/L2/L2025/25055-ktangutnumeric.pdf) and [Wiktionary extraction provenance](../public/data/SOURCES.md) supply independently inspectable evidence.
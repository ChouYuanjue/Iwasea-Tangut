# Phonetic spans in Chinese readings

A source span can represent a name even if its characters have ordinary
verbal senses. The optional reader scores windows of two to four glyphs using
their pronunciations, loan annotations, position and neighbors. A separate
lookup uses observed syllable correspondences to rank Chinese spellings.
Modern pinyin is a retrieval key, not a reconstruction of medieval Chinese.
The search can miss names and can return ordinary phrases.

Compound segmentation assigns each position to a single span. Cross-references
in Li Fanwen entries allow alternate compounds without rewriting the user's
text. A second reading is requested for a recovered compound or a close
classical parallel. An opening speaker can be corrected directly when a
phonetic candidate also introduces speech in the retrieved passage.

## Optional local build

Run from `.resources/verbs` with Python 3, scikit-learn and OpenCC.
The inputs are local data files, outside the repository.

- Use the [gujilab corpus](https://github.com/gujilab/chinese-classical-corpus/tree/09a6873e46760f20027e20bf48814f5c5cc05d66/output). Copy the JSON files named jinshu, shiji, hanshu, houhanshu and sanguozhi from histories, lunyu, mengzi, daxue and zhongyong from sishu, and xiaojing, gongyang and guliang from shisanjing.
- Supply [pinyin.txt](https://github.com/mozillazg/pinyin-data) v0.16.2 and a screened [TDO](https://github.com/wjhuah/tdo) segments.tsv in ../lex2/tdo with tx, zh, category, shared8 and family columns. The optional novel.json array excludes matching text fields from training.
- Run `python ../../scripts/fit-phonetic.py`. Install phonetic.json.gz and contexts.json.gz in the server's .resources directory and restart. Keep masked-names.json offline.
- From the repository root use `node scripts/check-phonetic.mjs .resources/verbs/masked-names.json` with the model installed.

The evaluation excludes selected full names from the sound correspondence
table and training windows. It counts proposed spans at annotated positions
before overlap resolution. It does not estimate precision on unlabelled
text. Names and quotations can occur in the independent historical index.
Neither the index nor the alternate glossary is a gold translation.

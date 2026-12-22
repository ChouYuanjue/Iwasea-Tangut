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

## Whole-name retrieval

The optional whole-name index scores complete Chinese spellings against sparse Tangut-to-Chinese character correspondences. It combines sound loans, dictionary glosses, pinyin, historical phonological categories and name frequency in historical texts. A logistic classifier scores boundaries using neighbouring glyphs and the gap between competing spellings. Non-overlapping proposals enter the Chinese draft as tentative readings. Exact dictionary forms are excluded from these suggestions. The older phonetic reader remains available for passage review.

### Masked evaluation

Hold out names by Chinese spelling across three folds. Hide their Tangut forms from the compound list at evaluation time. A missing annotation means at least one character lacks the expected quoted sound loan. All 101 such occurrences in fold 0 have full entries in the intact dictionary. Independent Chinese texts and name lists can contain the answer. Counts are occurrences, including repeated names. A hit requires both boundaries and the Chinese spelling.

| Fold | Missing | Previous top 3 (0.68) | Previous top 3 (0.35) | Whole top 1 | Whole top 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 101 | 18 | 36 | 35 | 45 |
| 1 | 98 | 10 | 28 | 33 | 41 |
| 2 | 108 | 9 | 27 | 40 | 44 |
| Total | 307 | 37 | 91 | 108 | 130 |

The previous ordered reader uses 0.68 for unlisted forms. The raw detector accepts 0.35. On fold 0 the new reader proposes 63 of the 101 boundaries. In the full fold, 19 proposals do not align with an annotation, compared with 101 and 288 at the two earlier thresholds. Unlabelled spans may include genuine names.

The prompt check forces a draft request and captures it before any provider call. It checks the name suggestions only. In a control of the first 1,000 distinct two-glyph compounds excluding explicit name, surname and transcription labels, 0 triggered suggestions with dictionary lookup and 52 did when their entries were removed. These controls are approximate. Final translation accuracy requires separate evaluation.

### Build and run

Use the inputs above plus NumPy. Add beiqishu, beishi, chenshu, liangshu, nanqishu, nanshi, songshu, suishu, weishu and zhoushu JSON files from the histories collection. Under nine/ supply jieba.txt (Jieba dictionary with nr tags), thu.txt (THUOCL personal names), and trad.json (simplified characters mapped to traditional forms). Install tshet-uinh for the rime table. Run from .resources/verbs.

```sh
(cd nine && node ../../../scripts/build-rimes.cjs)
for fold in 0 1 2
do
  d=nine/f$fold
  python ../../scripts/fit-phonetic.py --fold "$fold" --out "$d"
  python ../../scripts/fit-whole.py "$d"
  node ../../scripts/name-features.mjs "$d"
  python ../../scripts/fit-boundaries.py "$d"
done
node ../../scripts/eval-names.mjs nine/f0 nine/f1 nine/f2
cp nine/f0/ranked.json.gz ../phonetic.json.gz
cp nine/f0/whole.gz ../whole.gz
cp nine/f0/contexts.json.gz ../contexts.json.gz
node ../../scripts/check-name-prompts.mjs nine/f0/masked-names.json
```

Restart the service after installing the matched pair of indexes. The running release uses fold 0. Keep training inputs and evaluation labels outside the public directory.

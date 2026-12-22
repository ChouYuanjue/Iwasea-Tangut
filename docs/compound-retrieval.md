# Can a missing two-character word be proposed from other compounds?

`node scripts/probe-compounds.mjs` runs a five-fold retrieval check with the bundled TangutData index. No server, language model or API key is used. With two-character arguments, e.g. `node scripts/probe-compounds.mjs 白马 白馬`, it trains on all eligible pairs and prints dictionary matches separately from generated hypotheses. These hypotheses are not historical attestations. Scores are uncalibrated and truncated to 12 choices per character before combination.

## Method

Take only complete two-Han glosses paired with two Tangut characters. Fold traditional variants with `search-fold.json` **before** splitting. Put connected components of the gloss–form graph in the same fold; the script asserts that neither side of a test pair occurs in training pairs. Single-character glosses remain available and contribute two initial counts per mapping. One query is one normalized gloss; any recorded form counts, and no result counts as a miss.

- `literal` uses only the single-character seeds in source order. `positional` learns each position separately. `bag` gives half a count to each possible alignment.
- `aligned` starts from the same half counts. For five rounds, redistribute one vote per pair between the two alignments in proportion to the two character correspondences and a smoothed order prior. Reserve 1% for each direction. Estimate order from the two source characters' observed positions, smoothing each with five votes at the global rate. Combine both directions at prediction. `forward` keeps these learned character correspondences but forces source order at prediction.
- `adaptive` additionally favors each Tangut character's common position, smoothing with two votes per side. It changes the ranking, not the candidate set.

## Cross-source check

Download [wjhuah/tdo at 0f3c6d1](https://github.com/wjhuah/tdo/tree/0f3c6d100f28de2c3651a473a64ddcf451052644/docs/data) separately. Run:

```sh
python scripts/mine-compound-evidence.py path/to/tdo/docs/data .resources/weak.tsv
node scripts/probe-compounds.mjs --external .resources/weak.tsv
```

The miner drops dictionaries, mixed or poorly aligned sources, damaged text, exact duplicates and segments sharing any eight-character Tangut run with another record. It pools related editions. From 4,312 retained segments, 1,046 two-by-two substring associations occur in at least three segments across at least two work families and cover at least half of each substring's occurrences by segment. It writes keys, counts and example IDs, not translations of the passages. `--external` removes a pair if either its whole gloss or its form already occurs in the bundled bilingual table. Each remaining gloss is counted once. This is **weak evidence**: TDO examples are already selected for dictionary relevance, boundaries can be wrong, and associations can reflect context rather than translation. No independence from all other sources is assumed.

## Results with the 9ae4b98 index

| Method | Held-out glosses: first / top five (9,461) | TDO associations: first / top five (310) |
|---|---:|---:|
| literal | 582 / 1,058 | 11 / 34 |
| positional | 2,163 / 3,189 | 53 / 77 |
| bag | 1,777 / 4,361 | 28 / 83 |
| forward | 2,529 / 3,729 | 59 / 96 |
| aligned | 2,802 / 4,754 | 60 / 97 |
| adaptive | 2,936 / 4,852 | 51 / 89 |

Even though target positions improve the dictionary result, they hurt the cross-source check. The gain from allowing reversed order over `forward` is only one first choice on the latter. Keep the generator offline until candidate selection and translation of independently sampled full sentences improve. Neither table measures sentence accuracy or the intelligibility of new technical terms.

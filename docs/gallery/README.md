# Iwasea plates

The masthead, parallel and construction are typeset in [plates.html](plates.html) using the copy of Noto Serif Tangut bundled with the app. The historical plate takes its three lines from the public dataset. The construction plate reads a real translation response; generation stops if the sentence no longer produces the displayed characters. The reading desk is a screenshot of the running application, not a mockup. [Selectable UTF-8 texts](examples.txt) accompany the images.

To regenerate the four PNGs, run `node scripts/render-gallery.mjs` with Node.js 22+ and Chromium or Edge. Set `EDGE_PATH` if the browser is not at a default path. The renderer checks that the browser used a bundled Tangut font rather than a locally installed fallback. The badge SVGs are self-contained.

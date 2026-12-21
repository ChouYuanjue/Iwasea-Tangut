# Iwasea plates

The masthead, parallel and construction use [plates.html](plates.html) as their source. The historical plate takes its three lines from the public dataset. The construction plate reads a real translation response; generation stops if the sentence no longer produces the displayed characters. The reading desk is a screenshot of the running application, not a mockup. [Selectable UTF-8 texts](examples.txt) accompany the images.

To regenerate the four PNGs, run `node scripts/render-gallery.mjs` with Node.js 22+ and Chromium or Edge. Set `EDGE_PATH` if the browser is not at a default path. The badge SVGs are self-contained.

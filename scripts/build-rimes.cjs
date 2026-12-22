const T = require('tshet-uinh'),
  fs = require('fs'),
  trad = JSON.parse(fs.readFileSync('trad.json', 'utf8'));
let R = {};
for (let [c, t] of Object.entries(trad)) {
  R[c] = [...new Set([c, t])].flatMap((x) =>
    T.資料
      .query字頭(x)
      .slice(0, 3)
      .map(({ 音韻地位: p }) => [p.母, p.韻, p.聲, p.攝, p.等]),
  );
}
fs.writeFileSync('gy.json', JSON.stringify(R));

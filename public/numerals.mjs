// Common cardinal spellings in one four-place group; not dates or ritual numerals.
// Code points: Unicode UAX #60, kTGT_Numeric. Composition: L2/25-055, pp. 2–3.
export const numeralSource='https://www.unicode.org/L2/L2025/25055-ktangutnumeric.pdf';
const units=[0,0x17c17,0x1829d,0x1785e], digits=[0,0x18229,0x1736b,0x18555,0x17943,0x173c1,0x17901,0x174b9,0x1824b,0x178ad];
const cn='零一二三四五六七八九', unitCn=['','十','百','千'];const S=String.fromCodePoint;
function render(n){let log=[],zh='',txg='',gap=false;for(let pos=3;pos>=0;pos--){const d=Math.floor(n/(10**pos))%10;if(!d){if(zh)gap=true;continue;}
    if(gap)zh+='零';gap=false;const omitZh=pos===1&&d===1&&!zh;
    if(!omitZh)zh+=cn[d];zh+=unitCn[pos];
    if(pos===0||d!==1)txg+=S(digits[d]);if(pos)txg+=S(units[pos]);log.push(d*10**pos);}
  return {number:n,txg,zh,places:log};}
const byZh=new Map(),byTxg=new Map();for(let n=1;n<=9999;n++){const x=render(n);byZh.set(x.zh,n);byTxg.set(x.txg,n);}
export function numeral(text,d){const t=text.trim().replace(/[。？！!?]$/u,'');let n;
 if(d===0){n=byTxg.get(t);}else if(/^[1-9][0-9]{0,3}$/u.test(t)){n=Number(t);}else{n=byZh.get(t.replace(/[两兩]/g,'二'));}
 return n?render(n):null;
}

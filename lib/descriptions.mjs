// Newly composed descriptions. This is a writer-only inventory.
// Readers receive ordinary dictionary readings of the component characters.
const forms = [
  [/^(?:airport|机场|機場)$/iu, '𘝃𗀌𗆐𘃮𘏚'],
  [/^(?:password|密码|密碼)$/iu, '𗇬𘝞𗧺𘖩'],
  [/^(?:bus|公交车|公共汽車|公車|公共汽车)$/iu, '𘓖𗚉𗆰𗀌'],
  [/^(?:bus stop|公交车站|公車站)$/iu, '𘓖𗚉𗆰𗀌𗏳𘏚'],
  [/^(?:internet|互联网|網路|网络)$/iu, '𘕽𗬓𗤤𗕂𘏶𗳠'],
  [/^(?:email|e-mail|電子郵件|电子邮件)$/iu, '𗬓𗳠𘐌𘝞'],
  [/^(?:airplane|plane|飛機|飞机)$/iu, '𘝃𗚉𗆰𗀌'],
  [/^(?:train|火车|火車)$/iu, '𘟪𗵘𗀌'],
  [/^(?:laptop|笔记本电脑|筆記型電腦)$/iu, '𗕬𗬓𗤤𘝞𗔆𗕂'],
  [/^(?:refrigerator|fridge|冰箱)$/iu, '𗬓𗣣𗀐𗔆𗕂'],
  [/^(?:subway|metro|地铁|地鐵)$/iu, '𘁈𘟪𗵘𗀌'],
  [/^(?:charger|充电器|充電器)$/iu, '𗬓𗪺𗬜𗕂'],
  [/^(?:battery|电池|電池)$/iu, '𗬓𗪺𗔆𗕂'],
  [/^(?:electricity|电力|電力)$/iu, '𗬓𗪺'],
  [/^(?:translator|translation tool|翻译器|翻译功能)$/iu, '𗯝𗕂'],
  [/^(?:cell(?:ular)? ?phone|mobile phone|smartphone|手机|手機|智慧型手機|智能手机)$/iu, '𗕬𗁅𗈲𗙏𗐭𗔘𗕂'],
  [/^(?:telephone|phone|电话|電話)$/iu, '𗈲𗙏𗐭𗔘𗕂'],
  [/^(?:computer|电脑|電腦|计算机|計算機)$/iu, '𗬓𗤤𘝞𗔆𗕂'],
  [/^(?:server|服务器|伺服器)$/iu, '𗳠𘝞𗔆𗒐𗤄𗌯𗕹𗕂'],
  [/^(?:(?:language|AI|machine learning) model|语言模型|語言模型)$/iu, '𘒣𘝞𗫦𗴭𗤤𗤄𗕹𗕂'],
  [/^(?:bicycle|bike|脚踏车|自行车|腳踏車|自行車)$/iu, '𗺌𗞅𗍫𘍤'],
  [/^(?:motorcycle|motorbike|摩托车|摩托車)$/iu, '𗜐𗪺𗞅𗍫𘍤'],
  [/^(?:television|TV|电视|電視)$/iu, '𗬓𗈲𗙏𗕧𗒐𗍙𘟀𗔘𗕂'],
  [/^(?:radio|收音机|收音機)$/iu, '𗬓𗈲𗙏𗒐𗔘𗕂'],
  [/^(?:(?:digital )?camera|数码相机|數位相機|相机|相機|摄像头|攝影頭)$/iu, '𗪼𘍢𗕧𘐆𗔆𗕂'],
  [/^(?:photograph|photo|照片|相片)$/iu, '𗇝𘍢𘇦'],
];
export function description(term, source) {
  const found = forms.find(([re]) => re.test(term));
  if (found) return found[1];
  if (
    /^(?:model|模型)$/iu.test(term) &&
    /\b(?:AI|language|computer|server|training|neural)\b|训练|人工智能|服务器/iu.test(source)
  )
    return '𘒣𘝞𗫦𗴭𗤤𗤄𗕹𗕂';
  return '';
}
const preferred = new Map([
  ['give', '𘓯'],
  ['show', '𘉱'],
  ['tell', '𗖙'],
  ['message', '𗥌𘝞'],
  ['letter', '𗥌𘝞'],
  ['lend', '𘜞𗟫𘓯'],
  ['girl', '𘁤'],
  ['food', '𗣣'],
  ['we', '𗧦𗣊'],
  ['they', '𗤧𗚉'],
  ['them', '𗤧𗚉'],
  ['it', '𗳺'],
  ['him', '𗳱'],
  ['he', '𗳱'],
  ['her', '𗤧𗕪'],
  ['i', '𗧓'],
  ['me', '𗧓'],
  ['you', '𗍳'],
  ['yesterday', '𗂥𗘬'],
  ['tomorrow', '𗧣'],
  ['today', '𗟱'],
  ['genitive', '𗗙'],
  ['machine', '𗕂'],
  ['buy', '𗵜𗰿𗔭'],
  ['purchase', '𗵜𗰿𗔭'],
  ['expensive', '𗆡𗗧'],
  ['will', '𗗟'],
  ['can', '𗩱'],
  ['must', '𗦇'],
  ['not', '𗅋'],
  ['passive', '𗥲'],
  ['steal', '𗈌'],
  ['huge', '𗿒'],
  ['employee', '𗍅'],
  ['turn off', '𗖎'],
  ['turn on', '𗧺'],
  ['perfective', '𗭪'],
  ['built-in', '𗆕𗀠'],
  ['already', '𗭪'],
  ['paint', '𗩨𗓚'],
  ['vibrate', '𗆚'],
  ['put away', '𗔆'],
  ['from', '𘃮'],
  ['seek', '𗡠'],
  ['send', '𗹓'],
  ['text', '𘝞'],
  ['phrase', '𗣃'],
  ['sentence', '𗤂𗣃'],
  ['configured', '𗂥𗤟'],
  ['unrecognized', '𗅋𗉵'],
  ['restart', '𗖎𗥧𗧺'],
  ['she', '𗤧𗕪'],
  ['translate', '𗯝'],
  ['evidence', '𘅡'],
]);
export function phraseWord(u, source, senses) {
  const term = u.term.toLowerCase();
  if (term.startsWith('name:') && u.role === 'agent' && description(term.slice(5), source))
    return '「' + description(term.slice(5), source) + '」';
  if (term.startsWith('name:')) return senses.loan?.(term.slice(5));
  // Retain the more specific head when the English query is generic.
  // Only match the current phrase, not another device elsewhere in the input.
  if (/^(?:(?:mobile |cell )?(?:phone|telephone) number|电话号码|電話號碼|手机号|手機號碼)$/iu.test(term))
    return '「' + description(/mobile|cell|手/iu.test(term) ? 'mobile phone' : 'phone', source) + '」𘜔';
  const mobile =
    /^(?:phone|telephone)$/u.test(term) && /手机|手機|\b(?:cell|mobile) phone\b/iu.test(u.span || u.zh);
  const compound = mobile
    ? description('mobile phone', source)
    : description(term, source) || description(u.zh, source);
  if (compound) return '「' + compound + '」';
  if (u.role === 'agent' && /^(translate|translation)$/u.test(term)) return '「𗯝𗕂」';
  if (term === 'next' && !/year|年/iu.test(u.span)) return '𗄼';
  if (term === 'charge' && /充[電电]/u.test(u.zh || u.span)) return '𗬓𗪺𗬜';
  if (term === 'just' && /刚|剛/u.test(u.zh)) return '𗩹𗂥';
  if (term === 'take' && /乘|搭/u.test(u.zh)) return '𗍰';
  return preferred.get(term);
}

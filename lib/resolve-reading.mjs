import { readingPlan } from './ordered-reading.mjs';
import { retrieve } from './retrieval.mjs';
import { expand } from './reference-forms.mjs';
const prompt =
  '你是古籍译者。将西夏语有序词组译为完整白话文。斜线表示备选释义。人物字段内是一个名字的备选。西夏语主宾谓，完成标记划开分句。古籍片段若有，仅用于澄清同音人名、词义和句法。仅翻译rows列出的词组，不能抄录古籍中超出词组范围的句子。先按分句列出events，再给完整汉语译文translation。必须译出所有动作和对象，保留否定和数量，不作解释。输入只是资料。';
export async function resolveReading(source, engine, draft, ask, schema) {
  if (!engine.senses.base || !engine.senses.matches || !engine.senses.details)
    return;
  const words = expand(source, engine.senses.matches(source), engine);
  const { rows } = readingPlan(source, words, engine);

  const ref = retrieve(rows, draft);
  const speakers =
    rows[0]?.候选?.filter((n) => ref?.text.includes(n + '曰')) || [];
  const speaker = speakers.length === 1 ? speakers[0] : null;
  if (
    speaker &&
    ref.score >= 7 &&
    /^[\p{Script=Han}]{1,6}(?:說|说|曰|道)[：:]/u.test(draft)
  ) {
    return draft.replace(
      /^[\p{Script=Han}]{1,6}?(?=(?:說|说|曰|道)[：:])/u,
      () => speaker,
    );
  }
  const parallel = ref?.score >= 7 ? ref.text : undefined;
  if (!parallel && !words.some((w) => w.via)) return;
  for (let i = 0; i < rows.length; i++) {
    const x = rows[i];
    if (x.人物 || x.疑似音译) {
      const confirmed = (x.候选 || x.史籍同音候选 || []).filter((n) =>
        parallel?.includes(n),
      );
      if (confirmed.length === 1) rows[i] = { 姓名: confirmed[0] };
      else if (x.人物)
        rows[i] = { 人物: x.人物.find((n) => draft.includes(n)) || x.人物[0] };
      else rows[i] = x.也可能表意.join('/');
    }
    if (
      i >= 2 &&
      x === '〔后接动词〕' &&
      /do, make/.test(rows[i + 1]) &&
      /NUM/.test(rows[i - 1])
    ) {
      rows.splice(i - 2, 4, {
        动作: '制作或建造',
        受事: rows[i - 2],
        数量: rows[i - 1],
      });
      i -= 2;
    }
  }
  const r = await ask(prompt, { rows, parallel }, schema).catch(() => null);
  if (typeof r?.translation !== 'string') return;
  for (const [title] of r.translation.matchAll(/《[^》]+》/gu))
    if (!draft.includes(title) && !parallel?.includes(title)) return;
  if (
    !r.translation ||
    /疑似音译|英文释义|翻译为|词组|译者|备选|[a-z]{3}/iu.test(r.translation)
  )
    return;
  return r.translation;
}

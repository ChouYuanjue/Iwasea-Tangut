[![Iwasea 西夏文翻译台；题签以真实西夏文字排出《文海》二字。](docs/gallery/masthead.png)](https://iwasea.runnelzhang.com/)

# Iwasea · 西夏文翻译台

**从西夏文读到中文或英文，也可以从中文或英文写回西夏文。** 读古籍时，把原句、汉文对文和英文释读放在一起看；写新句时，先看译文，再展开词义和例句查它的来路。

[**打开翻译台 →**](https://iwasea.runnelzhang.com/) · [复制例文](docs/gallery/examples.txt) · [自托管](#自己部署) · [English](README.md)

[![四个翻译方向](docs/gallery/directions.svg)](#四个方向) [![503 条汉夏对文](docs/gallery/witnesses.svg)](#收录了什么) [![内置西夏文字体](docs/gallery/type.svg)](#为什么把西夏文排成图)

## 读一句古籍

![《华严经》卷七十七的一句西夏文、汉文对文“何以故？”与英文释读“Why is that?”](docs/gallery/historical.png)

把[例文中的第一行西夏文](docs/gallery/examples.txt)贴进翻译台。选「西夏文 → 中文」，得到《华严经》卷七十七的汉文对文「何以故？」；改选英文，同一句读作 *Why is that?* 汉文是历史对文，英文是本项目据汉文所作的释读。该句编号为 `avatamsaka_sutra_0034`，可在数据中重新定位。

不一定要整句起读。输入单字，可以看词典中不同的义项，也可以找它在什么句子里出现过。若检索到的只是相近的句子，它会作为参照列出，不会冒充原句的译文。

## 写一个古籍里没有的句子

![The mother does not ride the horse. 的四字构句，次序为“母亲、马、不、骑”。](docs/gallery/construction.png)

输入 **The mother does not ride the horse.**，可以看到为什么双向翻译不只是倒过来查词典：英文宾语 *the horse* 跟在动词后面，西夏文把「马」移到动词前，而「不」紧贴「骑」。图中依次是母亲、马、否定、骑。这是由词汇和语法生成的新句，不是古籍引文。

再试一句 **两只鸟没有听见风声**。这次译文要同时照顾数量、「风声」的声音成分和否定。[例文单](docs/gallery/examples.txt)里提供可复制的原句和西夏文结果。

## 四个方向

| 输入 | 输出 | 接口参数 |
| --- | --- | --- |
| 西夏文 | 汉文对文或中文释义 | `txg-zh` |
| 西夏文 | 英文释读 | `txg-en` |
| 中文 | 西夏文 | `zh-txg` |
| 英文 | 西夏文 | `en-txg` |

译文排在第一位，依据就在下面。可以区分它是原文命中、单词义项、数词、语法构句，还是模型草译。查找随附材料、数词及已支持的构句无需模型；自由句可交给服务端配置的模型，结合检索到的词义和原文处理。

<details>
<summary><strong>看实际翻译界面及这句《华严经》的出处</strong></summary>

![实际页面：左侧西夏原文，右侧英文译文，下方给出证据。](docs/gallery/reading-desk.png)

</details>

## 收录了什么

| 内容 | 当前版本 |
| --- | --- |
| 西夏文与汉文对文 | 来自 UD Tangut–MiCA 的 **503 条**：《法华经》第二十五品 84 条，《华严经》卷七十七 419 条。 |
| 英文释读 | 本项目依据汉文对文编写的 **58 条**英文释读。 |
| 词典 | 中文维基词典 **124 个词头**；经 Wiktextract 提取的英文维基词典 **508 个词头、658 个义项**。 |
| 简繁检索 | 使用 OpenCC 的字形映射查找异体，原文按底本保留。 |

可以从界面的 **Dictionaries and sources** 载入自己的兼容 JSON 词表；浏览器中打开的文件只留在当前标签页。管理员也可用 `TANGUT_DICTIONARY` 指定服务端词表。[资料目录](public/data/SOURCES.md)列出各版本、来源与许可；[翻译说明](docs/translation.md)介绍从对文、词义、语法到成句的过程。

## 自己部署

需要 **Node.js 22 或更新版本**，无需安装应用依赖。

```sh
git clone https://github.com/ChouYuanjue/Iwasea.git
cd Iwasea
npm start
```

打开 **http://127.0.0.1:3000** 即可使用随附资料。要启用模型，在服务器设置 `TANGUT_LLM_BASE_URL`、`TANGUT_LLM_MODEL` 和认证所需的 `TANGUT_LLM_API_KEY`；不需要把密钥发到浏览器。[部署指南](docs/deploy.md)给出 DeepSeek 配置。其它程序可调用 `POST /api/translate`，传入 `text`、`direction` 和 `generate`；详见[接口示例](README.md#use-the-http-interface)。测试命令为 `npm test`。

## 为什么把西夏文排成图

题签上的两个字意为「文」与「海」，即西夏辞书《文海》。GitHub 页面以 Noto Serif Tangut 字体排出书影式图版，不依赖读者安装西夏文字体。实际翻译台则自带同一字体，原文与译文仍可选择、复制。[图版制作](docs/gallery/README.md) · [资料来源与许可](public/data/SOURCES.md) · [代码许可](LICENSE)

[整句翻译如何检索字义、处理生词、独立回译](docs/sentence-translation.md)。

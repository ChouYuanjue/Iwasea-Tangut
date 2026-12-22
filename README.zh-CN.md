[![Iwasea 西夏文翻译台](docs/gallery/masthead.png)](https://iwasea.runnelzhang.com/)

# Iwasea · 西夏文翻译台

**西夏文与中文、英文的双向翻译台。** 把西夏原文、汉文对文和英文释读放在一起读，也可以从中文或英文写成西夏文。

[**打开翻译台 →**](https://iwasea.runnelzhang.com/) · [复制例文](docs/gallery/examples.txt) · [设计与实现](#iwasea-怎样翻译) · [自托管](#自己部署) · [English](README.md)

[![四个翻译方向](docs/gallery/directions.svg)](#四个方向) [![503 条汉夏对文](docs/gallery/witnesses.svg)](#收录了什么) [![来源可查的释读](docs/gallery/evidence.svg)](#iwasea-怎样翻译)

## 读一句古籍

![《华严经》卷七十七的一句西夏文、汉文对文“何以故？”与英文释读“Why is that?”](docs/gallery/historical.png)

把[例文中的第一行西夏文](docs/gallery/examples.txt)贴进翻译台。选「西夏文 → 中文」，得到《华严经》卷七十七的汉文对文「何以故？」；改选英文，读作 *Why is that?*，条目编号为 `avatamsaka_sutra_0034`。输入单字还可以查它的义项和出现过的经文。

## 用西夏文写一句

![The mother does not ride the horse. 的四字构句，次序为“母亲、马、不、骑”。](docs/gallery/construction.png)

输入 **The mother does not ride the horse.**。西夏文把宾语「马」放在动词前，让「不」贴着「骑」。四个字依次是母亲、马、不、骑。

再试 **两只鸟没有听见风声**。数量跟着「鸟」，否定落在「听见」上。[例文单](docs/gallery/examples.txt)中可以复制原句和西夏文。

## 四个方向

| 输入 | 输出 | 接口参数 |
| --- | --- | --- |
| 西夏文 | 汉文对文或中文释义 | `txg-zh` |
| 西夏文 | 英文释读 | `txg-en` |
| 中文 | 西夏文 | `zh-txg` |
| 英文 | 西夏文 | `en-txg` |

每条译文下方标出它的来路：古籍对文、词典义项、数词、语法构句或模型草译。对文检索、数词和已支持的构句可在本地运行；接入兼容 OpenAI 的接口可启用四个方向的模型翻译。

<details>
<summary><strong>展开翻译台预览</strong></summary>

![翻译台显示西夏文原句、英文释读和对应的古籍出处。](docs/gallery/reading-desk.png)

</details>

## Iwasea 怎样翻译

「何以故？」能在《华严经》里找到原句；「日出前到河边见面」要从想说的意思重新组织。一套资料支持两种工作：用对文索引读古籍，用词义索引和句子规划写新句。

### 从对文索引读起

索引把西夏文与汉文对文一起收录，保留经名、卷次和条目编号。简繁和标点归一用于查找；结果按底本显示，并列上对应的现代中文和英文释读。命中的原句可以直接返回，相近的经文放在下方供参照。数词、常见句式和引语也能在本地构成：上面的马归「骑」支配，「不」否定的是骑这个动作。

### 一个词也可能是人名

读到一段引语，难点有时在开口说话的人。引语前的两个西夏字，拆开各有讲得通的字义，连起来却可能借音写了一个名字。译成中文时，Iwasea 会结合位置、前后文和已有的音译记录，判断连续二至四个字用作音译的可能性，再按读音查找对应的汉字写法。遇到相近的古籍段落，还可以对照引语核实说话人。

检索优先采用完整匹配的读音。查不到时，系统取概率最高的至多八组读音，先按首音节和字数缩小范围，再比较各音节的声母和首个元音。首次需要近似检索时才建立索引，后续查询可以复用。候选名字仍需放回原句判断。[查看可选索引的构建与评测方法](docs/phonetic-readings.md)。

遇到词典没有整条收录的人名，Iwasea 还会把连续几个字放在一起查。它结合单字读音、历史音韵和史传中出现过的姓名，判断名字从哪里开始、到哪里结束，再把最多三个候选与原有字义一并交给翻译模型。在一次[隐藏整名词条的检索评测](docs/phonetic-readings.md#masked-evaluation)中，101 处缺少部分逐字拟音释义的位置里，正确名字进入前三候选的次数从 **18 次提高到 45 次**。这项评测只统计翻译前的候选命中情况。

### 先搭分句，再选西夏字

写一个新句时，先把每个分句中的人和事、数量、时间和肯否关系理清。中文和英文共用这套规划。每个意思都带着两种语言的检索词，索引给出可能对应的西夏文字形与义项。

复杂概念可以拆成更容易查到的意思。「日出」写成「太阳升起」，「之前」负责把见面排在日出之前。陌生物件也可以用已有词汇来描述它的用途。模型从编号候选中选词，在各自分句里排顺序，程序用索引中的字形拼出句子，数量交给数词模块。

### 从西夏文重新读一遍

回译从西夏文本身开始。系统沿着原文找多字词，展开组成它们的单字义项，并提供相关古籍片段。固定词可以合起来读，描述性短语可以按构词成分理解，最后写成自然的中文或英文。

一次线上测试里，**「明天日出之前，我们在河边见面。」** 独立读回来是 **「明天太阳升起之前，我们在河边相见。」** 换了说法，时间、见面这件事和地点都在。把[生成的西夏文](docs/gallery/examples.txt)单独送回[回译工具](docs/sentence-translation.md#what-the-model-does)，就可以对照哪些意思留了下来。详见[整句翻译实现](docs/sentence-translation.md)与[语料验证](docs/translation-coverage.md)。

## 收录了什么

| 内容 | 当前版本 |
| --- | --- |
| 西夏文与汉文对文 | UD Tangut–MiCA **503 条**：《法华经》第二十五品 84 条，《华严经》卷七十七 419 条。 |
| 英文释读 | 根据汉文对文编写的 **58 条**英文释读。 |
| 词典 | 中文维基词典 **124 个词头**；经 Wiktextract 提取的英文维基词典 **508 个词头、658 个义项**。 |
| 字符参考 | 可在服务端加装，含 **6,000 条原始记录**；[安装和来源](docs/sentence-translation.md#install-the-reference)。 |
| 简繁检索 | 使用 OpenCC 映射简繁字形。 |

在 **Dictionaries and sources** 中可以为当前标签页载入兼容的 JSON 词表；服务器可用 `TANGUT_DICTIONARY` 指定词表。[资料目录](public/data/SOURCES.md)列出版本、来源与许可。

## 自己部署

需要 **Node.js 22 或更新版本**。运行：

```sh
git clone https://github.com/ChouYuanjue/Iwasea-Tangut.git
cd Iwasea-Tangut

npm start
```

打开 **http://127.0.0.1:3000**。要启用模型，请在服务端设置 `TANGUT_LLM_BASE_URL`、`TANGUT_LLM_MODEL` 和接口所需的 `TANGUT_LLM_API_KEY`。配置见[部署指南](docs/deploy.md)。其它程序可调用 `POST /api/translate`，详见[接口示例](README.md#use-the-http-interface)。安装后可运行 `npm test`。

## Iwasea 的名字

题签上的「文」与「海」，合起来是西夏辞书《文海》的书名。

[资料来源与许可](public/data/SOURCES.md) · [代码许可](LICENSE)

# Emotion-Based Poem Generator

Write how you feel. The page reads the emotion, changes colour with it, and writes you a poem in English, Hindi, Spanish and more.

![Typing a feeling turns the page the colour of that emotion](docs/feeling.jpg)

It works with no key, no server and no build step. You can also connect a language model for poems about your exact words.

## What it does

- **Reads the feeling as you type.** A small model trained for this project finds eight emotions and shows which words gave them away.
- **Takes the poem somewhere.** Stay in sadness, or start there and move towards hope.
- **Counts its own metre.** Every line is checked for syllables (or matras in Hindi) and rhyme. Click a line to rewrite it, and the count updates as you type.
- **Lets you keep it.** Read it aloud, save it as an image, copy it, share it as a link or keep it on your device.
- **Knows when not to write a poem.** If someone writes about ending their life, it shows people to call instead.

| The metre, counted | Hindi | On a phone |
|---|---|---|
| ![A poem with syllable counts beside each line](docs/poem.jpg) | ![A Hindi poem moving from sadness to joy](docs/hindi.jpg) | ![A Spanish poem on a phone](docs/phone.jpg) |

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly won't work, because browsers block modules and data files on `file://`.

```bash
npm test
```

The tests need Node 20 or newer and nothing else.

## Two poets

| | Built-in poet | Language model |
|---|---|---|
| Needs | Nothing | A key for Groq, Gemini or OpenAI, or Ollama on your computer |
| Languages | English, Hindi, Spanish | Those three plus Assamese, Bengali, French, German, Marathi, Punjabi, Tamil and Urdu |
| Forms | Couplets, haiku | Those two plus sonnets and free verse |
| Writes from | 126 couplets and 48 haiku, all original | Your own words |

The language model doesn't get the last word. Its draft is measured, the exact faults are sent back ("Line 3 has 10 syllables and needs 8"), and it gets up to three tries. The best draft is kept, and any faults left are shown.

Your key goes from your browser straight to the service you picked. It is forgotten when you close the page unless you ask to remember it.

## The emotion model

Multi-label logistic regression over hashed words, word pairs and character groups, stored as 8-bit integers in 512 KB. It treats "I'm not happy" differently from "I'm happy". The same features are computed in Python for training and in JavaScript for use, and a test checks that they agree.

F1 scores on test sets it never saw:

| Language | Examples | Average | Joy | Love | Gratitude | Hope | Sadness | Anger | Fear | Wonder |
|---|---|---|---|---|---|---|---|---|---|---|
| English | 5,427 | **0.57** | 0.69 | 0.62 | 0.91 | 0.53 | 0.50 | 0.54 | 0.42 | 0.41 |
| Hindi | 2,020 | **0.71** | 0.65 |  |  |  | 0.61 | 0.79 | 0.78 | 0.75 |
| Spanish | 3,390 | **0.67** | 0.66 |  |  |  | 0.68 | 0.72 | 0.68 | 0.59 |

BRIGHTER has no labels for love, gratitude or hope, so those are not scored in Hindi and Spanish. For training, those three came from machine-translated examples.

## How the metre is counted

| Language | Couplets | Method |
|---|---|---|
| English | 8 syllables | CMU Pronouncing Dictionary, so rhymes are heard rather than spelled |
| Hindi | 16 matras, the chaupai metre | Light and heavy aksharas, with the repeated refrain (radif) removed before rhymes are compared |
| Spanish | 8 syllables | Synalepha, final stress and consonant rhyme |

Couplets and sonnets may miss by one. Haiku may not.

## Limits

- The emotion model reads words, not situations. "My sister got married today" confuses it. You can always change the starting emotion.
- Hindi typed in English letters is not read well.
- The built-in poet has a small stock, so poems start to repeat after a while. It quotes your words but does not write about them.
- Small local models often fail the metre check. Larger ones do better.
- The crisis check matches phrases, so it can miss things. It is not a safety service.

## Where things are

| Path | What |
|---|---|
| `js/emotion.js` | Reads emotions |
| `js/verse.js` | Counts metre and checks rhyme |
| `js/writer.js` | Both poets |
| `js/bank.js` | The built-in couplets and haiku |
| `training/` | Rebuilds the model and the rhyme list |

To retrain, install `torch datasets transformers sentencepiece wordfreq`, then run `translate.py` and `train.py` inside `training/`.

## Credits

[GoEmotions](https://huggingface.co/datasets/google-research-datasets/go_emotions) (Apache 2.0), [BRIGHTER](https://huggingface.co/datasets/brighter-dataset/BRIGHTER-emotion-categories) (CC BY 4.0), [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) and [Opus-MT](https://huggingface.co/Helsinki-NLP) translation models. Fonts: Tiro Devanagari Hindi and Mukta.

Made by [Tirtharaj Dutta Roy](https://github.com/Tirtharaj-D-Roy).

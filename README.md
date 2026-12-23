# Emotion-Based Poem Generator

Write how you feel. The page reads the emotion, changes colour with it, and writes you a poem in English, Hindi, Spanish and more.

**[Try it live](https://poem-generator-tirtharaj.vercel.app)**

![Typing a feeling turns the page the colour of that emotion](docs/feeling.jpg)

An AI poet writes about your exact words, and has to pass a metre check before the poem counts. If it is busy or not set up, a built-in poet writes instead.

## What it does

- **Reads the feeling as you type.** A small model trained for this project finds eight emotions, shows which words gave them away, and pours them onto the page as moving ink.
- **Takes the poem somewhere.** On the feeling map, drag from sadness to hope and the poem makes that journey.
- **Shows its working.** Lines that break the metre or rhyme are struck out in front of you and written again.
- **Lets you have the last word.** Edit any line, or ask for other lines that still fit. Syllables (matras in Hindi) are counted as you type.
- **Recites it.** A full-screen reading, line by line, with the ink moving from the first feeling to the last and an optional soft chord behind it.
- **Lets you keep it.** Save it as an image, copy it, share it as a link or keep it on your device. You can also speak instead of type.
- **Knows when not to write a poem.** If someone writes about ending their life, it shows people to call instead.

| Drafting | Recital |
|---|---|
| ![Lines that miss the metre are struck out](docs/drafting.jpg) | ![One line at a time on a full screen of ink](docs/recital.jpg) |

## Run it

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The built-in poet writes there, because the AI poet needs the server function below. Opening `index.html` directly won't work, because browsers block modules and data files on `file://`.

```bash
npm test
```

The tests need Node 20 or newer and nothing else.

## Put it online

1. Import this repository on [Vercel](https://vercel.com/new). There is nothing to build.
2. Add an environment variable called `GROQ_API_KEY` with a [free Groq key](https://console.groq.com/keys).
3. Deploy.

The key stays on the server in `api/poem.js` and is never sent to the browser. That function only accepts poem requests from its own site, limits each visitor to 6 a minute, and moves to a second Groq model when the first one reaches its free limit.

## Two poets

| | AI poet | Built-in poet |
|---|---|---|
| Languages | English, Hindi, Spanish, Assamese, Bengali, French, German, Marathi, Punjabi, Tamil, Urdu | English, Hindi, Spanish |
| Forms | Couplets, haiku, sonnets, free verse | Couplets, haiku |
| Writes from | Your own words | 126 couplets and 48 haiku, all original |
| Privacy | Your words go to the site and to Groq | Nothing leaves your device |

The AI poet writes several versions of every couplet, haiku or quatrain. The metre checker throws out the ones that don't fit, and parts with nothing left are asked for again, up to three rounds. Then the model picks the versions that read best together. Any faults still left are shown.

Hindi is the hardest for it. Expect a line or two to miss the metre, and edit them or ask for other lines.

Under **Poet** you can also use your own Groq, Gemini or OpenAI key, or Ollama. Your own key goes from your browser straight to that service, and is forgotten when you close the page unless you ask to remember it.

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
- The AI poet runs on Groq's free limits, which are shared by everyone using the site.
- The metre checker knows English, Hindi and Spanish. Poems in other languages are not checked.
- Speaking instead of typing uses your browser's own service, which may send audio to its maker.
- The crisis check matches phrases, so it can miss things. It is not a safety service.

## Where things are

| Path | What |
|---|---|
| `js/emotion.js` | Reads emotions |
| `js/verse.js` | Counts metre and checks rhyme |
| `js/writer.js` | Both poets |
| `js/bank.js` | The built-in couplets and haiku |
| `js/ink.js`, `js/map.js`, `js/sound.js` | The moving ink, the feeling map and the chords |
| `api/poem.js` | The server function that holds the Groq key |
| `training/` | Rebuilds the model and the rhyme list |

To retrain, install `torch datasets transformers sentencepiece wordfreq`, then run `translate.py` and `train.py` inside `training/`.

## Credits

[GoEmotions](https://huggingface.co/datasets/google-research-datasets/go_emotions) (Apache 2.0), [BRIGHTER](https://huggingface.co/datasets/brighter-dataset/BRIGHTER-emotion-categories) (CC BY 4.0), [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) and [Opus-MT](https://huggingface.co/Helsinki-NLP) translation models. Fonts: Tiro Devanagari Hindi and Mukta.

Made by [Tirtharaj Dutta Roy](https://github.com/Tirtharaj-D-Roy).

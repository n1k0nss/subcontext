# SubContext

Browser extension that explains subtitles while you watch. Hover a word and see what it means in this very scene.

[![Tests](https://github.com/n1k0nss/subcontext/actions/workflows/tests.yml/badge.svg)](https://github.com/n1k0nss/subcontext/actions/workflows/tests.yml)

[Українською](README.uk.md) · [Privacy policy](https://n1k0nss.github.io/subcontext/privacy/) · [Report a bug](https://github.com/n1k0nss/subcontext/issues)

![Word translation over the subtitles](docs/images/word.png)

> **Beta.** Translations are made by AI, so they can contain mistakes, inaccuracies and odd wording. The extension is still in development and may have bugs.

## Features

- Word, phrase and full-line translation that takes the scene and earlier lines into account
- Explanations of idioms, slang, jokes and cultural references
- Vocabulary: save a word with its line, send it to Anki, copy the list for Quizlet or export CSV
- Previous, repeat and next line keys, auto-pause while you hover the subtitles
- Highlighting of words above your level
- Watch history and statistics
- 30 subtitle languages, interface in English and Ukrainian

Works on YouTube, Netflix, Prime Video, Disney+, Max, Hulu, Apple TV+, Paramount+, Peacock, Crunchyroll, Vimeo, Dailymotion, TED, Coursera and Udemy. Any other site can be turned on from the extension menu. SubContext is not affiliated with these services.

## You need your own AI key

Context-aware translation runs on an AI service: Google Gemini, Anthropic Claude or any OpenAI-compatible API, including local Ollama. A Gemini key can be created for free in [Google AI Studio](https://aistudio.google.com/apikey), and the setup page walks you through it. Without a key you still get basic translation, pronunciation, vocabulary and line controls.

| Setup | Menu | Statistics |
|---|---|---|
| ![Setup](docs/images/setup.png) | ![Menu](docs/images/popup.png) | ![Statistics](docs/images/stats.png) |

## Install from source

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and choose the project folder.
4. Follow the setup page, then reload any open video tab.

## Controls

| Action | Result |
|---|---|
| Hover a word | Quick translation, then an in-context AI explanation |
| Drag across words | Translate the phrase |
| Hold **Alt** | Translate the whole line |
| **A** / **R** / **D** | Previous line / repeat / next line |
| **Alt+S** | Panel with lines, idioms and questions about the scene |

## Tech

Manifest V3, plain JavaScript, no dependencies and no build step. Project structure is described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (Ukrainian).

```
node --test
python tools/build.py
```

The first command runs the tests, the second builds the Chrome and Firefox archives in `dist/`.

## License

[MIT](LICENSE)

function ctxBlock(d) {
  const parts = [];
  if (d.title) parts.push(`Page / video title: ${d.title}`);
  if (d.before && d.before.length)
    parts.push('Previous lines (oldest first):\n' + d.before.map((l) => `- ${l}`).join('\n'));
  if (d.line) parts.push(`CURRENT LINE: ${d.line}`);
  if (d.after && d.after.length) parts.push('Next lines:\n' + d.after.map((l) => `- ${l}`).join('\n'));
  return parts.join('\n\n');
}

function buildPrompt(task, d, s) {
  const lang = subctxLangName(subctxTarget(s), 'en');
  const src = d.src ? subctxLangName(d.src, 'en') : '';
  const sys =
    `You help people watch films and series with original-language subtitles and understand them. ` +
    (src ? `The subtitles are in ${src}. ` : '') +
    `Translate into ${lang}: natural, living spoken language that carries meaning, tone, humour and emotion rather than word-for-word. ` +
    `Subtitles often split one sentence across several lines, so use the neighbouring lines to get the full thought. ` +
    `Notice idioms, slang, phrasal expressions, wordplay, sarcasm and cultural references (shows, ads, celebrities, events): these matter most to explain. ` +
    `Write every translation and explanation in ${lang}.`;

  switch (task) {
    case 'line':
      return {
        sys,
        json: true,
        maxTokens: 1000,
        user:
          `${ctxBlock(d)}\n\nTranslate only the CURRENT LINE, consistently with the context. ` +
          `If it contains an idiom, slang, wordplay or a cultural reference, add a one-sentence explanation in "notes"; otherwise leave notes empty.\n` +
          `Reply with JSON ONLY: {"translation": "...", "notes": [{"phrase": "phrase from the original", "meaning": "what it means, in ${lang}"}]}`,
      };
    case 'word':
      return {
        sys,
        json: true,
        maxTokens: 1000,
        user:
          `${ctxBlock(d)}\n\n${d.phrase ? 'PHRASE' : 'WORD'}: "${d.word}"\n` +
          `Give a dictionary entry for this ${d.phrase ? 'phrase (as a single expression)' : 'word'} and explain what it means in this very line. ` +
          `If the word is part of an idiom, phrasal verb or slang expression, give the whole expression and its meaning.\n` +
          `Reply with JSON ONLY: {` +
          `"lemma": "dictionary form in the original language (gonna → going to, ran → run)", ` +
          `"ipa": "IPA transcription of the dictionary form in slashes; for Japanese give kana, for Chinese give pinyin", ` +
          `"pos": "part of speech in ${lang}, abbreviated", ` +
          `"general": ["3-5 most common translations/meanings in ${lang}, short"], ` +
          `"context": "its meaning in this line in ${lang}, 1-6 words", ` +
          `"expression": "the full expression from the original if the word is part of one, otherwise empty string", ` +
          `"expressionMeaning": "what that expression means in ${lang}, short; or empty string", ` +
          `"note": "slang/nuance/why it is so here, in ${lang}, up to 15 words, or empty string"}`,
      };
    case 'explain':
      return {
        sys,
        json: false,
        maxTokens: 1500,
        user:
          `${ctxBlock(d)}\n\nExplain the CURRENT LINE thoroughly but concisely, in ${lang}: 1) a natural translation; 2) what is meant in the context of the scene; ` +
          `3) idioms, slang, grammar points, jokes, cultural references, each as a separate item. No introduction. Plain text, items start with "• ".`,
      };
    case 'batch':
      return {
        sys,
        json: true,
        maxTokens: 6000,
        user:
          `${d.title ? `Title: ${d.title}\n\n` : ''}` +
          (d.before && d.before.length
            ? `Previous lines (context only, do NOT translate):\n${d.before.map((l) => `- ${l}`).join('\n')}\n\n`
            : '') +
          `Lines to translate (consecutive, this is a dialogue):\n` +
          d.lines.map((l, i) => `${i + 1}. ${l.replace(/\n/g, ' / ')}`).join('\n') +
          `\n\nTranslate each line naturally and consistently with its neighbours. If a sentence is split between lines, translate each part so that together they read as one sentence. ` +
          `In "n" explain idioms, slang, phrasal verbs with a non-obvious meaning, wordplay and cultural references (one short sentence each, in ${lang}); empty array if there are none.\n` +
          (d.level
            ? `In "h" list the words of the line that a learner at CEFR level ${d.level} most likely does not know: "w" exactly as written in the line, "m" its meaning here in ${lang}, 1-4 words. No proper names. Empty array if there are none.\n`
            : '') +
          `Do NOT merge or split lines: every number is a separate item even if it is half a sentence.\n` +
          `Reply with JSON ONLY, ${d.lines.length} items, "i" is the line number from the list: {"items": [{"i": 1, "t": "translation", "n": [{"p": "phrase from the original", "m": "explanation"}]` +
          (d.level ? `, "h": [{"w": "word", "m": "meaning"}]` : '') +
          `}]}`,
      };
    case 'ask':
      return {
        sys,
        json: false,
        maxTokens: 1200,
        user: `${ctxBlock({ title: d.title, before: d.before })}\n\nThe viewer asks: ${d.question}\n\nAnswer briefly and to the point, in the language of the question.`,
      };
    default:
      throw new Error('Unknown task: ' + task);
  }
}

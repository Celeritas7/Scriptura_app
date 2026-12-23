# KG Chart vocabulary and writing practice

## Source reviewed

The implementation adapts the working features in [KG Chart main at cd7ebdf20be3205295377e4a36810493f5ceedb6](https://github.com/Celeritas7/KG_chart_new/blob/cd7ebdf20be3205295377e4a36810493f5ceedb6/index.html), inspected on 4 December 2026:

- `TypeWordRound`: typed spelling with copy, Devanagari hint, and memory prompts.
- `WordBuilderRound`: shuffled word units, hints, reveal, and scoring.
- `TypingView`: 30, 60, and 120 second copy/recall typing with speed and accuracy.
- `useVocabulary`: live words and translations from the Technical project.

Build the Word settings and Build the Sentence follow KG Chart main at 6ec38fb (inspected 23 December 2026): the `word_builder` options panel, `WordBuilderRound`, `splitSentence` and `SentenceQuizView`. Only the behaviour was adapted; the code is Scriptura's own.

KG Chart's current main does not implement handwriting recognition or a canvas-based word test. Its `docs/Kaizen.txt` contains a request for that feature. Scriptura keeps its existing character tracing and shape comparison separate from these word tests.

The Burmese pronunciation helper is vendored from [language-utils at d476d2ae76d25823044375ca5e1a6478824bfbcf](https://github.com/Celeritas7/language-utils/blob/d476d2ae76d25823044375ca5e1a6478824bfbcf/burmese.js). Its wrapper records the source hash. Explicit KG Devanagari hints take precedence; generated fallback is Burmese-only. Missing hints in other languages are not fabricated.

## Behavior

| Mode | Prompt choices | Result behavior |
| --- | --- | --- |
| Type | Copy, Devanagari hint when available, memory | A matching unaided answer is correct. Hints and Skip cannot earn an unaided correct score. Retyping a missed answer does not change the original result. |
| Tiles (Build the word) | Copy, Devanagari hint when available, memory | Settings: **Tiles** (correct pieces only, or correct + 2–6 extra tiles drawn from the language's other words), **Split into** (characters or syllables), **Feedback** (check at the end, or mark each tile). Repeated tiles have unique identities; spaces can be reconstructed; a deck that already reads correctly is reshuffled. With *Mark each tile* only the next correct piece can be placed: a wrong tap is shown with ✗, not placed, and counted as a mistake. Mistakes and hints make the attempt *assisted*, never unaided-correct. A finished word checks itself. |
| Sentence (Build the sentence) | Meaning (KG sentences have no picture column) | Words are split on spaces, or with `Intl.Segmenter(lang, {granularity: 'word'})` for Thai, Burmese, Japanese, Chinese, Lao and Khmer. Punctuation joins the word before it (opening brackets and quotes join the word after). A single-word sentence falls back to syllables. Tiles are reshuffled if they start in order. Tap to place, tap again to remove. The answer is checked by joined text, so equal tiles in either order count. A wrong check marks each placed tile and shows the right sentence. |
| Timed typing | Copy or memory; 30/60/120 seconds | Timer starts on first input. IME composition does not submit unfinished input. Records completed, skipped, and unfinished attempted words, plus speed and accuracy. |

### Syllable split

`ScripturaWriting.syllables(text, lang)` keeps each written unit with its base:

| Script | Rule |
| --- | --- |
| Devanagari (Hindi, Marathi), Telugu, Kannada | Combining marks and vowel signs stay on their consonant; a virama joins the next consonant into a conjunct (क्ष, ష్ణ, ನ್ನ). |
| Tamil | Marks and the pulli stay on their consonant; Tamil writes the pulli visibly, so no conjunct is formed. |
| Sinhala | Marks and al-lakuna stay on their consonant; a virama + ZWJ joins the next consonant (ශ්‍රී). |
| Myanmar | Medials, vowel signs, tone marks and asat stay with the syllable; a consonant with asat closes the previous syllable (မြန်, ကျောင်း); a stacked consonant after U+1039 joins it. |
| Thai | A leading vowel (เ แ โ ใ ไ) joins the following consonant; above/below vowels, tone marks and following vowels (ะ า ำ) join the consonant before them. Final consonants stay separate tiles because a full Thai syllable split needs a dictionary. |
| Japanese (Hiragana, Katakana) | Small kana (ゃ ゅ ょ っ ぁ…) and ー join the kana before them. Kanji are one tile each. |
| Korean, Chinese, others | No rule needed or available: grapheme clusters (Hangul blocks and Han characters are already syllables). |

Unit tests cover every script in `data/data.js` and check that the pieces always rebuild the exact word.

### Settings

Mode, prompt, word count, time, the type-mode feedback and listening options, and the four tile settings are saved together under `scriptura.writingSettings.v1` in this browser. They are preferences, not results, and are not tied to an account. Topic and sentence group are not saved because they depend on the live catalogue.

Typed comparison normalizes Unicode, invisible joiners, terminal punctuation, and Burmese combining-mark order. Japanese targets stay in their original script; supplied kana readings are accepted as alternatives. Speed counts the accepted typed characters rather than substituting the source word's kanji length.

Learners can view today's answers, older results, and missed or assisted words. Each attempt has an immutable local storage key. Failed writes remain in memory with retry and JSON download; reloading before recovering an unsaved result can lose it. Local history is intentionally retained at sign-out because there is no cloud copy. It is shown only after the matching KG and Scriptura owner scope is authorized again.

Sentence answers are stored like word answers (`kind: 'sentence'`, `sentenceId`, `group`). They are excluded from "Practise today's missed words".

This feature does not include KG's multiple-choice sentence quizzes, unlock progression, weighted sampling, writable quiz persistence, or synchronized typing bests.

## Data model and availability

The live source is **Technical**, project `ulgrfumbwjovbjzjiems`. Scriptura's existing character progress remains in **General_apps**, project `wylxvmkcrexwfpjpbhyy`.

| Source table | Purpose |
| --- | --- |
| `kg_chart_languages` | Language code, names, active status, ordering |
| `kg_chart_topics` | Topic identity, icon, ordering, hidden status |
| `kg_chart_topic_translations` | Translated topic names and questions; the current browser uses readable topic IDs |
| `kg_chart_vocabulary` | Base word identity, English meaning, topic, image filename, colour metadata |
| `kg_chart_vocabulary_translations` | Native spelling, Devanagari hint, pronunciation fields, pinyin, audio reference |
| `kg_chart_sentences` | Sentence ID, language, group, native sentence, English meaning, order (read only when Sentence mode is chosen) |

Read-only inspection on 4 December 2026 found **254 base words**, **2,883 translation rows**, **24 topics**, and **12 language records**. **174 base words** belonged to visible topics. These are a dated inventory, not a hard-coded catalogue. The app always reads the current authorized source and filters hidden topics, inactive languages, and missing native spellings.

Scriptura mapping: Burmese → `my`; Hiragana/Katakana → `ja`; Chinese → `zh`; Sinhala → `si`; Korean → `ko`; Tamil → `ta`; Thai → `th`; Telugu → `te`; Kannada → `kn`. KG currently has no Hindi catalogue. Telugu is present but inactive. Japanese vocabulary can include kanji regardless of the selected kana script. Malay, Marathi, and Filipino records exist in KG but are not mapped to an unrelated Scriptura script.

Both foreign-key relationships used by the reader were verified in the live schema: vocabulary → topics and translations → vocabulary. Reads use explicit columns, inner joins, language and visibility filters, stable ordering, and verified exact-count pagination. The reader refuses oversized, incomplete, or changing-page counts rather than silently returning a partial catalogue.

## Account and access behavior

`lib/vocabulary.js` creates a separate Technical Supabase client with its existing default storage key. It verifies the KG user with `auth.getUser()` and uses the existing authenticated row policies. A signed-in Scriptura user must have the same email as the KG user. The General_apps token is never sent to Technical.

The deployed apps share `https://celeritas7.github.io`, allowing the existing KG session to be reused. An isolated preview or localhost has separate browser storage and cannot reuse a session from that origin. This is expected; there is no token-copying flow, alternate anonymous read, database snapshot fallback, or new authentication redirect.

Identity changes, sign-out, and relevant invalidation clear displayed words and active word tests. Routine same-owner token refreshes do not reset a test. A selected list passed from the browser is resolved by IDs against a fresh authorized catalogue. Audio/image references are limited to the existing permitted public vocabulary asset location.

`loadSentences()` uses the same client, session check, account match, inactive-language check and exact-count paging as words. It requests explicit columns (`id,language_code,group_name,native_text,english_text,sort_order`) filtered by language. KG's existing row policies on `kg_chart_sentences` (approved learner, language access, private lesson groups, and verified group mappings for restricted learners) decide which rows come back. KG's in-app `KGSentenceAccess` filter is documented there as a UI filter, "never an authorization token", so Scriptura relies on the same server rules. A sentence list whose owner differs from the loaded word list is refused. Denied, empty, unsupported and failed reads show a message and cannot start a test.

No schema, policy, grants, authentication settings, or existing hosted records were changed. The reader does not invoke the newer scoped KG interfaces that are disabled in the inspected main.

## UI improvements included

- Five main destinations on all sizes: Home, Lessons, Practice, Review, Progress.
- Shared script picker, saved script/theme preferences, visible keyboard focus, and more readable small text.
- First-use and resume wording, clearer guest access, and actionable Progress characters.
- Square tracing surfaces, undo, empty-check gating, scoped lesson checkpoints, and clear character-preview wording.
- Separate worksheet attempt labels and long-term mastery; saved handwriting remains visible; explicit Start fresh.
- Phone focus mode shows one character with reachable controls; wider layouts show three or five.
- Account status reports connection/refresh facts without implying every pending write is synchronized.

## Validation boundary

Unit and isolated Chromium checks cover syllable splitting for every script, tile options and per-tile marking, sentence splitting and joined-text checking, saved settings, the sentence reader's access states, a 360 px phone layout, normalization/scoring, account and language isolation, catalogue pagination and denial states, storage failure/retry, save deduplication, lesson restoration, mobile focus geometry, full-app navigation, and word-browser filtering/launch. All fixtures are synthetic and external calls are blocked or fulfilled locally. Sentence splitting for spaceless scripts depends on the browser's `Intl.Segmenter` dictionaries, which differ between engines and versions. Automated checks do not constitute physical stylus, mobile Safari, or live approved-account acceptance testing. Live authentication acceptance must be checked on the shared deployment origin after review/merge.

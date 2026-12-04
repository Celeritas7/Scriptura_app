# KG Chart vocabulary and writing practice

## Source reviewed

The implementation adapts the working features in [KG Chart main at cd7ebdf20be3205295377e4a36810493f5ceedb6](https://github.com/Celeritas7/KG_chart_new/blob/cd7ebdf20be3205295377e4a36810493f5ceedb6/index.html), inspected on 4 December 2026:

- `TypeWordRound`: typed spelling with copy, Devanagari hint, and memory prompts.
- `WordBuilderRound`: shuffled word units, hints, reveal, and scoring.
- `TypingView`: 30, 60, and 120 second copy/recall typing with speed and accuracy.
- `useVocabulary`: live words and translations from the Technical project.

KG Chart's current main does not implement handwriting recognition or a canvas-based word test. Its `docs/Kaizen.txt` contains a request for that feature. Scriptura keeps its existing character tracing and shape comparison separate from these word tests.

The Burmese pronunciation helper is vendored from [language-utils at d476d2ae76d25823044375ca5e1a6478824bfbcf](https://github.com/Celeritas7/language-utils/blob/d476d2ae76d25823044375ca5e1a6478824bfbcf/burmese.js). Its wrapper records the source hash. Explicit KG Devanagari hints take precedence; generated fallback is Burmese-only. Missing hints in other languages are not fabricated.

## Behavior

| Mode | Prompt choices | Result behavior |
| --- | --- | --- |
| Type the word | Copy, Devanagari hint when available, memory | A matching unaided answer is correct. Hints and reveal cannot earn an unaided correct score. Retyping a missed answer does not change the original result. |
| Build the word | Copy, Devanagari hint when available, memory | Uses grapheme tiles, unique identities for repeated tiles, and distractors from available words. Spaces can be reconstructed. |
| Timed typing | Copy or memory; 30/60/120 seconds | Timer starts on first input. IME composition does not submit unfinished input. Records completed, skipped, and unfinished attempted words, plus speed and accuracy. |

Typed comparison normalizes Unicode, invisible joiners, terminal punctuation, and Burmese combining-mark order. Japanese targets stay in their original script; supplied kana readings are accepted as alternatives. Speed counts the accepted typed characters rather than substituting the source word's kanji length.

Learners can view today's answers, older results, and missed or assisted words. Each attempt has an immutable local storage key. Failed writes remain in memory with retry and JSON download; reloading before recovering an unsaved result can lose it. Local history is intentionally retained at sign-out because there is no cloud copy. It is shown only after the matching KG and Scriptura owner scope is authorized again.

This feature does not include KG's sentence catalogue, unlock progression, weighted sampling, writable quiz persistence, or synchronized typing bests.

## Data model and availability

The live source is **Technical**, project `ulgrfumbwjovbjzjiems`. Scriptura's existing character progress remains in **General_apps**, project `wylxvmkcrexwfpjpbhyy`.

| Source table | Purpose |
| --- | --- |
| `kg_chart_languages` | Language code, names, active status, ordering |
| `kg_chart_topics` | Topic identity, icon, ordering, hidden status |
| `kg_chart_topic_translations` | Translated topic names and questions; the current browser uses readable topic IDs |
| `kg_chart_vocabulary` | Base word identity, English meaning, topic, image filename, colour metadata |
| `kg_chart_vocabulary_translations` | Native spelling, Devanagari hint, pronunciation fields, pinyin, audio reference |

Read-only inspection on 4 December 2026 found **254 base words**, **2,883 translation rows**, **24 topics**, and **12 language records**. **174 base words** belonged to visible topics. These are a dated inventory, not a hard-coded catalogue. The app always reads the current authorized source and filters hidden topics, inactive languages, and missing native spellings.

Scriptura mapping: Burmese → `my`; Hiragana/Katakana → `ja`; Chinese → `zh`; Sinhala → `si`; Korean → `ko`; Tamil → `ta`; Thai → `th`; Telugu → `te`; Kannada → `kn`. KG currently has no Hindi catalogue. Telugu is present but inactive. Japanese vocabulary can include kanji regardless of the selected kana script. Malay, Marathi, and Filipino records exist in KG but are not mapped to an unrelated Scriptura script.

Both foreign-key relationships used by the reader were verified in the live schema: vocabulary → topics and translations → vocabulary. Reads use explicit columns, inner joins, language and visibility filters, stable ordering, and verified exact-count pagination. The reader refuses oversized, incomplete, or changing-page counts rather than silently returning a partial catalogue.

## Account and access behavior

`lib/vocabulary.js` creates a separate Technical Supabase client with its existing default storage key. It verifies the KG user with `auth.getUser()` and uses the existing authenticated row policies. A signed-in Scriptura user must have the same email as the KG user. The General_apps token is never sent to Technical.

The deployed apps share `https://celeritas7.github.io`, allowing the existing KG session to be reused. An isolated preview or localhost has separate browser storage and cannot reuse a session from that origin. This is expected; there is no token-copying flow, alternate anonymous read, database snapshot fallback, or new authentication redirect.

Identity changes, sign-out, and relevant invalidation clear displayed words and active word tests. Routine same-owner token refreshes do not reset a test. A selected list passed from the browser is resolved by IDs against a fresh authorized catalogue. Audio/image references are limited to the existing permitted public vocabulary asset location.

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

Unit and isolated Chromium checks cover normalization/scoring, account and language isolation, catalogue pagination and denial states, storage failure/retry, save deduplication, lesson restoration, mobile focus geometry, full-app navigation, and word-browser filtering/launch. All fixtures are synthetic and external calls are blocked or fulfilled locally. Automated checks do not constitute physical stylus, mobile Safari, or live approved-account acceptance testing. Live authentication acceptance must be checked on the shared deployment origin after review/merge.

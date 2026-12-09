# Hanzi Garden

Hanzi Garden is an original Android Mandarin course for English speakers. The 75-unit course starts with greetings, tones and basic word order. Later units practice storytelling, discussion, register and nuanced phrasing. The course, stories, dialogues and progress store are bundled on-device.

## Install and build

The APK is available as an Android workflow artifact. It is a debug-signed sideload build for Android 8.0 or newer. Android updates require the same signing key, so keep a consistent keystore for builds you plan to install over one another.

Build locally with Java 17, Android platform 35 and Build Tools 35.0.0:

```sh
./android/build.sh
```

The APK appears at `build/hanzi-garden.apk`. GitHub Actions builds the APK without calling OpenAI or requiring any tutor credentials.

## Connect Rebecca

1. Create a project API key on the [OpenAI platform](https://platform.openai.com/api-keys).
2. Copy `.env.example` to `.env` and enter the key as `OPENAI_API_KEY`. Set `REBECCA_ACCESS_CODE` to a separate long random value. `OPENAI_MODEL` is configurable.
3. Run `node --env-file=.env server/rebecca.mjs` with Node 22 or newer. The server binds to localhost by default. For an Android device, expose it through an HTTPS reverse proxy, or use `adb reverse tcp:8787 tcp:8787` and connect to `http://127.0.0.1:8787`.
4. Open **Rebecca → Tutor connection**. Enter the server URL and your app access code. For voice turns, Android needs a Mandarin recognition service and Mandarin text-to-speech data. The app sends the recognized text, recent chat and a few weak phrases to the tutor server.

You can also open the server URL in a desktop browser to preview the app. Online tutor usage is billed to the configured OpenAI project.

## Grades and practice

- Lessons award XP and a grade. Scores of 75% or higher master a unit. Legendary medals require at least 90% with every question attempted.
- The app tracks skill-specific misses, resurfaces weak phrases in later lessons, and schedules missed phrases for same-day spaced review. Progress, preferences and grades are stored on this Android device.
- **Practice → Flashcards & Anki** lets you study or export saved phrases and the entire course. Import the TSV in Anki. The first field contains Mandarin and the second contains tone-marked pinyin and English.
- Rebecca's sprite assets are transparent 4-column by 2-row sheets. Reactions run left to right in reading order: neutral, delighted, thoughtful, sympathetic, celebrating, teaching, surprised, goodbye. Conversation frames are smile, slightly open, open, rounded, wide, closed, blink and resting.
- The app uses device speech synthesis and transcript matching. Tone discrimination is a listening drill. Recorded native-speaker videos, acoustic pronunciation scoring, automatic cloud sync, and live video calls are outside the current build.

## Product research

| What learners reported or competitors offer | Implementation |
| --- | --- |
| Thin or missing grammar explanations and pinyin issues | A grammar note and authored, tone-marked pinyin for each unit. Pinyin can be hidden. Normal and slow playback are available. |
| Correct translations rejected | The grader accepts authored alternatives and handles differences in case, punctuation and common contractions. |
| Weak recall and few chances to talk | Mistake-ranked review, spaced repetition, guided dialogues and text or microphone turns with Rebecca. |
| Duolingo Super features | Ad-free unlimited energy, XP, practice hub, graded progress, Legendary drills, streak tracking and monthly streak repair. |
| HelloChinese Premium+ features | Graded stories with glosses, saved vocabulary, immersive dialogues, offline lessons, tone drills, handwriting and adaptive review. |

Sources: [Duolingo feature list](https://join.duolingo.com/plus), [Duolingo practice options](https://blog.duolingo.com/ways-to-practice-in-duolingo/), [Duolingo streak repair](https://blog.duolingo.com/super-duolingo-launch/), [Duolingo video-call rollout](https://investors.duolingo.com/static-files/e1ee336e-b024-486f-875c-afd722653067#page=4), [HelloChinese Android listing](https://play.google.com/store/apps/details?hl=en-US&id=com.hellochinese), [Premium+ learner report](https://www.reddit.com/r/ChineseLanguage/comments/1i58xkz), [Mandarin course learner report](https://www.reddit.com/r/duolingo/comments/1rh9k41/review_of_duolingo_mandarin_sections_13_useful/), [Language Log critique](https://languagelog.ldc.upenn.edu/nll/?p=35481).

Third-party notices are in `app/vendor-licenses/`.

## Interface design

The winding lesson path highlights the next unit and marks mastered and Legendary units. Tap a stop to start a lesson or review its key phrases, and use the chapter picker to browse all 75 units. Rebecca’s full-body, cel-shaded sprite sheet has four wave frames and four celebration frames. These animations honor Android’s reduced-motion preference. Lesson screens give the exercise, answer choices, and check action priority. An explicit check step lets learners change a selection before grading, and feedback marks both the submitted answer and the correct choice.

The redesign draws on [Nielsen Norman Group’s research into generic AI prototypes](https://www.nngroup.com/articles/ai-prototyping/), [Duolingo’s discussion of playful shape language](https://blog.duolingo.com/shape-language-duolingos-art-style/), and [Android’s touch target guidance](https://support.google.com/accessibility/android/answer/7101858).

## Guided listening and pinyin

Each unit opens with three taught phrases, with audio at two speeds, meaning, and an explanation of the words or pattern. The first practice pass shows Mandarin captions and pinyin. Audio-only listening is a separate practice mode for phrases already matched in guided listening, with a caption reveal when needed.

New learners start with **Pinyin basics**, a short audio lesson on syllables and tones with tap-to-answer practice. Find it again under **Practice → Skills**. Pinyin is shown above the matching Hanzi in course phrases and can be turned off under **Progress → Study preferences**. Chapter 1 uses word choices and sentence tiles for Mandarin answers. Typed Mandarin recall starts in Chapter 2 and includes instructions for plain letters, tone numbers, and accent marks. Mandarin recall, dialogues, and Rebecca chat include an on-screen pinyin keyboard with tone keys and course-based character suggestions.

Run `node --test tests/course.test.mjs` to check the teaching and pronunciation data for every unit.

## Apply and review

After guided listening, build a phrase from word tiles and choose a reply in an everyday situation. All 75 units end with a situation using phrases already taught in that unit. A short retry round pulls in missed phrases and reports recovery separately from first-pass accuracy.

Lessons resume from a saved study or practice step, including typed answers and partially built phrases. **Daily review** picks phrases that are due and advances their review date when answered correctly.

## Sound effects

The original synthesized sound cues in `app/sounds.js` are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They play offline. A subtle tap cue covers app controls, including navigation, pinyin keys, and update prompts. Answer feedback and lesson completion have distinct cues. Turn them off under **Progress → Study preferences**.

## License

The original app code is available under the [MIT License](LICENSE). The sound effects are [CC0](https://creativecommons.org/publicdomain/zero/1.0/), and bundled third-party assets retain their licenses in [app/vendor-licenses](app/vendor-licenses).

## App updates

Android checks the [public release feed](https://github.com/b0nafid3/hanzi-garden-android-public/releases/latest) when the app opens and about every five minutes while it is in use. **Progress → App updates** can check immediately. Declining skips the prompt for that version. Accepting downloads the APK, verifies its SHA-256 digest and signing certificate, and opens the Android installer for your confirmation.

For older installations using the private release feed, run the Rebecca server with a GitHub token that has read-only **Contents** access to the private repository, in `GITHUB_RELEASE_TOKEN`. Set `REBECCA_ACCESS_CODE` and enter the server URL and only the app access code under **Rebecca → Tutor connection**. The update feed can run independently of OpenAI. GitHub tokens belong on the server. Each stable release should include a signed `hanzi-garden.apk` with a higher Android version code.

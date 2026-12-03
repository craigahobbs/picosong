# CLAUDE.md

Notes for coding agents working in this repository.

## javascript-build

This is a [javascript-build](https://github.com/craigahobbs/javascript-build#readme) package. Read the javascript-build
skill before running tests, lint, coverage, or changing the Makefile:
[`../javascript-build/SKILL.md`](../javascript-build/SKILL.md) if that file exists, otherwise
[the raw source](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).

Local Makefile overrides:

- `GHPAGES_SRC` - `build/app/`
- `USE_JSDOM` - jsdom is a development dependency
- `commit` also depends on `app`
- `ESLINT_ARGS` - `tools/` is linted, too

Package-specific targets:

- `make app` - assemble the deployable static application into `build/app/` (used by gh-pages) - with the
  song-writing skill's file, `build/app/SKILL.md`, which `tools/skill.js` generates
- `make run` - `make app`, then `python3 -m http.server --directory build/app` (for the user, not for a coding agent -
  it starts a server that never returns)

## What Plunk is

Plunk is a jukebox that writes its own songs: a player of albums and songs, a definition of a song (the song model), an
AI song and album writer (with a local [Ollama](https://ollama.com)), and a way to try out music genres. It was first
built as a BareScript application, MusicJukebox - Plunk is that application rebuilt in JavaScript, so that a song plays
as the browser's audio (see "Playback").

There is no bundler and no framework - the browser loads the ES modules in `lib/` as they are. The only runtime
dependencies are `bare-script` (its `lib/include.js` has the Schema Markdown, Markdown, and URL functions - the models,
their validation, their documentation, and the URL parameters) and `picovox` (speech synthesis - reading aloud). The
build copies them from `node_modules` into `build/app/` and rewrites the package imports as relative imports (any
`from '<package>` in a file of `lib/` - so text that isn't an import mustn't look like one: see `siteFiles`).

## Code architecture

- `lib/music.js` - the instruments, the drums, the pitches, the chord qualities, and the levels - the song model's
  enumerations
- `lib/model.js` - the song and album models (`songTypes`, Schema Markdown) and their validation (`validateSong`,
  `validateAlbum`, `validateArtwork`), and a model's JSON text in the model's order (`typeJSON`)
- `lib/songMarkdownParser.js` - the Song Markdown parser (`parseSongMarkdown`): Song Markdown text to a song or an
  album, validated - each error has its line - and the Song Markdown of a model's reply (`findSongMarkdown`)
- `lib/songMarkdownString.js` - a song's or an album's Song Markdown text (`songMarkdownString`,
  `albumMarkdownString`) - it reads back as the same model
- `lib/steps.js` - a song's steps: how its parts, its chords, its form, and its expression are played (`songSteps`)
- `lib/synth.js` - the synthesizer: the instruments' and the drums' Web Audio graphs (`Synth`), for any audio context.
  It's a port of MarkdownUp's `windowPlayNote` and `windowPlaySound` - keep the two the same.
- `lib/render.js` - a song rendered to audio (`renderSong`, with an `OfflineAudioContext`) and encoded as a WAV file
- `lib/player.js` - the player (`Player`): the audio element, the queue, and the Media Session
- `lib/library.js` - the albums (`Library`): the built-in album and the user's, in local storage
- `lib/artwork.js` - a song's or an album's artwork as SVG elements, and as an image for the media controls
- `lib/voice.js`, `lib/voiceWorker.js` - reading aloud: PicoVox's speech, synthesized in a web worker
- `lib/site.js` - an album's website: its files, and the tarball of them
- `lib/genres.js` - the style guides' functions (the guides are `static/data/styles.json`)
- `lib/skill.js` - the song-writing, album-writing, and artwork skills - the steps by which an AI model writes, each
  step's instructions, request, and reply schema, and the rules that its reply is validated with
- `lib/ollama.js` - the Ollama client
- `lib/create.js` - the writing engine (`Creator`): a model writes (or changes) a song or an album, by the skills
- `lib/prompt.js` - the song-writing skill as one text, for a model that isn't Ollama's: the published skill
  (`SKILL.md`), and a request's prompt to paste into a chat with a model. The model writes Song Markdown.
- `lib/sounds.js` - the sound check: hear one instrument at a time
- `lib/docs.js` - the documentation of the song and album models (Markdown, with the models' generated reference),
  and the Song Markdown guide (`songMarkdownFormat` - the song-writing skill's song file)
- `lib/elements.js` - the element model renderer (`renderElements`) - a view is a function that returns element models
- `lib/params.js` - the URL parameters
- `lib/views.js` - the library view, the album view, and the player's elements
- `lib/viewCreate.js` - the create view (a model's writing: its form, its steps, its reply as it's written, and its
  status), and the models view (Ollama's models: list, delete, and download)
- `lib/app.js` - the application (`Plunk`): its state, its views, and its event handlers

`static/` has the page (`index.html`), the stylesheet (`app.css`), and the data that's fetched: the built-in album
(`data/originals.json`) and the style guides (`data/styles.json`).

Tests in `test/` use `node --test`, with mocks: `audioMock.js` (a Web Audio context that records what's scheduled),
`windowMock.js` (the audio element, workers, object URLs, and the Media Session), `appMock.js` (a jsdom window with
them all, a running application, and Ollama's responses), `util.js` (fixtures), and `utilCreate.js` (the writing
engine's fixtures: a mock Ollama whose replies the test writes, and a mock clock). The test files are covered too -
a test helper that's never called fails the gate.

## Conventions

- The unit tests must pass with 100% coverage - `make commit` fails otherwise.
- Every song is a song model, and every album an album model (`songTypes`). A song or an album from outside the
  application - a loaded file, a model's reply, an album's website's album - is validated before it's played. The
  user's stored albums aren't validated again when they're loaded, if the library stored them (`storageCheck`, in
  `lib/library.js`) - validating a song takes tens of milliseconds, and a library has many. Add one to `checkVersion`
  when the models change what's valid.
- `test/testSteps.js` checks that the built-in songs play, step for step, as MusicJukebox played them
  (`test/data/originalsSteps.json`). Change how a song plays (`lib/steps.js`) only on purpose - and say so.
- A song is written as a songwriter thinks of it - chords, parts that repeat, a melody, and an arrangement - not as a
  piano roll. The models are fully structured: no string has a format of its own that the application parses.
- Song Markdown is another text of the same models - not another model. It's what a model that isn't Ollama's writes
  (the published skill, and a request's prompt): about half of the JSON's characters, and none of its brackets, so a
  model writes it more reliably. The library loads it (a file, or what's pasted) as it loads JSON, and a song is still
  stored, saved, and played as its model. A song's Song Markdown text reads back as the same song, exactly - the
  built-in album is tested so - and there is one way to write each thing: the parser is strict, and its errors say
  the line and what to write instead. `node tools/songmd.js <file>` converts a file either way.
- Songs and albums are known by their model objects, not by indexes - the player's queue, the writing engine's target,
  and the library's methods all take the objects. Only a URL (and a stored writing, to resume) has indexes.

### Playback

- A song is rendered to audio and played with an audio element - never synthesized live. That's what makes it the
  browser's audio: it plays on in the background and with the screen locked, the operating system's media controls
  work (the Media Session's metadata, artwork, actions, and position), and it can be sought. The sound check is the
  exception - its notes are played live.
- The next queued song is rendered while the playing song plays (`Player.prepare`), so that it starts as soon as the
  playing song ends - a page in the background may not get to render it then.
- An audio element may play on its own only after it has played at a click, so the player plays silence at the first
  click (`Player.unlock`), and the song when it's rendered.
- Rendering schedules a song's sounds a part at a time (`renderSong` suspends the offline context) - a song has
  thousands of notes.

### The page

- A view is a function of the application's state that returns element models (`lib/elements.js`) - it's rendered
  whole when the state changes (`Plunk.render`). What's typed is the application's (`Plunk.inputs`, by the input's ID),
  and the input that has the focus has it again. The playing song's time is updated in place (`Plunk.renderTime`).
- The view is the URL's (`lib/params.js`) - links are plain links, and the browser's back button works. A view's
  state that isn't the URL's (a delete to confirm, a title being edited, a notice) is `Plunk.state`, and a navigation
  clears it.
- The create and models views are Ollama's: the application asks Ollama for its version when it starts
  (`Plunk.detect`), and has the views (and the links to them) only if it answers. An album's website never asks.
- A model's writing changes often (its reply grows) - the writing engine's change handler (`Plunk.onCreator`) renders
  the application only when what it shows has changed (a step's status, a notice, what's selected), and otherwise just
  the reply and the writing's status (`Plunk.renderWriting`), so that what's typed and what's scrolled stay put.
- The layout is the stylesheet's (`static/app.css`) - the page fits a narrow window (a phone) with media queries and
  wrapping. Look at a changed view at 390 pixels wide, as well as at desktop width.
- An album's website (`lib/site.js`) is the application with one album (`new Plunk(window, {'albumURL': ...})`): a
  small HTML file that loads the application's files from where Plunk is published (`siteURL`). Its files are another
  origin's, so the voice's worker is a module that a small module imports (`lib/voice.js`), and the application's
  files are served with CORS (GitHub Pages does). An album file must stay loadable by later versions of the
  application - don't change the models in ways that make a valid album invalid.

### Writing songs

`lib/skill.js` and `lib/create.js` are ports of MusicJukebox's skill and create modules - its design decisions hold:

- The song-writing skill is a process guide - each step decides one thing, is told only what it needs, and can't undo
  what's settled. A review's changes are structured (each is to one voice's part in one section), and the revision
  writes only those parts again.
- A reply's format is defined as fully as it can be (a JSON Schema that Ollama holds the model to), and a reply is
  still validated - the model is asked to correct a reply that isn't valid. A reply has a most number of tokens, a
  reply that stops growing for a minute is stopped (the model is asked again), and a reply is repaired before it's
  validated, where the repair is simple and reliable.
- What a model writes is in the library as early as possible, and an album's artwork is drawn once the album is
  planned, before its songs are written.
- The skill's knowledge is data: the style guides (`static/data/styles.json`) and the instruments (`lib/music.js`).
- A song has a length that's decided: a style has its typical lengths (the guide's "seconds"), the concept chooses the
  song's length (its "seconds" - the style's, unless the description asks for another), the rough construction's
  request has the bars that the length is, and its form is held to the length (`lengthErrors` - the error says how
  many bars longer or shorter the form is to be). MusicJukebox's skill has no length - a model writes a form that is
  one time through its style's sections, which is about a minute of a song of three. A form gets longer by playing
  its sections again, so a longer song has no more notes to write.
- The skill's texts are recorded - the lengths and the hashes of its instructions, requests, formats, and error
  messages, for a set of cases (`test/data/skill.json`, `skillCases` in `test/utilCreate.js`) - so that a text doesn't
  change by accident. They were first MusicJukebox's skill's texts, byte for byte; the texts that have the song's
  length have changed since. After changing a text on purpose, record them again (`node tools/skillTexts.js`) and
  look at which cases changed (`git diff --stat` won't say - compare the case names).
- Ollama's cloud models aren't held to a reply's schema - they write the JSON by hand (in a code fence, which the
  "text" repair removes), so whatever the schema would have held them to, they get wrong: a model wrote a section for
  each time the form plays it ("verse1", "verse2" ...), three times the notes, and lost count of its brackets. So a
  rule that the schema holds is also said, where a model gets it wrong (the writing step's reminder of the sections'
  names), and a reply that isn't JSON has an error that says what's wrong, and where (`replyError` - the bracket that
  doesn't match, or the objects that are never closed, and for a song's notes how a section's objects nest,
  `notesHint`). A model that's told only that its reply isn't JSON writes the same reply again. Test a change to the
  skill with a model that isn't held to the schema, as well as with one that is.
- A model that isn't held to the schema can't count a song's brackets - nearly every reply of its notes has a bar
  that's closed once too often, an array that's left open, or a section that's nested in the section before it, and a
  correction rewrites the whole reply and miscounts somewhere else. So the brackets are repaired, since what they
  should be is known: a reply's brackets that don't match are balanced (`replyBalance` - the "brackets" repair), and
  a song's notes that aren't valid are repaired (`notesRepair`) - a part's bars are nested again from its steps (a bar
  is the song's beats and steps), what's open at the reply's end is closed, a planned section (or a section's drums)
  that's nested in what's before it is put where it belongs, a section's parts (or drums) that are left out are
  empty, and a section's length that's left out (of a revision) is its plan's. The repaired notes are validated as any reply is, and their errors (a note that's out of its instrument's
  range, say) are what the model is asked to correct - not its brackets. The repairs are the entries of `repairs`,
  and they're counted per model, as MusicJukebox's are.
- An album's writing can be continued. An album that's planned has the songs that it has yet to have (the album
  model's "unwritten" - its concept, and each song's title and description), from when it's planned until they're
  written - so an album whose writing is stopped, fails, or leaves a song unwritten is kept, and its album view has
  "Continue" (the create view's "continue" mode - `Creator.start`). A continued writing is the album's plan again: the
  songs that it has are the plan's first songs (slots that are listed already), the songs that it has yet to have are
  written, and the album's review follows. "Forget" removes what's unwritten. A new album that's stopped before it's
  planned isn't kept, and an album's website doesn't have what's unwritten.
- Another model can write a song or an album - a frontier model, in a chat. The create view's "Copy prompt" copies
  a request's prompt (`promptText`), which has all that the model needs: the request, the guides of the styles that
  the request names, and the song-writing skill as one text (`skillMarkdown` - what to reply, the song-writing
  skill's steps, the styles' index and their families' guides, the album and artwork steps, the song file's guide
  from the documentation, and the models' reference, with the pitches said and not listed). "Copy short prompt" has
  the request and where the skill is published (`SKILL.md`, generated by `make app`) - for a model that can read
  the web, which reads its style's guide from the published `data/styles.json`. Both are generated from the skill's
  steps, the styles, the documentation, and the models - never write the skill's text by hand, or it drifts. The
  model's reply is a song file or an album file, which the library's "Load" loads - it takes a reply that has text
  around its JSON, and it says all of the file's errors, for the model to correct. The create view is there without
  Ollama, for the prompt alone (`promptElements`) - the styles are fetched when the application starts.
- A stored writing has a version (`createRunVersion`) - add one to it when what a writing's state has changes shape
  (e.g. a step's model), so that a writing that the old code stored isn't resumed.

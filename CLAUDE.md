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

Plunk is a jukebox that writes its own songs: a player of albums and songs, a definition of a song (the song model), a
way to have an AI model write songs and albums (a prompt to copy into a chat with a model, and the model's reply to
paste back - see "Writing songs"), and a way to try out music genres. It was first built as a BareScript application,
MusicJukebox - Plunk is that application rebuilt in JavaScript, so that a song plays as the browser's audio (see
"Playback").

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
- `lib/skill.js` - the song-writing, album-writing, and artwork skills - the steps by which an AI model writes, and
  each step's instructions - and a model's reply: its JSON object (`replyParse`), and the error of one that isn't JSON
- `lib/prompt.js` - the song-writing skill as one text: the published skill (`SKILL.md`), and a request's prompts to
  paste into a chat with a model
- `lib/sounds.js` - the sound check: hear one instrument at a time
- `lib/docs.js` - the documentation of the song and album models (Markdown, with the models' generated reference)
- `lib/elements.js` - the element model renderer (`renderElements`) - a view is a function that returns element models
- `lib/params.js` - the URL parameters
- `lib/views.js` - the library view, the album view, and the player's elements
- `lib/viewCreate.js` - the create view: a song or an album is described, its prompt is copied, and the model's reply
  is pasted and loaded
- `lib/app.js` - the application (`Plunk`): its state, its views, and its event handlers

`static/` has the page (`index.html`), the stylesheet (`app.css`), and the data that's fetched: the built-in album
(`data/originals.json`) and the style guides (`data/styles.json`).

Tests in `test/` use `node --test`, with mocks: `audioMock.js` (a Web Audio context that records what's scheduled),
`windowMock.js` (the audio element, workers, object URLs, and the Media Session), `appMock.js` (a jsdom window with
them all, a clipboard, and a running application), and `util.js` (fixtures, the styles' data, and the skill's recorded
texts). The test files are covered too - a test helper that's never called fails the gate.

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
- Songs and albums are known by their model objects, not by indexes - the player's queue, what the create view
  loaded, and the library's methods all take the objects. Only a URL has indexes.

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
- The create view's prompts are written from the styles' guides, which are fetched when the application starts - the
  application has the view (and its tab) only if they're fetched. An album's website doesn't have it.
- The layout is the stylesheet's (`static/app.css`) - the page fits a narrow window (a phone) with media queries and
  wrapping. Look at a changed view at 390 pixels wide, as well as at desktop width.
- An album's website (`lib/site.js`) is the application with one album (`new Plunk(window, {'albumURL': ...})`): a
  small HTML file that loads the application's files from where Plunk is published (`siteURL`). Its files are another
  origin's, so the voice's worker is a module that a small module imports (`lib/voice.js`), and the application's
  files are served with CORS (GitHub Pages does). An album file must stay loadable by later versions of the
  application - don't change the models in ways that make a valid album invalid. The website links back to Plunk
  (`Plunk.appURL` - where its application's files are), and its "Download album" saves the album's file, to load in
  Plunk's library.

### Writing songs

Plunk doesn't write songs itself - a model that the user chats with does (Claude, say), and the songs go between the two
by copy and paste. Plunk once wrote them with a local Ollama, a step at a time (MusicJukebox's skill and create
modules, ported) - that's gone, and what's left of it is the skill's steps, which are now the text of the published
skill.

- The create view is the flow: describe a song or an album, "Copy Prompt", paste the prompt into a chat with a model,
  copy the model's reply, and "Paste and Load". "Copy Prompt" copies the short prompt (`promptLinkText`) - the request,
  and where the skill is published (`SKILL.md`, generated by `make app`) - for a model that can read the web, which
  reads its style's guide from the published `data/styles.json`. "Copy Full Prompt" copies a prompt that has all that
  a model needs (`promptText`): the request, the guides of the styles that the request names, and the song-writing
  skill as one text (`skillMarkdown` - what to reply, the song-writing skill's steps, the styles' index and their
  families' guides, the album and artwork steps, the song file's guide from the documentation, and the models'
  reference, with the pitches said and not listed).
- The prompts and the published skill are generated from the skill's steps (`lib/skill.js`), the styles, the
  documentation, and the models - never write the skill's text by hand, or it drifts. The skill's knowledge is data: the
  style guides (`static/data/styles.json`) and the instruments (`lib/music.js`).
- The song-writing skill is a process guide - each step decides one thing, and can't undo what's settled: the concept
  (with the song's style and its length), the instruments, the rough construction, and the writing, and then the
  model reviews and revises its song before it replies. A song has a length that's decided: a style has its typical
  lengths (the guide's "seconds"), the concept chooses the song's length, and the form is written to be that long - a
  form gets longer by playing its sections again, so a longer song has no more notes to write.
- The skill's texts are recorded - the lengths and the hashes of the published skill, and of a song's and an album's
  prompts (`test/data/skill.json`, `skillTexts` in `test/util.js`) - so that a text doesn't change by accident. After
  changing a text on purpose (or the styles, the documentation, or the models, which the texts have), record them
  again (`node tools/skillTexts.js`).
- A model is asked for a file, if it can create one (a file or an artifact to download or copy), and otherwise for
  the JSON in a code block - an album is a long reply to copy out of a chat, and a model that can run code can check
  that its file parses. It's said in the skill ("Your reply") and again as a prompt's last line (`replyLines`): a model
  does what it's told last, so the two say the same thing. The skill also tells a model that can run code to write
  the notes itself - not with a program that generates them.
- A model's reply is a song file or an album file, and it's loaded as any file is (`Plunk.loadText`): "Paste and Load"
  reads the clipboard (where it can't be read, the reply is pasted into a text box), and "Load" - in the library, and
  in the create view - loads a file, for a model that wrote one. A reply is parsed leniently and validated strictly:
  it may have text around its JSON (a code fence), brackets that don't match are balanced (`replyBalance` - a model
  writes a song's thousands of brackets by hand, and miscounts them), and the last closing braces that are missing
  are added - the notice says what was repaired. A reply that still isn't JSON has an error that says what's wrong,
  and where (`replyError`) - a model that's told only that its reply isn't JSON writes the same reply again.
- A loaded album is one of the user's albums, and a loaded song is added to the album of the user's songs ("My
  Songs" - `Library.addSong` - which is created when there is none that has room), never to another of the user's
  albums. A song that's added to an album adds no card to the library, so the notice of what was loaded says where it
  is, and has its "Play" and "Open album" (`noticeElements`).
- A reply that isn't valid isn't loaded, and all of its errors are said - "Copy Errors" copies them as a request to
  correct them, to paste back into the chat. The correction is a copy and a paste, too.
- The album model's "unwritten" (the songs that an album whose writing was interrupted has yet to have) is the old
  writing engine's. Nothing reads it or writes it now - it's in the model so that an album file that has it stays
  valid, and an album's website and the skill's reference leave it out.

# Plunk

**Plunk** is a jukebox that writes its own songs. It plays songs - step sequences of notes and drum sounds - that are
collected in albums: a built-in album, and your own, which are kept in the browser's local storage and can be saved to
and loaded from files.

- **A player.** A song is rendered to audio and played like any other audio in the browser, so it plays on while the
  page is in the background or the screen is locked, and the operating system's media controls (the lock screen, the
  keyboard's media keys, a headset's buttons) play, pause, skip, and seek it.
- **A definition of a song.** A song is a model: chords bar by bar, parts that repeat, a melody, and an arrangement.
  It's defined with [Schema Markdown](https://craigahobbs.github.io/schema-markdown-js/language/), and a song or an
  album is a JSON file - or a Song Markdown file, a shorter text of the same model that's easy to read and to write.
- **A songwriter.** If [Ollama](https://ollama.com) is running on your computer, its models write (and change) songs
  and albums, a step at a time. Any other model can write them, too - "Copy prompt" copies a prompt that has all
  that a model needs, to paste into a chat, and the song-writing skill is published as `SKILL.md`. The model writes
  Song Markdown, and "Paste" (or "Load") loads its reply.
- **A way to try out genres.** Plunk has a guide for each of over a hundred styles - its harmony, its form, its
  instruments, and its groove.
- **An album's website.** "Download website" makes a small website that plays just one album, to host anywhere.

Plunk is a JavaScript application with no build step and two runtime dependencies,
[BareScript](https://github.com/craigahobbs/bare-script#readme) (its library's Schema Markdown and Markdown functions -
the song model, its validation, and its documentation) and [PicoVox](https://github.com/craigahobbs/picovox#readme)
(which reads an album's notes and a song's description aloud).


## Development

Plunk is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).

~~~
make commit
~~~

runs the unit tests, lint, the documentation build, and the 100% code coverage check, and assembles the application in
`build/app/`. To run the application:

~~~
make run
~~~

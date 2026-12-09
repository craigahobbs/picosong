# picosong

**picosong - songs that play in the browser: a song model, written as a songwriter thinks of it, and its synthesizer.**

A picosong song is a JSON object - chords bar by bar, parts that repeat, a melody, drums, and an arrangement - and picosong
plays it: it renders the song to audio with Web Audio, sixty-some instruments and two dozen drum sounds, and streams it
as it renders, so a song starts playing in a few tens of milliseconds. picosong is to songs what
[PicoVox](https://github.com/craigahobbs/picovox#readme) is to speech.

picosong has a song-writing skill, too - what an AI model needs to know to write its songs: give the skill and a request
("a surf rock song for a summer drive") to a model, and play what it writes.

[The Plunk application](https://craigahobbs.github.io/plunk/), a jukebox that writes its own songs, is built on it.


## Installation

picosong isn't published to npm yet - install it from GitHub:

```sh
npm install github:craigahobbs/picosong
```

picosong is ESM-only, and it plays songs in current browsers (Chrome, Edge, Firefox, and Safari). Under Node, it validates
songs - there's no Web Audio to render them.


## Quick start

Play a song (call it from a click, so the browser lets the audio start):

```html
<button id="play">Play</button>
<script type="module">
    import {play} from './node_modules/picosong/lib/index.js';

    const song = await (await fetch('song.json')).json();
    document.getElementById('play').onclick = () => {
        const playback = play(song);
        playback.finished.then(() => console.log('The song is over'));
    };
</script>
```

(With a bundler or an import map, import from `'picosong'`.)

Render a song and save it as a WAV file:

```js
import {render, toWav} from 'picosong';

const {channels, sampleRate} = await render(song, {'onProgress': (fraction) => console.log(fraction)});
const url = URL.createObjectURL(new Blob([toWav(channels, sampleRate)], {'type': 'audio/wav'}));
```

Stream a song - a quarter of a second at a time, as it's rendered:

```js
import {stream} from 'picosong';

for await (const block of stream(song)) {
    // block is [left, right] - Float32Arrays of 44.1 kHz samples
}
```


## The song format

A song is a song model, defined with [Schema Markdown](https://craigahobbs.github.io/schema-markdown-js/language/) -
see [the song format](https://craigahobbs.github.io/plunk/#view=docs), its guide and its reference. An album is a title,
notes, and songs. A song is written as a songwriter thinks of it, not as a piano roll: its sections have chords and
parts, a part's bars repeat to fill its section, a note is a pitch or a note of the chord that's playing (so a bass line
or a strum follows the chords by itself), and the form plays the sections - again, and louder or softer.

A song or an album can be written in Song Markdown, too - a shorter text of the same model, a bar of a part on a line,
that's easy to read and to write (AI models write it more reliably than JSON). `parseSongMarkdown` reads it (a song or
an album, validated, each error with its line), `songMarkdownString` and `albumMarkdownString` write it, and
`node tools/songmd.js <file>` converts a file either way.


## The song-writing skill

A model that's given picosong's song-writing skill writes a song or an album in Song Markdown - the skill is how a song
is written, a step at a time (its concept, its instruments, its construction, its writing, and its review), over a
hundred styles, Song Markdown, and the instruments. It's published as
[SKILL.md](https://craigahobbs.github.io/picosong/SKILL.md), with the styles' guides
([styles.json](https://craigahobbs.github.io/picosong/styles.json)) - both are the package's files, too - and `skill`
writes a request's prompt, to paste into a chat with a model or to send to one:

```js
import {findSongMarkdown, parseSongMarkdown, play, skill} from 'picosong';

// The prompt - the short prompt is for a model that can read the web, and the full prompt for one that can't
const {full, short} = skill({'request': 'A surf rock song for a summer drive'});

// The model's reply (a file's text, or a reply with the song in a code block) is Song Markdown
const {song, errors} = parseSongMarkdown(findSongMarkdown(reply) ?? reply);
if (song !== null) {
    play(song);
}
```


## API

### `play(song, options)`

Play a song with Web Audio. Returns a playback, `{stop(), finished}` - `stop()` stops it, and `finished` is a Promise
that resolves when the song ends or is stopped (and rejects if it can't be rendered). The song starts with its first
rendered block, while the rest is rendered ahead of it. `options.context` is an `AudioContext` to play in (by default,
a new one at the songs' sample rate, closed when the song ends) - play in a context at 44,100 Hz, or the blocks are
resampled each apart.

### `stream(song, options)`

Render a song as a stream - an async iterable of blocks of 44.1 kHz stereo samples, as they're rendered. A block is
`[left, right]`, the `Float32Array` samples of its channels.
The rendering stops if the blocks stop being taken. A browser that can't run an audio worklet in an
`OfflineAudioContext` renders the song first, and yields it as one block.

### `render(song, options)`

Render a song. Returns a Promise of `{channels, sampleRate}` - `channels` is `[left, right]`, the `Float32Array` samples
of its stereo channels. `options.onProgress` is called with the rendering's progress, from 0 to 1.

A song is mixed as a band is: its voices are placed across the stereo field (the basses and the drums in the middle, the
drum kit spread as the drummer sits, a piano's low notes on the left and its high notes on the right), and it's played
in a room - a reverb. The pianos, the harpsichord, the harp, the guitars, the mandolin, the ukulele, the banjo, the
upright bass, the electric bass, the slap bass, the electric guitars, the steel guitar, the sitar, and the pizzicato
strings are synthesized from measurements of real instruments' notes (the University of Iowa's recordings of a Steinway,
a guitar, a plucked double bass, and a plucked cello, viola, and violin, Karoryfer Samples' Growlybass, a Jazz bass, and
Black And Green Guitars, a Gretsch, itsclipping's guitar banjo, and the Versilian Community Sample Library's harpsichord
and concert harp, and a sitar's main string - a mandolin is a guitar's shorter, brighter strings, in pairs, a ukulele a
guitar's shorter strings, a muted guitar is an electric guitar's strings, palm-muted, a steel guitar an electric
guitar's strings under a bar, sliding into its notes, a slap bass an electric bass's strings, its tone open and
brighter, and an overdriven guitar is an electric guitar through a distorting amplifier) - each partial's level, its
fades, and its inharmonicity, and the hammer's or the pluck's noise, at three dynamics. So are the cello and the violin,
and the string section's cellos, violas, and violins, four players to a note (their bowed notes: each harmonic's level,
attack, and waver, and the bow's noise), the saxophone, the flute, the clarinet, the oboe, the bassoon, the trumpet, the
trombone, the French horn, and the tuba (the University of Iowa's, blown), the muted trumpet (VSCO 2's, with a Harmon
mute), the brass section's trombones and trumpets, three players to a note, the harmonica (the Versilian Community
Sample Library's Hohner Special 20s), the whistle (its baroque soprano recorder), the pan flute (a pan pipe's, on
Freesound), the accordion (the harmonica's reeds, three to a note, musette-tuned), the pipe organ (the Versilian
Community Sample Library's, a stopped flute softly and a principal chorus loudly), and the drum kit (Karoryfer Samples' Big Rusty Drums - and the shaker, the tambourine, the
triangle, the clap, the cowbell, the claves, the woodblock, the congas, the bongos, and the guiro, the Versilian
Community Sample Library's, and the timbales, Sassaby's): each hit's resonances, and its noise in third-octave bands. So
are the mallets - the marimba, the xylophone, the vibraphone, the glockenspiel, the tubular bells, the kalimba, and the
timpani (the Versilian Community Sample Library's), the music box, and the celesta, recorded every few notes, each note
the nearest recording's, transposed. The choir is synthesized from a voice's acoustics - its harmonics through the formants of
voices singing "ah" - four singers to a note. The organ is a tonewheel organ's drawbars, tuned as its gears tune them,
with its key click, played through a rotating speaker. The electric piano is a Rhodes's tine, swinging past its pickup -
a harder strike is brighter, and barks. The steel drum is a lead pan's note, its modes tuned to the note, its octave,
and its twelfth or double octave.

### `load(song)`

Load a song's instruments' data - or, with no song, all of the instruments'. A measured instrument's notes are
synthesized from measurements of a real instrument's, which are fetched when a song that plays it is first played or
rendered - tens of kilobytes an instrument, and a song plays a few. `play`, `stream`, and `render` load what their song
needs, so `load` is only to have it ahead: load a song when it's shown, and it starts at once when it's played. Returns
a Promise.

### `toWav(channels, sampleRate)`

Encode audio as a 16-bit PCM WAV file - a `Uint8Array` of the file's bytes. `channels` is `[left, right]` (stereo, as
`render`'s are) or `[samples]` (mono) - each a `Float32Array`, or an array of numbers, -1 to 1 (values beyond are
clipped) - or a mono audio's samples. The sample rate defaults to 44,100.

### `skill(options)`

The song-writing skill, `{full, short}` - its full version, for a model that can't read the web, and its short version,
which says where the skill is published (`skillURL`), for a model that can.

With `options.request` (e.g. `'A surf rock song for a summer drive'`), they're the request's prompts - the request, the
skill, and how to reply - and `options.kind` is what's to be written, `'song'` (the default) or `'album'`. The full
prompt is about 50,000 characters, unwrapped (each paragraph a line) to be pasted. With `options.styles` - the styles'
data, the package's `styles.json`, fetched and parsed - it has the guides of the styles that the request names.

With no request, they're the skill alone: all of its Markdown text, and one line.

### `parseSongMarkdown(text, options)`, `findSongMarkdown(text)`

Parse Song Markdown text - `{song, album, errors}`: the song or the album (the other is null), or its errors, each with
its line (to tell the model that wrote it). `findSongMarkdown` gets the Song Markdown of a text that has other text
around it, as a model's reply may - null if it has none.

### `songMarkdownString(song)`, `albumMarkdownString(album)`

A song's or an album's Song Markdown text - it reads back as the same model.

### `songPlayability(song)`

Check whether a player could play a song's parts as they're written - what a player couldn't play, a sentence each (a
note out of its instrument's range, more notes at a step than its player plays, a phrase that never breathes). A song
that a player couldn't play is still valid - it's what to ask the model to revise.

### `validateSong(song)`, `validateAlbum(album)`

Validate a song or an album model - an array of error messages, empty if it's valid. `play`, `stream`, and `render`
throw a `TypeError` for a song that isn't valid (`render` rejects).

### `instruments()`, `drums()`

The instruments - `[{name, group, low, high, held, about}]` (`low` and `high` are the instrument's range, and `held`
says whether its notes sound for as long as they're held) - and the drum sounds, `[{name, about}]`.

### Building a player

`play` is built from two classes, for a player that needs more - a queue, seeking, the next song started at the
playing song's end, and its audio kept to play again:

- `renderAudio(song, {onProgress})` starts rendering a song, and returns its `SongAudio` - the blocks that are rendered
  so far (`blocks`, `frames`), the audio's `length` (known before it's rendered), `done` and `error`, `listen(fn)` for
  each change, and `stop()`.
- `new SongPlayback(audio, {context, destination, offset, when, onStart, onScheduled, onEnded})` plays a song's audio,
  from `offset` seconds, into a node, at an audio context time - scheduling blocks ten seconds ahead as they're
  rendered. Its `time` is the song's time, its `endTime` (known when its last block is scheduled) is when the next song
  starts, and `stop()` stops it.

`sampleRate` (44,100), `songSeconds(song)`, `renderSeconds(song)` (a song's audio's length, with its last notes'
tails), `renderLength(song)`, and `songTypes` (the models' Schema Markdown types) are exported too.

Renders aren't identical sample for sample - the synthesizer's noise is random.


## The application

[The Plunk application](https://craigahobbs.github.io/plunk/) - in `static/app/` - is a jukebox that writes its own
songs:

- **A player.** Albums of songs - a built-in album, and your own, kept in the browser's local storage and saved to and
  loaded from files - played with the operating system's media controls (the lock screen, the keyboard's media keys, a
  headset's buttons).
- **A songwriter.** A model that you chat with - Claude, say - writes the songs and the albums. Describe a song, "Copy
  Prompt", and paste the prompt into a chat with the model - then copy the model's reply (it's Song Markdown), and
  "Paste and Load" it. The prompt points the model to picosong's song-writing skill, and "Copy Full Prompt" has all of
  it, for a model that can't read the web.
- **A way to try out genres.** Plunk has a guide for each of over a hundred styles - its harmony, its form, its
  instruments, and its groove.
- **An album's website.** "Download website" makes a small website that plays just one album, to host anywhere. It
  links back to Plunk, and its "Download album" saves the album's file, to load in Plunk.

The application has no build step and two runtime dependencies besides the library,
[BareScript](https://github.com/craigahobbs/bare-script#readme) (its Schema Markdown, Markdown, and URL functions) and
[PicoVox](https://github.com/craigahobbs/picovox#readme) (which reads an album's notes and a song's description aloud).


## Development

picosong is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).

~~~
make commit
~~~

runs the unit tests, lint, the documentation build, and the 100% code coverage check, and assembles the application in
`build/app/`. To run the application:

~~~
make run
~~~

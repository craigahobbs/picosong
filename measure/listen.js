// The listening page (see listen.html) - play a song with its voices played as other instruments
import {SongPlayback, renderAudio} from '../lib/play.js';
import {instruments, instrumentsExperimental} from '../lib/music.js';
import {songPlayedAs, songSeconds} from '../lib/steps.js';
import {parseSongMarkdown} from '../lib/songMarkdownParser.js';

const SONGS = new URL('../test/data/jukebox-originals.md', import.meta.url).href;
const STORAGE_KEY = 'picosong.playAs';
const DEFAULT_PLAY_AS = '{"electricGuitar":"electricGuitarModel"}';
const INSTRUMENT_NAMES = new Set([...instruments, ...instrumentsExperimental].map(({name}) => name));

// The voices' names, and each one's instrument's
const voicesText = (voices, textOf) => (
    Object.entries(voices).map(([name, voice]) => textOf(name, voice.instrument)).join(', ')
);


// The play-as setting, of its JSON
export function parsePlayAs(text) {
    const playAs = JSON.parse(text);
    if (playAs === null || typeof playAs !== 'object' || Array.isArray(playAs)) {
        throw new Error('"Play as" isn\'t an object\'s JSON');
    }
    const unknown = Object.values(playAs).filter((name) => !INSTRUMENT_NAMES.has(name));
    if (unknown.length) { throw new Error(`Unknown instrument: ${unknown.join(', ')}`); }
    return playAs;
}


// Open the listening page in a window
export async function listenPage(window) {
    const [fileInput, songSelect, voices, playAsInput, playButton, stopButton, status] = [
        'file', 'song', 'voices', 'playAs', 'play', 'stop', 'status'
    ].map((id) => window.document.getElementById(id));
    let songs = [], context = null, playing = null;

    // The play-as setting - kept in local storage
    playAsInput.value = window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_PLAY_AS;

    // The songs - a file's text's
    const showVoices = () => {
        voices.textContent = `Voices: ${voicesText(songs[songSelect.value].voices, (name, instrument) => `${name} (${instrument})`)}`;
    };
    const setSongs = (text) => {
        const {album = null, song = null} = parseSongMarkdown(text, {'validate': false});
        songs = album === null ? [song] : album.songs;
        songSelect.replaceChildren(...songs.map(({title}, ix) => new window.Option(title, ix)));
        songSelect.value = '0';
        showVoices();
    };

    // Do what a control does - its error is the page's status
    const doing = (action) => async () => {
        try {
            await action();
        } catch (error) {
            status.textContent = `Error: ${error.message}`;
        }
    };

    const stop = () => {
        if (playing === null) { return; }
        window.clearInterval(playing.timer);
        playing.playback.stop();
        playing.audio.stop();
        playing = null;
    };
    const play = () => {
        stop();
        const playAs = parsePlayAs(playAsInput.value);
        window.localStorage.setItem(STORAGE_KEY, playAsInput.value);
        const song = songPlayedAs(songs[songSelect.value], playAs);
        const about = `${songSeconds(song).toFixed(1)} s - ${voicesText(song.voices, (name, instrument) => `${name}: ${instrument}`)}`;

        // The context is at the audio's sample rate, so that the blocks join exactly
        context ??= new window.AudioContext({'sampleRate': 44100});
        context.resume();
        const audio = renderAudio(song, {window});
        const playback = new SongPlayback(audio, {context, 'onEnded': (error) => {
            stop();
            status.textContent = error === null ? 'Ended' : `Error: ${error.message}`;
        }});
        const timer = window.setInterval(() => { status.textContent = `${playback.time.toFixed(1)} / ${about}`; }, 200);
        playing = {audio, playback, timer};
    };

    songSelect.addEventListener('change', showVoices);
    fileInput.addEventListener('change', doing(async () => {
        const [file = null] = fileInput.files;
        if (file !== null) {
            setSongs(await file.text());
            status.textContent = '';
        }
    }));
    playButton.addEventListener('click', doing(play));
    stopButton.addEventListener('click', () => {
        stop();
        status.textContent = 'Stopped';
    });

    // The default songs - the tests' album
    await doing(async () => setSongs(await (await window.fetch(SONGS)).text()))();
}

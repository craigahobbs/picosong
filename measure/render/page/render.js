// The render page (see ../render.js) - stream carnation.json's songs, one at a time, and post each one's WAV, and then their times


// A song's blocks, joined - each channel's
const joinBlocks = (blocks) => [0, 1].map((channel) => {
    const samples = new Float32Array(blocks.reduce((length, block) => length + block[channel].length, 0));
    let start = 0;
    for (const block of blocks) {
        samples.set(block[channel], start);
        start += block[channel].length;
    }
    return samples;
});


/**
 * Render the page's songs
 *
 * @param {Object} library - The library's module
 * @param {Object} window - The page's window
 */
export async function renderPage({sampleRate, stream, toWav}, window) {
    const {PerformanceObserver, location, performance} = window;
    const build = new URL(location.href).searchParams.get('build');
    const post = (path, body) => window.fetch(path, {'method': 'POST', body});
    const wait = (milliseconds) => new Promise((resolve) => { window.setTimeout(resolve, milliseconds); });
    let tasks = [];
    const observer = new PerformanceObserver((list) => { tasks.push(...list.getEntries().map(({duration}) => duration)); });
    observer.observe({'type': 'longtask', 'buffered': true});

    const lines = [];
    try {
        const songs = await (await window.fetch('/page/carnation.json')).json();
        for (const [name, song] of Object.entries(songs)) {
            // (the song before's long tasks are its own)
            await wait(300);
            tasks = [];
            const start = performance.now();
            const blocks = [];
            let first = null;
            for await (const block of stream(song)) {
                first ??= performance.now() - start;
                blocks.push(block);
            }
            const streamed = performance.now() - start;
            await wait(100);

            const channels = joinBlocks(blocks);
            const peak = channels.reduce((most, samples) => samples.reduce((max, value) => Math.max(max, Math.abs(value)), most), 0);
            const [worst, total] = [Math.max(0, ...tasks), tasks.reduce((sum, duration) => sum + duration, 0)];
            lines.push(
                `${name.padEnd(24)} first block ${first.toFixed(0)} ms, streamed ${streamed.toFixed(0)} ms, long tasks ${tasks.length} ` +
                `worst ${worst.toFixed(0)} total ${total.toFixed(0)} ms, ${(channels[0].length / sampleRate).toFixed(1)} s, ` +
                `peak ${peak.toFixed(2)}`
            );
            await post(`/save/carnation-${build}-${name}-stream.wav`, toWav(channels, sampleRate));
        }
    } catch (error) {
        lines.push(`ERROR ${error.stack}`);
    }
    await post('/done', lines.join('\n'));
}

// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Ollama, formatCount, formatSize, linesJSON, modelsAvailableURL, ollamaHost} from '../lib/ollama.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';
import {testFetch} from './utilCreate.js';


// Ollama's models response, and its models
const testOllamaTags = {'models': [
    {'name': 'qwen3:8b', 'size': 5368709120, 'details': {'parameter_size': '8.2B'}, 'capabilities': ['completion', 'tools']},
    {'name': 'embed:latest', 'size': 104857600, 'details': {}, 'capabilities': ['embedding']},
    {'name': 'glm:cloud', 'size': 384, 'remote_host': 'https://ollama.com:443', 'details': {'parameter_size': '753B'}},
    {'name': 'gemma3:4b'}
]};
const testOllamaModels = [
    {'id': 'embed:latest', 'parameters': '', 'size': 104857600, 'cloud': false, 'chat': false},
    {'id': 'gemma3:4b', 'parameters': '', 'size': 0, 'cloud': false, 'chat': true},
    {'id': 'glm:cloud', 'parameters': '753B', 'size': 384, 'cloud': true, 'chat': true},
    {'id': 'qwen3:8b', 'parameters': '8.2B', 'size': 5368709120, 'cloud': false, 'chat': true}
];


// The request headers of a JSON request
const jsonHeaders = {'Content-Type': 'application/json'};


test('Ollama.url', () => {
    assert.equal(ollamaHost, 'http://127.0.0.1:11434');
    assert.equal(new Ollama(testFetch()).url('/api/tags'), 'http://127.0.0.1:11434/api/tags');
    assert.equal(new Ollama(testFetch(), 'http://localhost:9999').url('/api/tags'), 'http://localhost:9999/api/tags');
});


test('Ollama, the window fetch function', async (context) => {
    // The fetch function is the window's, if there's none
    const fetchFn = testFetch({'text': '{"version": "1.0"}'});
    context.mock.method(globalThis, 'fetch', fetchFn);
    const ollama = new Ollama();
    assert.equal(ollama.host, ollamaHost);
    assert.equal(await ollama.getVersion(), '1.0');
    assert.deepEqual(fetchFn.calls, [['http://127.0.0.1:11434/api/version', {}]]);
});


test('Ollama.getVersion', async () => {
    // Ollama is running
    let fetchFn = testFetch({'chunks': [' {"version":\n', ' "1.0"} ']});
    let ollama = new Ollama(fetchFn);
    assert.equal(ollama.version, null);
    assert.equal(ollama.models, null);
    assert.equal(await ollama.getVersion(), '1.0');
    assert.equal(ollama.version, '1.0');
    assert.deepEqual(fetchFn.calls, [['http://127.0.0.1:11434/api/version', {}]]);

    // Ollama isn't running, or it isn't Ollama - it was running
    fetchFn = testFetch(
        null, {'text': '[1]'}, {'text': '{"version": 1}'}, {'text': ''}, {'text': '{"version": '}, {'text': 'Not Found', 'status': 404},
        {'text': '{"version": "1.0"}', 'status': 500}, {'text': '{"version": "1.1"}'}
    );
    ollama = new Ollama(fetchFn);
    for (let ixFetch = 0; ixFetch < 7; ixFetch++) {
        ollama.version = '1.0';
        assert.equal(await ollama.getVersion(), null);
        assert.equal(ollama.version, null);
    }
    assert.equal(await ollama.getVersion(), '1.1');
});


test('Ollama.getModels', async () => {
    // Ollama's models, in ID order
    let fetchFn = testFetch({'text': JSON.stringify(testOllamaTags)});
    let ollama = new Ollama(fetchFn, 'http://localhost:9999');
    assert.deepEqual(await ollama.getModels(), testOllamaModels);
    assert.equal(ollama.models.length, 4);
    assert.deepEqual(ollama.models.filter((model) => model.chat).map((model) => model.id), ['gemma3:4b', 'glm:cloud', 'qwen3:8b']);
    assert.deepEqual(fetchFn.calls, [['http://localhost:9999/api/tags', {}]]);

    // The models aren't listed
    fetchFn = testFetch(null, {'text': '[1]'}, {'text': '{"models": 1}'}, {'text': '{"error": "busy"}', 'status': 500});
    ollama = new Ollama(fetchFn);
    for (let ixFetch = 0; ixFetch < 4; ixFetch++) {
        ollama.models = null;
        assert.deepEqual(await ollama.getModels(), []);
        assert.deepEqual(ollama.models, []);
    }
});


test('Ollama.chat', async () => {
    // A model's reply is streamed - the chat's request has the reply's format, with its members in order
    const format = '{"type": "object", "properties": {"title": {"type": "string"}, "genre": {"type": "string"}}}';
    const chat = {
        'model': 'gemma3:4b',
        'messages': [{'role': 'system', 'content': 'You are a composer.'}, {'role': 'user', 'content': 'Write a song.'}],
        format,
        'options': {'num_ctx': 32768, 'num_predict': 8192}
    };
    let fetchFn = testFetch({'chunks': [
        '{"message": {"role": "assistant", "content": "{\\"ti"}}\n{"message": {"content": "tle\\""}}\n{"message": {"thinking": "Hmm"}}\n',
        '{"message": {"content": ": \\"So',
        'ng\\"}"}}\r\nnot JSON\n\n{"message": {"content": ""}, "done": true, "done_reason": "stop"}\n'
    ]});
    const texts = [];
    assert.deepEqual(await new Ollama(fetchFn).chat({...chat, 'onText': (text) => texts.push(text)}), {
        'text': '{"title": "Song"}', 'doneReason': 'stop', 'error': null, 'aborted': false
    });
    assert.deepEqual(texts, ['{"ti', '{"title"', '{"title": "Song"}']);
    assert.equal(fetchFn.calls.length, 1);
    const [[url, request]] = fetchFn.calls;
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(
        request.body,
        '{"model":"gemma3:4b","messages":[{"role":"system","content":"You are a composer."},{"role":"user","content":"Write a song."}],' +
            `"stream":true,"think":false,"options":{"num_ctx":32768,"num_predict":8192}, "format": ${format}}`
    );
    assert.deepEqual(JSON.parse(request.body).format, JSON.parse(format));
    assert.deepEqual({...request, 'body': null}, {'method': 'POST', 'body': null, 'headers': jsonHeaders});

    // A reply that's cut off at its most tokens - its last line has no line break
    fetchFn = testFetch({'chunks': [
        '{"message": {"content": "{\\"title\\": "}}\n{"message": {"content": ""}, "done": true, "done_reason": "length"}'
    ]});
    assert.deepEqual(await new Ollama(fetchFn).chat(chat), {
        'text': '{"title": ', 'doneReason': 'length', 'error': null, 'aborted': false
    });

    // Ollama's error - the request is stopped
    fetchFn = testFetch({'chunks': [
        '{"message": {"content": "{"}}\n{"error": "model requires more system memory"}\n{"message": {"content": "}"}}\n'
    ], 'hangs': true});
    assert.deepEqual(await new Ollama(fetchFn).chat(chat), {
        'text': '{', 'doneReason': null, 'error': 'model requires more system memory', 'aborted': false
    });
    fetchFn = testFetch({'text': '{"error": "model \\"gemma3:4b\\" not found"}', 'status': 404});
    assert.deepEqual(await new Ollama(fetchFn).chat(chat), {
        'text': '', 'doneReason': null, 'error': 'model "gemma3:4b" not found', 'aborted': false
    });

    // A response that isn't OK, and no response
    fetchFn = testFetch({'text': 'Bad Gateway', 'status': 502}, {'text': '{"error": 502}', 'status': 502}, null);
    const ollama = new Ollama(fetchFn);
    const failed = {'text': '', 'doneReason': null, 'aborted': false};
    assert.deepEqual(await ollama.chat(chat), {...failed, 'error': 'Ollama responded with status 502'});
    assert.deepEqual(await ollama.chat(chat), {...failed, 'error': 'Ollama responded with status 502'});
    assert.deepEqual(await ollama.chat(chat), {...failed, 'error': 'Ollama did not respond'});

    // The chat is stopped, with its signal - while the model replies, and before it's asked
    fetchFn = testFetch({'chunks': ['{"message": {"content": "{\\"title\\""}}\n'], 'hangs': true}, {'text': '{}'});
    const controller = new AbortController();
    const stopped = await new Ollama(fetchFn).chat({...chat, 'signal': controller.signal, 'onText': () => controller.abort()});
    assert.deepEqual(stopped, {'text': '{"title"', 'doneReason': null, 'error': null, 'aborted': true});
    assert.deepEqual(await new Ollama(fetchFn).chat({...chat, 'signal': controller.signal}), {
        'text': '', 'doneReason': null, 'error': null, 'aborted': true
    });

    // A chat that isn't stopped with its signal
    fetchFn = testFetch({'text': '{"message": {"content": "{}"}, "done": true, "done_reason": "stop"}\n'});
    assert.deepEqual(await new Ollama(fetchFn).chat({...chat, 'signal': new AbortController().signal}), {
        'text': '{}', 'doneReason': 'stop', 'error': null, 'aborted': false
    });
});


test('Ollama.deleteModel', async () => {
    // The model is deleted
    const fetchFn = testFetch({'text': ''}, {'text': '{"error": "model not found"}', 'status': 404}, null);
    const ollama = new Ollama(fetchFn);
    assert.equal(await ollama.deleteModel('gemma3:4b'), null);
    assert.deepEqual(fetchFn.calls, [
        ['http://127.0.0.1:11434/api/delete', {'method': 'DELETE', 'body': '{"model":"gemma3:4b"}', 'headers': jsonHeaders}]
    ]);

    // The model isn't deleted
    assert.equal(await ollama.deleteModel('gemma3:4b'), 'model not found');
    assert.equal(await ollama.deleteModel('gemma3:4b'), 'Ollama did not respond');
});


test('Ollama.pull', async () => {
    // Download a model - Ollama reports the download's progress
    let fetchFn = testFetch({'chunks': [
        '{"status": "pulling manifest"}\n{"status": "pulling 6a07", "total": 300, "completed": 100}\n',
        '{"completed": 150, "total": 300}\n{"status": "pulling 6a07", "total": 300}\n{"status": "success"}'
    ]});
    const statuses = [];
    assert.deepEqual(
        await new Ollama(fetchFn).pull('tiny:270m', {'onProgress': (status) => statuses.push(status)}),
        {'error': null, 'aborted': false}
    );
    assert.deepEqual(statuses, ['pulling manifest', 'pulling 6a07 33%', 'downloading 50%', 'pulling 6a07 0%', 'success']);
    assert.deepEqual(fetchFn.calls, [
        ['http://127.0.0.1:11434/api/pull', {'method': 'POST', 'body': '{"model":"tiny:270m","stream":true}', 'headers': jsonHeaders}]
    ]);

    // The download failed - Ollama's error, a response that isn't OK, and no response
    fetchFn = testFetch(
        {'chunks': ['{"error": "pull model manifest: file does not exist"}\n'], 'hangs': true}, {'text': 'Bad Gateway', 'status': 502}, null
    );
    const ollama = new Ollama(fetchFn);
    assert.deepEqual(await ollama.pull('tiny:270m'), {'error': 'pull model manifest: file does not exist', 'aborted': false});
    assert.deepEqual(await ollama.pull('tiny:270m'), {'error': 'Ollama responded with status 502', 'aborted': false});
    assert.deepEqual(await ollama.pull('tiny:270m'), {'error': 'Ollama did not respond', 'aborted': false});

    // The download is stopped
    fetchFn = testFetch({'chunks': ['{"status": "pulling 6a07", "total": 300, "completed": 100}\n'], 'hangs': true});
    const controller = new AbortController();
    const pulled = new Ollama(fetchFn).pull('tiny:270m', {'signal': controller.signal, 'onProgress': () => controller.abort()});
    assert.deepEqual(await pulled, {'error': null, 'aborted': true});
});


test('Ollama.getAvailable', async () => {
    // The models to download - the most downloaded first, and without the embedding models
    const library = [
        {'name': 'tiny', 'description': 'A tiny model', 'downloads': 5,
            'variants': [{'id': 'tiny:270m', 'size': '270m', 'parameters': 270000000}]},
        {'name': 'embed', 'description': 'An embedding model', 'downloads': 900, 'capabilities': ['embedding'],
            'variants': [{'id': 'embed:latest', 'size': 'latest', 'parameters': 137000000}]},
        {'name': 'gemma3', 'description': 'The Gemma 3 models', 'downloads': 100, 'capabilities': ['vision'], 'variants': [
            {'id': 'gemma3:1b', 'size': '1b', 'parameters': 1000000000}, {'id': 'gemma3:4b', 'size': '4b', 'parameters': 4300000000}
        ]},
        {'name': 'beam', 'description': 'A model for gemstones', 'downloads': 50, 'capabilities': ['tools'],
            'variants': [{'id': 'beam:cloud', 'size': 'cloud', 'parameters': 0, 'cloud': true}]}
    ];
    let fetchFn = testFetch({'text': JSON.stringify(library)});
    assert.deepEqual(await new Ollama(fetchFn).getAvailable(), [
        {'id': 'gemma3:1b', 'parameters': 1000000000, 'description': 'The Gemma 3 models', 'cloud': false},
        {'id': 'gemma3:4b', 'parameters': 4300000000, 'description': 'The Gemma 3 models', 'cloud': false},
        {'id': 'beam:cloud', 'parameters': 0, 'description': 'A model for gemstones', 'cloud': true},
        {'id': 'tiny:270m', 'parameters': 270000000, 'description': 'A tiny model', 'cloud': false}
    ]);
    assert.deepEqual(fetchFn.calls, [[modelsAvailableURL, {}]]);
    assert.equal(modelsAvailableURL, 'https://craigahobbs.github.io/ollama-chat/models/models.json');

    // The models to download weren't listed
    fetchFn = testFetch(null, {'text': '{}'}, {'text': '[]', 'status': 500});
    const ollama = new Ollama(fetchFn);
    assert.equal(await ollama.getAvailable(), null);
    assert.equal(await ollama.getAvailable(), null);
    assert.equal(await ollama.getAvailable(), null);
});


test('linesJSON', () => {
    assert.deepEqual(
        linesJSON(['{"status": "one"}', '', '  {"status": "two", "total": 5}  ', 'not JSON', '{"status": "thr', '{"status": thr}', 'null']),
        [{'status': 'one'}, {'status': 'two', 'total': 5}]
    );
    assert.deepEqual(linesJSON([]), []);
});


test('formatSize', () => {
    assert.equal(formatSize(104857600), '100.0 MB');
    assert.equal(formatSize(5368709120), '5.0 GB');
    assert.equal(formatSize(18200000000), '17.0 GB');
});


test('formatCount', () => {
    assert.equal(formatCount(0), '');
    assert.equal(formatCount(270000000), '270M');
    assert.equal(formatCount(999900000), '999.9M');
    assert.equal(formatCount(1000000000), '1B');
    assert.equal(formatCount(27400000000), '27.4B');
});

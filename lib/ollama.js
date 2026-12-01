// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/ollama */


/** The Ollama host on this computer */
export const ollamaHost = 'http://127.0.0.1:11434';


/** The URL of the models to download - Ollama Chat's list of the models in Ollama's library */
export const modelsAvailableURL = 'https://craigahobbs.github.io/ollama-chat/models/models.json';


// The request headers of a JSON request
const jsonHeaders = {'Content-Type': 'application/json'};


// The error message of a request that got no response
const noResponse = 'Ollama did not respond';


/**
 * One of Ollama's models
 *
 * @typedef {Object} OllamaModel
 * @property {string} id - The model's ID (e.g. "gemma3:4b")
 * @property {string} parameters - The model's number of parameters, as text (e.g. "4.3B") - empty if it isn't known
 * @property {number} size - The model's size, in bytes
 * @property {boolean} cloud - If true, the model runs in Ollama's cloud
 * @property {boolean} chat - If true, the model is a chat model
 */


/**
 * A model to download
 *
 * @typedef {Object} AvailableModel
 * @property {string} id - The model's ID (e.g. "gemma3:4b")
 * @property {number} parameters - The model's number of parameters - 0 if it isn't known
 * @property {string} description - The model's description
 * @property {boolean} cloud - If true, the model runs in Ollama's cloud
 */


/**
 * A model's chat reply
 *
 * @typedef {Object} ChatReply
 * @property {string} text - The reply's text - what there is of it, if the chat failed or was stopped
 * @property {?string} doneReason - Why the reply ended, if Ollama said - "stop", or "length" if the reply was cut off
 *     at its most tokens
 * @property {?string} error - The error message - null if the chat didn't fail
 * @property {boolean} aborted - If true, the chat was stopped (with its signal)
 */


/**
 * A model's download's result
 *
 * @typedef {Object} PullResult
 * @property {?string} error - The error message - null if the download didn't fail
 * @property {boolean} aborted - If true, the download was stopped (with its signal)
 */


/**
 * Ollama (https://ollama.com), on this computer - is it running, which models does it have, and what does a model
 * reply? Its requests are asynchronous, so the music plays on while Ollama answers.
 *
 * @property {string} host - The Ollama host
 * @property {?string} version - Ollama's version - null if Ollama isn't running, or wasn't asked yet (see
 *     [getVersion]{@link module:lib/ollama.Ollama#getVersion})
 * @property {?module:lib/ollama~OllamaModel[]} models - Ollama's models, in ID order - null until they're listed (see
 *     [getModels]{@link module:lib/ollama.Ollama#getModels})
 */
export class Ollama {
    /**
     * Create an Ollama client
     *
     * @param {function} [fetchFn = null] - The fetch function - the window's fetch function if it's null
     * @param {string} [host = ollamaHost] - The Ollama host
     */
    constructor(fetchFn = null, host = ollamaHost) {
        this.fetchFn = fetchFn ?? ((...args) => fetch(...args));
        this.host = host;
        this.version = null;
        this.models = null;
    }

    /**
     * Get an Ollama API URL
     *
     * @param {string} path - The API's path (e.g. "/api/tags")
     * @returns {string}
     */
    url(path) {
        return `${this.host}${path}`;
    }

    /**
     * Find out if Ollama is running
     *
     * @returns {Promise<?string>} Ollama's version - null if Ollama isn't running
     */
    async getVersion() {
        const {value, error} = await this.fetchJSON(this.url('/api/version'));
        const version = error === null && isObject(value) ? value.version : null;
        this.version = typeof version === 'string' ? version : null;
        return this.version;
    }

    /**
     * List Ollama's models
     *
     * @returns {Promise<module:lib/ollama~OllamaModel[]>} Ollama's models, in ID order - none if they weren't listed
     */
    async getModels() {
        // Ollama's models, by ID
        const {value, error} = await this.fetchJSON(this.url('/api/tags'));
        const tagModels = error === null && isObject(value) && Array.isArray(value.models) ? value.models : [];
        const modelsByID = new Map();
        for (const tagModel of tagModels) {
            const {details, capabilities} = tagModel;
            modelsByID.set(tagModel.name, {
                'id': tagModel.name,
                'parameters': isObject(details) ? (details.parameter_size ?? '') : '',
                'size': tagModel.size ?? 0,
                'cloud': (tagModel.remote_host ?? null) !== null,
                'chat': !Array.isArray(capabilities) || capabilities.includes('completion')
            });
        }

        // The models are in ID order
        this.models = [...modelsByID.keys()].sort().map((modelID) => modelsByID.get(modelID));
        return this.models;
    }

    /**
     * Ask a model - its reply is streamed. The reply's format is JSON Schema text - a model on this computer is held to
     * the schema as it writes.
     *
     * @param {Object} chat - The chat
     * @param {string} chat.model - The model's ID
     * @param {Object[]} chat.messages - The chat's messages - each message's "role" ("system", "user", or "assistant")
     *     and its "content"
     * @param {string} chat.format - The reply's format - JSON Schema text
     * @param {Object} chat.options - The model's options (e.g. "num_ctx", the model's context size in tokens, and
     *     "num_predict", the most tokens of the reply)
     * @param {function} [chat.onText = null] - The function that's called, with the reply's text so far, as the
     *     reply's text arrives
     * @param {AbortSignal} [chat.signal = null] - The signal that stops the chat
     * @returns {Promise<module:lib/ollama~ChatReply>}
     */
    async chat({model, messages, format, options, onText = null, signal = null}) {
        // The chat request - its format is JSON Schema text, so its members are in the schema's order
        const chatJSON = JSON.stringify({model, messages, 'stream': true, 'think': false, options});
        const body = `${chatJSON.slice(0, -1)}, "format": ${format}}`;
        let text = '';
        let doneReason = null;
        const result = await this.fetchLines(this.url('/api/chat'), body, signal, (value) => {
            doneReason = value.done_reason ?? doneReason;
            const {message} = value;
            if (isObject(message) && typeof message.content === 'string' && message.content !== '') {
                text += message.content;
                if (onText !== null) {
                    onText(text);
                }
            }
        });
        return {text, doneReason, ...result};
    }

    /**
     * Delete a model
     *
     * @param {string} modelID - The model's ID
     * @returns {Promise<?string>} The error message - null if the model was deleted
     */
    async deleteModel(modelID) {
        const result = await this.fetchJSON(
            this.url('/api/delete'),
            {'method': 'DELETE', 'body': JSON.stringify({'model': modelID}), 'headers': jsonHeaders}
        );
        return result.error;
    }

    /**
     * Download a model - Ollama reports the download's progress as it downloads
     *
     * @param {string} modelID - The model's ID
     * @param {Object} [options = {}] - The download's options
     * @param {function} [options.onProgress = null] - The function that's called with the download's status text (e.g.
     *     "pulling 6a07 33%") as it changes
     * @param {AbortSignal} [options.signal = null] - The signal that stops the download
     * @returns {Promise<module:lib/ollama~PullResult>}
     */
    pull(modelID, {onProgress = null, signal = null} = {}) {
        return this.fetchLines(this.url('/api/pull'), JSON.stringify({'model': modelID, 'stream': true}), signal, (value) => {
            const total = value.total ?? 0;
            const percent = total > 0 ? ` ${Math.floor(100 * (value.completed ?? 0) / total)}%` : '';
            if (onProgress !== null) {
                onProgress(`${value.status ?? 'downloading'}${percent}`);
            }
        });
    }

    /**
     * List the models to download - the models of Ollama's library that aren't embedding models, the most downloaded
     * first
     *
     * @returns {Promise<?module:lib/ollama~AvailableModel[]>} The models to download - null if they weren't listed
     */
    async getAvailable() {
        const {value, error} = await this.fetchJSON(modelsAvailableURL);
        if (error !== null || !Array.isArray(value)) {
            return null;
        }
        const available = [];
        for (const libraryModel of value.toSorted((model1, model2) => model2.downloads - model1.downloads)) {
            if (!(libraryModel.capabilities ?? []).includes('embedding')) {
                for (const variant of libraryModel.variants) {
                    available.push({
                        'id': variant.id,
                        'parameters': variant.parameters,
                        'description': libraryModel.description,
                        'cloud': variant.cloud ?? false
                    });
                }
            }
        }
        return available;
    }

    // Fetch a JSON resource - returns the response's JSON "value" (null if it has none) and its "error" message, which
    // is null if the response is OK
    async fetchJSON(url, init = {}) {
        let response;
        let text;
        try {
            response = await this.fetchFn(url, init);
            text = (await response.text()).trim();
        } catch {
            return {'value': null, 'error': noResponse};
        }
        const value = text.startsWith('{') || text.startsWith('[') ? jsonParse(text) : null;
        return {value, 'error': responseError(value, response)};
    }

    // Post a request whose response is streamed lines of JSON - "onValue" is called with each line's JSON object.
    // Returns the "error" message (null if the request didn't fail), and whether the request was "aborted". A line that
    // has an "error" ends the request.
    async fetchLines(url, body, signal, onValue) {
        const controller = new AbortController();
        const stop = () => controller.abort();
        if (signal !== null) {
            signal.addEventListener('abort', stop);
            if (signal.aborted) {
                stop();
            }
        }
        let error = null;
        let response = null;
        try {
            response = await this.fetchFn(url, {'method': 'POST', body, 'headers': jsonHeaders, 'signal': controller.signal});
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let isDone = false;
            while (!isDone && error === null) {
                const chunk = await reader.read();
                isDone = chunk.done;
                buffer += isDone ? decoder.decode() : decoder.decode(chunk.value, {'stream': true});

                // The lines that are complete - the last line is complete when the response is done
                const lines = buffer.split(/\r?\n/);
                buffer = isDone ? '' : lines.pop();
                for (const value of linesJSON(lines)) {
                    error = typeof value.error === 'string' ? value.error : error;
                    if (error !== null) {
                        break;
                    }
                    onValue(value);
                }
            }
        } catch {
            error = noResponse;
        }
        if (signal !== null) {
            signal.removeEventListener('abort', stop);
        }

        // Stop the request, if it isn't done
        const {aborted} = controller.signal;
        controller.abort();
        if (aborted) {
            return {'error': null, 'aborted': true};
        }
        return {'error': error ?? responseError(null, response), 'aborted': false};
    }
}


// Is a value an object (and not an array)?
function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}


// Parse JSON text - null if it isn't JSON
function jsonParse(text) {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}


// Get a response's error message - null if the response is OK
function responseError(value, response) {
    if (response.ok) {
        return null;
    }

    // Ollama's error message?
    const error = isObject(value) ? value.error : null;
    return typeof error === 'string' ? error : `Ollama responded with status ${response.status}`;
}


/**
 * Get the JSON objects of a streamed response's text lines - its lines of JSON
 *
 * @param {string[]} lines - The text lines
 * @returns {Object[]}
 */
export function linesJSON(lines) {
    const values = [];
    for (const line of lines) {
        const lineText = line.trim();
        const value = lineText.startsWith('{') && lineText.endsWith('}') ? jsonParse(lineText) : null;
        if (value !== null) {
            values.push(value);
        }
    }
    return values;
}


/**
 * Format a size in bytes (e.g. "16.2 GB")
 *
 * @param {number} bytes - The size, in bytes
 * @returns {string}
 */
export function formatSize(bytes) {
    if (bytes < 1024 * 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}


/**
 * Format a model's parameter count (e.g. "27.4B") - an unknown (0) count is empty
 *
 * @param {number} count - The parameter count
 * @returns {string}
 */
export function formatCount(count) {
    if (count <= 0) {
        return '';
    } else if (count < 1000000000) {
        return `${(count / 1000000).toFixed(1).replace(/\.0*$/, '')}M`;
    }
    return `${(count / 1000000000).toFixed(1).replace(/\.0*$/, '')}B`;
}

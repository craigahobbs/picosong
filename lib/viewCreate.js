// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/viewCreate */

import {albumSkill, artworkStep, repairs, skillStep, songSkill} from './skill.js';
import {buttonElements, linkElements} from './elements.js';
import {createAttempts, formatMinutes} from './create.js';
import {formatCount, formatSize} from './ollama.js';
import {artworkElements} from './artwork.js';
import {formatTime} from './model.js';
import {paramsHref} from './params.js';
import {siteURL} from './site.js';
import {skillFile} from './prompt.js';


// The text of a step's status
const statusTexts = {'pending': '', 'failed': 'Failed', 'stopped': 'Stopped', 'skipped': 'Skipped'};


// The characters of the start and of the end of a long reply that are shown as it's written
const panelHead = 240;
const panelTail = 720;


// The most models to download that are listed
const modelsRows = 20;


// Get a task's step's title
function taskTitle(task) {
    if (task.skill === 'artwork') {
        return artworkStep.title;
    }
    return skillStep(task.skill === 'song' ? songSkill : albumSkill, task.step).title;
}


// Create the element models of a writing's steps - each step's title (a button that shows its replies, if it has
// any), its status, and its time (its estimate, if it's to come)
function tasksElements(app, tasks, modelID, songs, prompts) {
    const {creator} = app;
    const {run, written} = creator;
    const factor = creator.factor(tasks, modelID);
    const isAlbum = tasks.some((task) => task.skill === 'album');
    const rows = [];
    let ixSlotRow = null;
    for (const [ixTask, task] of tasks.entries()) {
        const {skill, step, status, replies, ms, slot} = task;

        // The first step of an album's song - the song's row, and what the song is written from (its part of the
        // album's plan)
        if (isAlbum && skill === 'song' && slot !== ixSlotRow) {
            ixSlotRow = slot;
            const songTitle = songs[slot] ?? null;
            rows.push(
                {'html': 'tr', 'elem': {'html': 'td', 'attr': {'colspan': '3', 'class': 'steps-song'}, 'elem': {
                    'text': `Song ${slot + 1} of ${songs.length}${songTitle !== null ? ` - ${songTitle}` : ''}`
                }}},
                {'html': 'tr', 'elem': {'html': 'td', 'attr': {'colspan': '3', 'class': 'steps-prompt'}, 'elem': {'text': prompts[slot]}}}
            );
        }

        // An album's review, and its songs aren't planned - the row of the songs to come
        if (skill === 'album' && step === 'review' && ixSlotRow === null && tasks[1].status !== 'done') {
            const isPlanned = tasks[1].status === 'pending' || tasks[1].status === 'active';
            rows.push({'html': 'tr', 'elem': [
                {'html': 'td', 'elem': {'text': 'Each song'}},
                {'html': 'td', 'attr': {'class': 'steps-status'}, 'elem': {'text': 'Planned by the album construction'}},
                {'html': 'td', 'attr': {'class': 'steps-time'}, 'elem': {
                    'text': isPlanned ? `about ${formatTime(creator.songEstimate(modelID) * factor / 1000)}` : ''
                }}
            ]});
        }

        // The step's status
        let statusText = statusTexts[status];
        if (status === 'done') {
            const fixes = replies.length - 1;
            statusText = `Done${fixes > 0 ? ` - ${fixes} ${fixes === 1 ? 'fix' : 'fixes'}` : ''}`;
        } else if (status === 'active') {
            statusText = run.attempt > 1 ? `Fixing - attempt ${run.attempt} of ${createAttempts}` : 'Writing';
        }

        // The step's time - its estimate, if it's to come
        const isComing = status === 'pending' || status === 'active';
        const estimateMs = creator.stepEstimate(modelID, skill, step) * factor;
        const timeText = ms !== null ? formatTime(ms / 1000) : (isComing ? `about ${formatTime(estimateMs / 1000)}` : '');

        // The step's row
        const isOpen = app.state.taskOpen === ixTask;
        const title = taskTitle(task);
        rows.push({'html': 'tr', 'elem': [
            {'html': 'td', 'attr': {'class': isAlbum && skill === 'song' ? 'steps-indent' : null}, 'elem': replies.length ? buttonElements(
                title,
                isOpen ? 'button button-small button-selected' : 'button button-small',
                () => app.setState({'taskOpen': isOpen ? null : ixTask})
            ) : {'text': title}},
            {'html': 'td', 'attr': {'class': 'steps-status'}, 'elem': {'text': statusText}},
            {'html': 'td', 'attr': {'class': 'steps-time'}, 'elem': {'text': timeText}}
        ]});

        // The step's replies
        if (isOpen) {
            rows.push({'html': 'tr', 'elem': {'html': 'td', 'attr': {'colspan': '3', 'class': 'steps-replies'}, 'elem': replies.map(
                (reply, ixReply) => {
                    const {errors} = reply;
                    const repairTitles = (reply.repairs ?? []).map((repair) => repairs[repair]);
                    const valid = errors.length ? `${errors.length} ${errors.length === 1 ? 'error' : 'errors'}` : 'valid';
                    return [
                        {'html': 'p', 'attr': {'class': 'reply-title'}, 'elem': {
                            'text': `${ixReply ? `Fix ${ixReply}` : 'Reply'} - ${valid}` +
                                `${repairTitles.length ? ` - repaired: ${repairTitles.join(', ')}` : ''}`
                        }},
                        errors.map((error) => ({'html': 'p', 'attr': {'class': 'reply-error'}, 'elem': {'text': error}})),
                        {'html': 'pre', 'attr': {'class': 'reply-text'}, 'elem': {'text': reply.text}}
                    ];
                }
            )}});
        }
    }
    const elements = [{'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'The steps'}}];

    // What's written, and what it's written from
    if (written !== null && written.prompt !== '' && creator.tasks.length) {
        const writtenText = written.change ? `The change to the ${written.kind}` : `The ${written.kind}'s prompt`;
        elements.push({'html': 'p', 'attr': {'class': 'written'}, 'elem': {'text': `${writtenText}: ${written.prompt}`}});
    }
    elements.push({'html': 'table', 'attr': {'class': 'steps'}, 'elem': rows});

    // The repairs that were made to the model's replies
    const modelRepairs = creator.repairs[modelID] ?? null;
    if (modelRepairs !== null) {
        const repairTexts = Object.entries(repairs).filter(([repair]) => modelRepairs[repair] ?? 0).map(
            ([repair, title]) => `${title} (${modelRepairs[repair]})`
        );
        elements.push({'html': 'p', 'attr': {'class': 'written'}, 'elem': {
            'text': `Repairs of the replies of ${modelID} (${modelRepairs.replies}): ` +
                `${repairTexts.length ? repairTexts.join(', ') : 'none'}`
        }});
    }
    return elements;
}


/**
 * Create the element model of the reply that a model is writing, as it's written - a long reply is its start, which
 * doesn't change, and its end. It's rendered by itself as the reply grows (see the application's "renderWriting").
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {?Object[]} The reply's element model - null if no model is writing
 */
export function createPanelElements(app) {
    const {run} = app.creator;
    if (run === null) {
        return null;
    }
    const {text} = run;
    const isLong = text.length > panelHead + panelTail;
    return [
        {'html': 'div', 'attr': {'class': 'panel-header'}, 'elem': {'text': `Writing ${run.label} - ${text.length} characters`}},
        {'html': 'div', 'attr': {'class': 'panel-box'}, 'elem': isLong ? [
            {'html': 'pre', 'attr': {'class': 'panel-text'}, 'elem': {'text': text.slice(0, panelHead)}},
            {'html': 'div', 'attr': {'class': 'panel-more'}, 'elem': {'text': '...'}},
            {'html': 'pre', 'attr': {'class': 'panel-text'}, 'elem': {'text': text.slice(text.length - panelTail)}}
        ] : {'html': 'pre', 'attr': {'class': 'panel-text'}, 'elem': {'text': text}}}
    ];
}


/**
 * Create the element model of a writing's status - what the model is writing, the time that's left, and the writing's
 * progress. It's shown with the player, in every view.
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {?Object[]} The status's element model - null if no model is writing
 */
export function createStatusElements(app) {
    const status = app.creator !== null ? app.creator.status() : null;
    if (status === null) {
        return null;
    }
    return [
        {'html': 'div', 'attr': {'class': 'status-line'}, 'elem': [
            {'html': 'a', 'attr': {'class': 'status-text', 'href': paramsHref({'view': 'create'})}, 'elem': {'text': status.text}},
            {'html': 'span', 'attr': {'class': 'status-left'}, 'elem': {'text': status.left}}
        ]},
        {'html': 'div', 'attr': {'class': 'status-progress'}, 'elem': {
            'html': 'div', 'attr': {'class': 'status-bar', 'style': `width: ${(100 * status.progress).toFixed(1)}%;`}
        }}
    ];
}


// Create the element models of the "Copy prompt" buttons, and of what they're for
function copyElements(app, intro) {
    return [
        {'html': 'p', 'attr': {'class': 'written prompt-hint'}, 'elem': {
            'text': `${intro}"Copy prompt" copies a prompt that has all that a model needs to write it - paste it into a chat ` +
                'with the model, copy the model\'s reply, and paste it in the library (or save it as a ".md" file, and load the ' +
                'file). "Copy short prompt" ' +
                `is for a model that can read the song-writing skill from the web (${siteURL}${skillFile}).`
        }},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            buttonElements('Copy prompt', 'button button-small button-copy', () => app.onPrompt(false)),
            buttonElements('Copy short prompt', 'button button-small button-copy', () => app.onPrompt(true))
        ]}
    ];
}


/**
 * Create the create view's element model, if Ollama isn't running - a song or an album is described, and its prompt is
 * copied, for another model to write it
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {Object[]}
 */
export function promptElements(app) {
    const kind = app.state.promptKind;
    const placeholder = kind === 'song' ? "The song's genre, mood, tempo, and instruments"
        : "The album's theme, its genres, and how many songs it has";
    return [
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': `Create ${kind === 'song' ? 'a song' : 'an album'}`}},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [['song', 'New song'], ['album', 'New album']].map(
            ([kindName, kindText]) => buttonElements(
                kindText,
                kind === kindName ? 'button button-small button-selected' : 'button button-small',
                () => app.setState({'promptKind': kindName, 'notice': null})
            )
        )},
        app.state.notice !== null ? {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text': app.state.notice}} : null,
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': `Ollama isn't running on this computer, so Plunk can't write the ${kind} itself - describe it, and have ` +
                'another model write it.'
        }},
        {
            'html': 'textarea',
            'attr': {'id': 'plunk-prompt', 'class': 'input input-wide', 'rows': '4', placeholder, 'aria-label': 'Description'},
            'elem': {'text': app.input('plunk-prompt', '')},
            'on': {'input': (event) => app.onInput(event.target)}
        },
        ...copyElements(app, '')
    ];
}


/**
 * Create the create view's element model - an Ollama model writes (or changes) a song or an album, by the skills
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {Object[]}
 */
export function createElements(app) {
    const {creator, library} = app;
    const {target, notice, run, mode} = creator;
    const kind = target !== null ? target.kind : creator.kind;
    const chatModels = (app.ollama.models ?? []).filter((model) => model.chat);
    const modelIDs = chatModels.map((model) => model.id);

    // What's written, changed, or written again?
    const isDuplicate = target !== null && mode === 'duplicate';
    const regenerate = isDuplicate || (target !== null && mode === 'regenerate');
    const isArtwork = target !== null && mode === 'artwork';
    const isContinue = target !== null && mode === 'continue';
    let verb = isDuplicate ? 'Duplicate ' : (regenerate ? 'Regenerate ' : (isContinue ? 'Continue ' : 'Change '));
    if (run !== null && !regenerate && creator.written !== null && !creator.written.change) {
        // What's being written is one of the albums (or the songs) as soon as it can be
        verb = 'Writing ';
    }
    const buttons = [];
    let heading = `Create ${kind === 'song' ? 'a song' : 'an album'}`;
    const written = target !== null ? target.value : null;
    if (target !== null && kind === 'song') {
        const entry = library.songEntry(written);
        heading = isArtwork ? `Artwork of ${written.title}` : `${verb}${written.title}`;
        buttons.push(
            buttonElements('Play', 'button button-small', () => app.player.play(written)),
            linkElements('Open album', 'button button-small', paramsHref({
                'view': 'album', 'album': entry.ixAlbum, 'song': library.songs.indexOf(entry)
            }))
        );
    } else if (target !== null) {
        heading = isArtwork ? `Artwork of the album ${written.title}` : `${verb}the album ${written.title}`;
        buttons.push(
            buttonElements('Play', 'button button-small', () => app.player.playSongs(written.songs)),
            linkElements('Open album', 'button button-small', paramsHref({'view': 'album', 'album': library.albumIndex(written)}))
        );
    }
    for (const [kindName, kindText] of [['song', 'New song'], ['album', 'New album']]) {
        buttons.push(buttonElements(
            kindText,
            target === null && kind === kindName ? 'button button-small button-selected' : 'button button-small',
            () => app.onCreateKind(kindName)
        ));
    }
    const elements = [
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': heading}},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': buttons},
        written !== null && 'artwork' in written ? artworkElements(written.artwork, 'artwork create-artwork') : null,
        notice !== null ? {'html': 'div', 'attr': {'class': 'notice'}, 'elem': notice.map(
            (line) => ({'html': 'p', 'attr': {'class': 'notice-line'}, 'elem': {'text': line}})
        )} : null,
        app.state.notice !== null ? {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text': app.state.notice}} : null
    ];

    // Is a model writing? Its steps are the writing's.
    if (run !== null) {
        elements.push(
            {'html': 'p', 'attr': {'class': 'text'}, 'elem': [
                {'text': `${creator.model} ${run.kind === 'artwork' ? 'is drawing the artwork' : `is writing the ${run.kind}`} `},
                buttonElements('Stop', 'button button-small', () => creator.stop())
            ]},
            ...tasksElements(app, creator.tasks, creator.model, creator.songs, creator.prompts),
            {'html': 'div', 'attr': {'id': 'plunk-panel', 'class': 'panel'}, 'elem': createPanelElements(app)}
        );
        return elements;
    }

    // Are there models?
    if (!modelIDs.length) {
        elements.push({'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': app.ollama.models === null ? 'Listing the models...' : 'Ollama has no chat models - download one in "Models".'
        }});
        return elements;
    }

    // The model - the model that last wrote, if it's one of Ollama's chat models. Otherwise, it's the first model on
    // this computer - a cloud model's use is limited, so it's a model that's chosen.
    const firstModel = chatModels.find((model) => !model.cloud) ?? chatModels[0];
    const modelID = modelIDs.includes(creator.model) ? creator.model : firstModel.id;
    const takes = ` With ${modelID}, ${isArtwork || isContinue ? 'it' : (kind === 'song' ? 'a song' : 'an album')} takes ` +
        `${formatMinutes(creator.estimate({'model': modelID}).ms)}.`;
    let describe = `Describe the ${target !== null ? 'change' : kind}, and a model writes it, a step at a time.${takes}`;
    let placeholder = kind === 'song' ? "The song's genre, mood, tempo, and instruments"
        : "The album's theme, its genres, and how many songs it has";
    if (isArtwork) {
        describe = `A model draws the artwork again. Describe the artwork, if you like - the description isn't kept.${takes}`;
        placeholder = 'What should the artwork look like? (optional)';
    } else if (regenerate) {
        const again = isDuplicate ? `, as a new ${kind} that follows it${kind === 'song' ? ' in its album' : ''}.`
            : ` - what it writes replaces the ${kind}.`;
        describe = `A model writes the ${kind} again, from its prompt${again}${takes}`;
    } else if (isContinue) {
        const titles = written.unwritten.songs.map((song) => song.title);
        describe = `A model writes the album's ${titles.length === 1 ? "song that isn't" : `${titles.length} songs that aren't`} ` +
            `written yet - ${titles.join(', ')} - from the album's plan.${takes}`;
    } else if (target !== null) {
        placeholder = `How should the ${kind} change?`;
    }
    let submit = target !== null ? 'Rewrite' : 'Write';
    if (isArtwork) {
        submit = 'Draw';
    } else if (isContinue) {
        submit = 'Continue';
    } else if (regenerate) {
        submit = isDuplicate ? 'Duplicate' : 'Regenerate';
    }

    // The steps - the last writing's, or the steps to come (an album that's continued has its songs, by its plan)
    const estimate = creator.estimate({'model': modelID});
    const isLast = creator.tasks.length > 0;
    const albumSongs = isContinue ? [...written.songs, ...written.unwritten.songs] : [];
    const sizes = Object.fromEntries(app.ollama.models.map((model) => [model.id, model.cloud ? 'cloud' : formatSize(model.size)]));
    elements.push(
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': describe}},

        // The prompt that the song or the album was first written from
        written !== null && 'prompt' in written
            ? {'html': 'p', 'attr': {'class': 'written'}, 'elem': {'text': `Its prompt: ${written.prompt}`}} : null,
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            {'html': 'label', 'attr': {'for': 'plunk-model'}, 'elem': {'text': 'Model'}},
            {
                'html': 'select',
                'attr': {'id': 'plunk-model', 'class': 'input'},
                'elem': modelIDs.map((optionID) => ({
                    'html': 'option',
                    'attr': {'value': optionID, 'selected': optionID === modelID ? '' : null},
                    'elem': {'text': `${optionID} (${sizes[optionID]})`}
                })),
                'on': {'change': (event) => creator.setModel(event.target.value)}
            }
        ]},
        regenerate || isContinue ? null : {
            'html': 'textarea',
            'attr': {'id': 'plunk-prompt', 'class': 'input input-wide', 'rows': '4', placeholder, 'aria-label': 'Description'},
            'elem': {'text': app.input('plunk-prompt', '')},
            'on': {'input': (event) => app.onInput(event.target)}
        },
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': buttonElements(submit, 'button button-primary', () => app.onCreate(modelID))},

        // Another model can write a new song or a new album - from its prompt
        ...(target === null ? copyElements(app, `Or have another model write the ${kind}. `) : []),
        ...tasksElements(
            app,
            isLast ? creator.tasks : estimate.tasks,
            modelID,
            isLast ? creator.songs : albumSongs.map((song) => song.title),
            isLast ? creator.prompts : albumSongs.map((song) => song.description ?? '')
        )
    );
    return elements;
}


/**
 * Create the models view's element model - list, delete, and download Ollama's models
 *
 * @param {module:lib/app~Plunk} app - The application
 * @returns {Object[]}
 */
export function modelsElements(app) {
    const {ollama, models} = app;
    const installed = ollama.models;
    const tableElements = (headers, rows) => ({'html': 'div', 'attr': {'class': 'table-scroll'}, 'elem': {
        'html': 'table', 'attr': {'class': 'steps'}, 'elem': [
            {'html': 'tr', 'elem': headers.map((header) => ({'html': 'th', 'elem': {'text': header}}))},
            ...rows.map((row) => ({'html': 'tr', 'elem': row.map((cell) => ({
                'html': 'td', 'elem': typeof cell === 'string' ? {'text': cell} : cell
            }))}))
        ]
    }});
    const elements = [
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Ollama models'}},
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': `Ollama ${ollama.version} is running on this computer. Its models write the songs.`
        }},
        models.notice !== null ? {'html': 'p', 'attr': {'class': 'notice'}, 'elem': {'text': models.notice}} : null
    ];

    // Ollama's models
    if (installed === null) {
        elements.push({'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'Listing the models...'}});
    } else if (!installed.length) {
        elements.push({'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'There are no models - download one.'}});
    } else {
        elements.push(tableElements(['Model', 'Parameters', 'Size', ''], installed.map((model) => [
            model.id,
            model.parameters,
            model.cloud ? 'cloud' : formatSize(model.size),
            models.confirm === model.id ? [
                {'text': 'Delete? '},
                buttonElements('Yes', 'button button-small', () => app.onModelsDelete(model.id, true)),
                {'text': ' '},
                buttonElements('No', 'button button-small', () => app.onModelsDelete(model.id, false))
            ] : buttonElements('Delete', 'button button-small', () => app.setModels({'confirm': model.id}))
        ])));
    }

    // The download that's in progress
    elements.push({'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': 'Download a model'}});
    if (models.pull !== null) {
        elements.push({'html': 'p', 'attr': {'class': 'text'}, 'elem': [
            {'html': 'span', 'attr': {'id': 'plunk-pull'}, 'elem': {'text': `Downloading ${models.pull.id} - ${models.pull.status} `}},
            buttonElements('Stop', 'button button-small', () => app.onModelsStop())
        ]});
    }

    // The models to download
    if (models.available === null) {
        elements.push({'html': 'div', 'attr': {'class': 'row'}, 'elem': buttonElements(
            'List the models to download', 'button', () => app.onModelsList()
        )});
    } else if (models.available === 'listing') {
        elements.push({'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'Listing the models to download...'}});
    } else {
        // The models that match the search text, as it's typed
        const search = app.input('plunk-models-search', '').toLowerCase();
        const installedIDs = new Set((installed ?? []).map((model) => model.id));
        const matches = models.available.filter(
            (model) => model.id.toLowerCase().includes(search) || model.description.toLowerCase().includes(search)
        );
        elements.push(
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': {
                'html': 'input',
                'attr': {
                    'id': 'plunk-models-search', 'class': 'input', 'type': 'text', 'value': app.input('plunk-models-search', ''),
                    'placeholder': 'Search the models', 'autocomplete': 'off', 'aria-label': 'Search the models'
                },
                'on': {'input': (event) => {
                    app.onInput(event.target);
                    app.render();
                }}
            }},
            tableElements(['Model', 'Parameters', 'Description', ''], matches.slice(0, modelsRows).map((model) => [
                model.id,
                model.cloud ? 'cloud' : formatCount(model.parameters),
                model.description,
                installedIDs.has(model.id) ? 'Downloaded'
                    : buttonElements('Download', 'button button-small', () => app.onModelsDownload(model.id))
            ])),
            matches.length > modelsRows ? {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
                'text': `${matches.length - modelsRows} more models - search to find them.`
            }} : null
        );
    }
    return elements;
}

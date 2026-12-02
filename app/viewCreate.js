// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/viewCreate */

import {loadElements, noticeElements} from './views.js';
import {buttonElements} from './elements.js';
import {siteURL} from './site.js';
import {skillFile} from './prompt.js';


/**
 * Create the create view's element model - a song or an album is described, its prompt is copied and pasted into a
 * chat with a model (Claude, say), and the model's reply is pasted and loaded
 *
 * @param {module:app/app.Plunk} app - The application
 * @returns {Object[]}
 */
export function createElements(app) {
    const {kind, paste} = app.state;
    const isSong = kind === 'song';
    const placeholder = isSong ? "The song's genre, mood, tempo, and instruments"
        : "The album's theme, its genres, and how many songs it has";
    return [
        {'html': 'h2', 'attr': {'class': 'heading'}, 'elem': {'text': `Create ${isSong ? 'a song' : 'an album'}`}},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [['song', 'New song'], ['album', 'New album']].map(
            ([kindName, kindText]) => buttonElements(
                kindText,
                kind === kindName ? 'button button-small button-selected' : 'button button-small',
                () => app.onKind(kindName)
            )
        )},
        ...noticeElements(app),

        // The description
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': `A model that you chat with - Claude, say - writes the ${kind}. First, describe it:`
        }},
        {
            'html': 'textarea',
            'attr': {'id': 'plunk-prompt', 'class': 'input input-wide', 'rows': '4', placeholder, 'aria-label': 'Description'},
            'elem': {'text': app.input('plunk-prompt', '')},
            'on': {'input': (event) => app.onInput(event.target)}
        },

        // The prompt
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {'text': 'Then copy its prompt, and paste it into a chat with the model:'}},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            buttonElements('Copy Prompt', 'button button-primary', () => app.onPrompt(false)),
            buttonElements('Copy Full Prompt', 'button', () => app.onPrompt(true))
        ]},
        {'html': 'p', 'attr': {'class': 'written'}, 'elem': {
            'text': '"Copy Prompt" is for a model that can read the web - its prompt says where the song-writing skill is ' +
                `published (${siteURL}${skillFile}). "Copy Full Prompt" has all of the skill, for a model that can't.`
        }},

        // The model's reply
        {'html': 'p', 'attr': {'class': 'text'}, 'elem': {
            'text': `The model writes ${isSong ? 'a song' : 'an album'} file - a file to download, if it can make one, or its ` +
                'reply. Copy it and "Paste and Load" - or download it, and "Load File":'
        }},
        {'html': 'div', 'attr': {'class': 'row'}, 'elem': [
            buttonElements('Paste and Load', 'button button-primary', () => app.onPaste()),
            ...loadElements(app, 'Load File')
        ]},

        // The clipboard can't be read - the reply is pasted by hand
        ...(paste ? [
            {
                'html': 'textarea',
                'attr': {
                    'id': 'plunk-reply', 'class': 'input input-wide', 'rows': '6', 'placeholder': "Paste the model's reply here",
                    'aria-label': "The model's reply", 'spellcheck': 'false'
                },
                'elem': {'text': app.input('plunk-reply', '')},
                'on': {'input': (event) => app.onInput(event.target)}
            },
            {'html': 'div', 'attr': {'class': 'row'}, 'elem': buttonElements('Load', 'button button-primary', () => app.onPasted())}
        ] : [])
    ];
}

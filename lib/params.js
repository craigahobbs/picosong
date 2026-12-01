// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/params */

import {schemaParse, schemaValidate, urlDecodeQueryString, urlEncodeQueryString} from '../bare-script/lib/include.js';


/**
 * The application's URL parameters - the view is the URL's, so a view can be loaded again, gone back to, and
 * bookmarked
 */
export const paramsTypes = schemaParse(`\
# The Plunk application's URL parameters
struct PlunkParams

    # The view - the library, if there is none
    optional View view

    # The index of the album view's album, or of the album that the create view changes
    optional int(>= 0) album

    # The index of the song whose details the album view shows, or of the song that the create view changes
    optional int(>= 0) song

    # How the create view changes its song or album - it's changed, if there is none
    optional Mode mode

    # The ID of the view's header to show (e.g. a model type's, in the documentation)
    optional string(len > 0, len <= 100) header

# A view
enum View
    library
    album
    create
    models
    sounds
    docs

# How the create view changes a song or an album
enum Mode
    regenerate
    duplicate
    artwork
    continue
`);


/**
 * Get the URL of a view
 *
 * @param {Object} params - The view's URL parameters
 * @returns {string}
 */
export function paramsHref(params) {
    return `#${urlEncodeQueryString(params)}`;
}


/**
 * Parse a URL's hash - its parameters
 *
 * @param {string} hash - The URL's hash (e.g. "#view=album&album=1")
 * @returns {Object} The URL's parameters - there are none if they aren't the application's
 */
export function paramsParse(hash) {
    try {
        return schemaValidate(paramsTypes, 'PlunkParams', urlDecodeQueryString(hash.slice(1)));
    } catch {
        return {};
    }
}

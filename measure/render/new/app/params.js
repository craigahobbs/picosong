// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/params */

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

    # The index of the album view's album
    optional int(>= 0) album

    # The index of the song whose details the album view shows
    optional int(>= 0) song

    # The index of the Plunk Original whose Song Markdown the originals view shows
    optional int(>= 0) original

    # The layout of the library's albums, or of the originals - the albums' cards, or their details (each album's notes
    # and its songs)
    optional Layout layout

    # The order of the library's albums, or of the originals - by title, ascending (the default) or descending
    optional Sort sort

    # The ID of the genre family whose albums the library or the originals show (e.g. "jazz" - see app/genres.js)
    optional string(len > 0, len <= 50) genre

    # The ID of the view's header to show (e.g. a model type's, in the documentation)
    optional string(len > 0, len <= 100) header

    # The URL of an album's file to load - an album's share link. It's added to the library (if the library has no
    # album of its URL), and its album's view is shown.
    optional string(len > 0, len <= 1000) url

# A layout of albums
enum Layout
    cards
    details

# An order of albums
enum Sort
    asc
    desc

# A view
enum View
    library
    playing
    album
    originals
    create
    sounds
    docs
    voicing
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

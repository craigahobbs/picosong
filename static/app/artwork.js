// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/artwork */


/**
 * Get a color's CSS text (e.g. "#1e90ff")
 *
 * @param {Object} color - The color model
 * @returns {string}
 */
export function colorCSS(color) {
    return `#${[color.red, color.green, color.blue].map((component) => (256 + component).toString(16).slice(1)).join('')}`;
}


// The colors of the artwork of an album that has none - a record, on a sleeve - each the sleeve's color and the
// record's label's color
const artworkDefaults = [
    [{'red': 233, 'green': 226, 'blue': 208}, {'red': 200, 'green': 85, 'blue': 61}],
    [{'red': 219, 'green': 230, 'blue': 223}, {'red': 47, 'green': 125, 'blue': 107}],
    [{'red': 221, 'green': 227, 'blue': 240}, {'red': 61, 'green': 90, 'blue': 153}],
    [{'red': 239, 'green': 223, 'blue': 230}, {'red': 162, 'green': 59, 'blue': 114}],
    [{'red': 241, 'green': 232, 'blue': 207}, {'red': 185, 'green': 121, 'blue': 31}],
    [{'red': 219, 'green': 232, 'blue': 238}, {'red': 31, 'green': 122, 'blue': 156}]
];


// The colors of a record, and of its grooves
const vinyl = {'red': 23, 'green': 25, 'blue': 30};
const groove = {'red': 42, 'green': 45, 'blue': 53};


// The size of an artwork's image, in pixels
const imageSize = 512;


/**
 * Get an album's artwork - the album's, or a record on a sleeve whose colors are from the album's title
 *
 * @param {Object} album - The album model
 * @returns {Object} The artwork model
 */
export function albumArtwork(album) {
    if ('artwork' in album) {
        return album.artwork;
    }
    const code = [...album.title].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const [sleeve, label] = artworkDefaults[code % artworkDefaults.length];
    return {
        'background': sleeve,
        'shapes': [
            {'circle': {'color': vinyl, 'x': 50, 'y': 50, 'radius': 40}},
            {'circle': {'color': groove, 'x': 50, 'y': 50, 'radius': 31}},
            {'circle': {'color': vinyl, 'x': 50, 'y': 50, 'radius': 29}},
            {'circle': {'color': groove, 'x': 50, 'y': 50, 'radius': 22}},
            {'circle': {'color': vinyl, 'x': 50, 'y': 50, 'radius': 20}},
            {'circle': {'color': label, 'x': 50, 'y': 50, 'radius': 14}},
            {'circle': {'color': sleeve, 'x': 50, 'y': 50, 'radius': 2.5}}
        ]
    };
}


/**
 * Get a song's artwork - the song's, or its album's
 *
 * @param {Object} song - The song model
 * @param {Object} album - The song's album's model
 * @returns {Object} The artwork model
 */
export function songArtwork(song, album) {
    return 'artwork' in song ? song.artwork : albumArtwork(album);
}


/**
 * Create an artwork's element model - an SVG picture
 *
 * @param {Object} artwork - The artwork model
 * @param {?string} [className = null] - The picture's class name
 * @returns {Object}
 */
export function artworkElements(artwork, className = null) {
    const shapes = [{'svg': 'rect', 'attr': {'x': '0', 'y': '0', 'width': '100', 'height': '100', 'fill': colorCSS(artwork.background)}}];
    for (const shape of artwork.shapes) {
        const [[type, values]] = Object.entries(shape);
        const color = colorCSS(values.color);
        const opacity = String(values.opacity ?? 1);
        let attr;
        if (type === 'circle') {
            attr = {'fill': color, 'fill-opacity': opacity, 'cx': String(values.x), 'cy': String(values.y), 'r': String(values.radius)};
        } else if (type === 'rect') {
            attr = {
                'fill': color, 'fill-opacity': opacity, 'x': String(values.x), 'y': String(values.y),
                'width': String(values.width), 'height': String(values.height)
            };
        } else if (type === 'line') {
            attr = {
                'x1': String(values.x1), 'y1': String(values.y1), 'x2': String(values.x2), 'y2': String(values.y2),
                'stroke': color, 'stroke-width': String(values.width), 'stroke-linecap': 'round', 'stroke-opacity': opacity
            };
        } else {
            attr = {'fill': color, 'fill-opacity': opacity, 'points': values.points.map((point) => `${point.x} ${point.y}`).join(' ')};
        }
        shapes.push({'svg': type, attr});
    }
    return {
        'svg': 'svg',
        'attr': {'viewBox': '0 0 100 100', 'role': 'img', 'aria-label': 'Artwork', 'class': className},
        'elem': shapes
    };
}


/**
 * Get an artwork's SVG text
 *
 * @param {Object} artwork - The artwork model
 * @returns {string}
 */
export function artworkSVG(artwork) {
    const shapes = artworkElements(artwork).elem.map((shape) => {
        const attrs = Object.entries(shape.attr).map(([name, value]) => `${name}="${value}"`);
        return `<${shape.svg} ${attrs.join(' ')}/>`;
    });
    const size = `width="${imageSize}" height="${imageSize}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${size}>${shapes.join('')}</svg>`;
}


/**
 * Make an artwork an image - the operating system's media controls show an image, not an SVG picture
 *
 * @param {Window} window - The window - its document and its Image class
 * @param {Object} artwork - The artwork model
 * @returns {Promise<?string>} The promise of the image's URL (a PNG data URL) - null if the image can't be made
 */
export function artworkImage(window, artwork) {
    return new Promise((resolve) => {
        const image = new window.Image();
        image.onload = () => {
            const canvas = window.document.createElement('canvas');
            canvas.width = imageSize;
            canvas.height = imageSize;
            const context = canvas.getContext('2d');
            if (context === null) {
                resolve(null);
                return;
            }
            context.drawImage(image, 0, 0, imageSize, imageSize);
            resolve(canvas.toDataURL('image/png'));
        };
        image.onerror = () => resolve(null);
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artworkSVG(artwork))}`;
    });
}

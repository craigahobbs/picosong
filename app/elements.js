// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module app/elements */


// The SVG namespace
const svgNamespace = 'http://www.w3.org/2000/svg';


/**
 * An element model - what's rendered. It's an HTML element (its "html" tag), an SVG element (its "svg" tag), or text
 * (its "text"). An element has its attributes ("attr" - an attribute whose value is null isn't set), its event
 * handlers ("on" - by event type), and its children ("elem" - an element model, or an array of them). A null element
 * model renders nothing, and an array of element models renders each.
 *
 * @typedef {?(Object|Array)} ElementModel
 */


/**
 * Render element models - they replace an element's children
 *
 * @param {Element} parent - The parent element
 * @param {module:app/elements~ElementModel} elements - The element models
 */
export function renderElements(parent, elements) {
    parent.replaceChildren(...createElements(parent.ownerDocument, elements));
}


// Create the nodes of element models
function createElements(document, elements) {
    if (elements === null) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((element) => createElements(document, element));
    } else if ('text' in elements) {
        return [document.createTextNode(elements.text)];
    }
    const node = 'svg' in elements ? document.createElementNS(svgNamespace, elements.svg) : document.createElement(elements.html);
    for (const [name, value] of Object.entries(elements.attr ?? {})) {
        if (value !== null) {
            node.setAttribute(name, value);
        }
    }
    for (const [eventType, handler] of Object.entries(elements.on ?? {})) {
        node.addEventListener(eventType, handler);
    }
    node.append(...createElements(document, elements.elem ?? null));
    return [node];
}


/**
 * Create a button element model
 *
 * @param {string} text - The button's text
 * @param {string} className - The button's class name
 * @param {function} onClick - The button's click handler
 * @param {?Object} [attr = null] - The button's other attributes
 * @returns {Object}
 */
export function buttonElements(text, className, onClick, attr = null) {
    return {
        'html': 'button',
        'attr': {'type': 'button', 'class': className, ...attr},
        'elem': {'text': text},
        'on': {'click': onClick}
    };
}


/**
 * Create a link element model
 *
 * @param {string} text - The link's text
 * @param {string} className - The link's class name
 * @param {string} href - The link's URL
 * @param {?Object} [attr = null] - The link's other attributes
 * @returns {Object}
 */
export function linkElements(text, className, href, attr = null) {
    return {'html': 'a', 'attr': {'class': className, href, ...attr}, 'elem': {'text': text}};
}


/**
 * Find the element models that have an attribute value, in render order - for unit tests
 *
 * @param {module:app/elements~ElementModel} elements - The element models
 * @param {string} name - The attribute's name
 * @param {string} value - The attribute's value
 * @returns {Object[]}
 */
export function findElements(elements, name, value) {
    if (elements === null) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((element) => findElements(element, name, value));
    } else if ('text' in elements) {
        return [];
    }
    return [...(elements.attr?.[name] === value ? [elements] : []), ...findElements(elements.elem ?? null, name, value)];
}


/**
 * Get the text of element models - their text nodes' text, in render order
 *
 * @param {module:app/elements~ElementModel} elements - The element models
 * @returns {string}
 */
export function elementsText(elements) {
    if (elements === null) {
        return '';
    } else if (Array.isArray(elements)) {
        return elements.map((element) => elementsText(element)).join('');
    } else if ('text' in elements) {
        return elements.text;
    }
    return elementsText(elements.elem ?? null);
}

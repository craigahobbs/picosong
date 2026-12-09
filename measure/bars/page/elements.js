// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The element model renderer - the Plunk application's, which the voicing page was a view of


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
 * @param {ElementModel} elements - The element models
 */
export function renderElements(parent, elements) {
    parent.replaceChildren(...createNodes(parent.ownerDocument, elements));
}


// Create the nodes of element models
function createNodes(document, elements) {
    if (elements === null) {
        return [];
    } else if (Array.isArray(elements)) {
        return elements.flatMap((element) => createNodes(document, element));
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
    node.append(...createNodes(document, elements.elem ?? null));
    return [node];
}


/**
 * Create a button element model
 *
 * @param {string} text - The button's text
 * @param {string} className - The button's class name
 * @param {function} onClick - The button's click handler
 * @returns {Object}
 */
export function buttonElements(text, className, onClick) {
    return {
        'html': 'button',
        'attr': {'type': 'button', 'class': className},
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
 * @returns {Object}
 */
export function linkElements(text, className, href) {
    return {'html': 'a', 'attr': {'class': className, href}, 'elem': {'text': text}};
}


// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// A mock document - what the measuring pages use of one


// An element of the mock document - what the page's rendering, and its events, use of one
class MockElement {
    constructor(ownerDocument, tagName) {
        this.ownerDocument = ownerDocument;
        this.tagName = tagName;
        this.attributes = {};
        this.listeners = {};
        this.children = [];
    }

    setAttribute(name, value) {
        this.attributes[name] = value;
    }

    addEventListener(eventType, listener) {
        this.listeners[eventType] = listener;
    }

    append(...children) {
        this.children.push(...children);
    }

    replaceChildren(...children) {
        this.children = children;
    }

    get textContent() {
        return this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join('');
    }

    set textContent(text) {
        this.children = [text];
    }

    // The elements within the element, in order
    get elements() {
        return this.children.filter((child) => typeof child !== 'string').flatMap((child) => [child, ...child.elements]);
    }
}


// Create a mock document - its page's element, and the functions that a test finds its elements with
export function mockDocument() {
    const document = {
        'createElement': (tagName) => new MockElement(document, tagName),
        'createTextNode': (text) => text,
        'getElementById': (id) => document.page.elements.find((element) => element.attributes.id === id) ?? null,
        'byClass': (name) => document.page.elements.filter((element) => element.attributes.class?.split(' ').includes(name)),
        'byTag': (tagName) => document.page.elements.filter((element) => element.tagName === tagName)
    };
    document.page = document.createElement('div');
    return document;
}

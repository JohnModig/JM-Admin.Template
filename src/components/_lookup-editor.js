/*---------------------------------------------------------------------------*\

    Lookup editor

    Enhanced user interface for searching, displaying and selecting data from 
    an API.

    Features:

    - Get data from an API. 
    - Bind selected result to a form field.
    - Display related data instead of the selected value.
    - Display the search result in a Data table component.
    - The data table can be created via template or automatically.
    - Show related links and context menu.
    - Has keyboard navigation.
    - Supports autoload.
    - Supports callback functions.
    - Supports dialog component.
    - Supports change component.
    - Supports validation component.
    - Supports grouped search results (nested arrays).
    - The elements are in sync; if the form field is updated, the displayed related data will be updated accordingly.
    - Can be used for single or multiple selection.
    - Supported input elements for single selection: <input type="text">, <input type="hidden">
    - Supported input elements for multiple selection: <select multiple>
    - Support for globalization (change language)

\*---------------------------------------------------------------------------*/

const lookupEditor = function (config) {

    // The input element associated with the component
    this.input = null;

    // The UI (generated)
    this.UI = {
        elements: {
            // The text input element that holds the value
            text: null,
            // The details element that holds the context menu
            details: null,
            // The search input element
            search: null,
            // The section for the search result
            searchResult: null,
            // The dialog element for the search
            dialog: null
        },
        text: {
            title: 'Select',
            search: 'Search',
            noResult: 'No result',
            select: 'Select',
            clear: 'Clear',
            empty: ''
        },
        events: {
            onChange: null
        },
        // Functions and variable for selecting data
        select: {
            // Select to multiple (<select multiple>)
            toMultiple: false,
            // Select data to the input element
            toInput: (obj) => {
                if (this.UI.select.toMultiple) {
                    if (!obj.value && !obj.text) {
                        return;
                    }
                    // Add an <option> element with the value and text to the <select multiple> element
                    this.input.add(new Option(obj.text, obj.value, true, true));
                    // Fire event for validation
                    this.input.dispatchEvent(new Event('change'));
                }
                else {
                    if (!obj.value) {
                        // Clear the value of the input element
                        this.input.value = '';
                    }
                    else {
                        // Set the value of the input element
                        this.input.value = obj.value;
                    }
                    if (!obj.text) {
                        // Clear the text attribute of the input element
                        this.input.dataset.text = '';
                    }
                    else {
                        // Set the text attribute of the input element
                        this.input.dataset.text = obj.text;
                    }
                    // Fire event for validation
                    this.input.dispatchEvent(new Event('input'));
                }              
            },
            // Select data from the input element to the text element
            fromInputToText: () => {
                if (this.UI.select.toMultiple) {
                    // Clear the Html of the text element
                    this.UI.elements.text.innerHTML = '';
                    if (this.input.options.length > 0) {
                        // Loop through the options of the <select multiple> element
                        [...this.input.options].forEach((opt) => {
                            if (opt.selected) {
                                // Create a tag for the selected option
                                const tag = document.createElement('a');
                                tag.href = '#';
                                tag.className = 'tag';
                                tag.textContent = opt.text;
                                this.UI.elements.text.appendChild(tag);
                                // Add a click event to the tag to remove the option from the <select multiple> element
                                tag.addEventListener('click', (e) => {
                                    // Remove the option from the <select multiple> element
                                    // The text element will be updated automatically by the MutationObserver
                                    opt.remove();
                                    e.preventDefault();
                                    // Fire onChange event
                                    this.input.dispatchEvent(new Event('change'));
                                });
                            }
                        });
                    }
                }
                else {
                    if (!this.input.dataset.text) {
                        // Clear the value of the text element
                        this.UI.elements.text.value = '';
                    }
                    else {
                        // Set the value of the text element to the text attribute of the input element
                        this.UI.elements.text.value = this.input.dataset.text;
                    }
                }
            }
        }
    }

    // Query function: Get the text to search the API for
    this.query = () => {
        return this.UI.elements.search.value;
    };

    // API (data to populate the calendar with)
    this.API = {
        url: '',
        parameters: {
            q: (component) => component.query()
        },
        parse: (record) => ({
            value: Object.values(record).length > 0 ? Object.values(record)[0] : '',
            text: Object.values(record).length > 1 ? Object.values(record)[1] : ''
        }),
        renameParameter: (oldKey, newKey) => {
            if (!oldKey || !newKey) {
                retrn;
            }
            delete Object.assign(this.API.parameters, { [newKey]: this.API.parameters[oldKey] })[oldKey];
        },
        getData: async (config) => {

            // This function is used to get data from the API and display it in the dialog.
            // It can be called in two ways:
            // 1. Without a config object - used for searching the API - the result gets overwritten for each request
            // 2. With a config object - used for autoloading the API - the restult gets appended (not overwritten)

            // Shared variables
            const isSearch = !(typeof config === 'object');
            let url, resultPlaceholder, template;

            // Validation and assignment of shared variables
            if (isSearch) {
                
                // Use the API properties (not config)

                // Url
                if (!this.API.url) {
                    return;
                }
                url = this.API.url.startsWith('http') ? new URL(this.API.url) : new URL(this.API.url, window.location.origin);

                // Add parameters
                for (const [key, value] of Object.entries(this.API.parameters)) {
                    if (typeof (value) === 'function') {
                        url.searchParams.set(key, value(this));
                    }
                    else {
                        url.searchParams.set(key, value);
                    }
                }

                // Result placeholder
                resultPlaceholder = this.UI.elements.searchResult;

                // Check query length
                if (!this.query()) {
                    resultPlaceholder.innerHTML = '';
                    return;
                }

                // Template
                template = this.API.template;
                
            }
            else {
                // Get API properties from config
                // Used for autoload

                // Url
                if (!config.url) {
                    return;
                }
                url = config.url.startsWith('http') ? new URL(config.url) : new URL(config.url, window.location.origin);

                // Result placeholder
                resultPlaceholder = document.createElement('section');
                this.UI.elements.searchResult.insertAdjacentElement('afterend', resultPlaceholder);

                // Template
                template = typeof config.template === 'object' && config.template.headings && config.template.items ? config.template : this.API.template;
            }

            // Show loader
            const loader = isSearch ? document.createElement('a') : document.createElement('p');
            loader.className = 'loading';
            if (isSearch) {
                // Check if old loader exists and remove it
                const oldLoader = this.UI.elements.search.parentElement.querySelector('a.loading');
                if (oldLoader) {
                    oldLoader.remove();
                }
                // Append new loader
                this.UI.elements.search.parentElement.append(loader);
            }
            else {
                loader.style.margin = 'var(--margin-paragraph-bottom) 0 0 0';
                resultPlaceholder.append(loader);
            }

            // Get the data from the API
            try {
                const response = await fetch(url);
                if (!response.ok) {
                    throw new Error(`Failed to load data from API. Response status: ${response.status}`);
                }
                this.API.data = await response.json();
                if (this.API.data.length < 1) {
                    if (isSearch) {
                        resultPlaceholder.innerHTML = `<p class="thin icon-do_not_disturb_on" style="margin: var(--margin-paragraph-bottom) 0 0 0;">${this.UI.text.noResult}</p>`;
                    }
                    else if (resultPlaceholder) {
                        resultPlaceholder.remove();
                    }
                }
                else {
                    let html = '';
                    // Group 
                    let parseGroup;
                    if (isSearch && typeof this.API.group === 'function') {
                        parseGroup = this.API.group;
                    }
                    else if (!isSearch && typeof config.group === 'function') {
                        parseGroup = config.group;
                    }
                    if (parseGroup) {
                        this.API.data.forEach((obj) => {
                            const group = parseGroup(obj);
                            let groupHtml = '';
                            // Headings
                            if (Object.keys(group.records[0]).length > 1) {
                                const headingsHtml = template.headings(group.records[0]);
                                if (headingsHtml) {
                                    groupHtml += `<div class="item headings small">${headingsHtml}</div>`;
                                }
                            }
                            // Records
                            group.records.forEach((obj) => {
                                groupHtml += `<div class="item">${template.items(obj)}</div>`;
                            });
                            // Wrapper
                            if (groupHtml.length > 0) {
                                if (group.text) {
                                    groupHtml = `<div class="data" style="margin: var(--margin-paragraph-bottom) 0 0 0;"><header><h5>${group.text}</h5></header>${groupHtml}</div >`;
                                }
                                else {
                                    groupHtml = `<div class="data" style="margin: var(--margin-paragraph-bottom) 0 0 0;">${groupHtml}</div >`;
                                }
                                html += groupHtml;
                            }
                        });
                    }
                    else {
                        // Headings
                        if (Object.keys(this.API.data[0]).length > 1) {
                            const headingsHtml = template.headings(this.API.data[0]);
                            if (headingsHtml) {
                                html += `<div class="item headings small">${headingsHtml}</div>`;
                            }
                        }
                        // Records
                        this.API.data.forEach((obj) => {
                            html += `<div class="item">${template.items(obj)}</div>`;
                        });
                        // Header
                        const headerHtml = isSearch === false && typeof config.header === 'string' ? `<header><h5>${config.header}</h5></header>` : ''; 
                        // Wrapper
                        if (html.length > 0) {
                            html = `<div class="data" style="margin: var(--margin-paragraph-bottom) 0 0 0;">${headerHtml}${html}</div>`;
                        }
                    }
                    // Show Html
                    resultPlaceholder.innerHTML = html;
                    // Add attribute: Columns
                    resultPlaceholder.querySelectorAll('div.data').forEach((el) => {
                        const columns = el.querySelectorAll('div.item:first-of-type>div').length;
                        el.style.setProperty('--columns', columns);
                    });
                    // Events
                    // Flatten the data array if grouped
                    const dataArray = parseGroup ? this.API.data.flatMap((e) => parseGroup(e).records) : this.API.data;
                    resultPlaceholder.querySelectorAll('div.item:not(.headings)').forEach((item, i) => {
                        if (item.firstElementChild) {
                            item.firstElementChild.setAttribute('tabindex', '0');
                            item.firstElementChild.addEventListener('keydown', (e) => {
                                if (e.key === 'Enter') {
                                    e.currentTarget.dispatchEvent(new Event('click'));
                                    this.UI.elements.text.focus();
                                }
                                else if (e.key === 'ArrowDown' && e.shiftKey === false) {
                                    let el = e.currentTarget.parentElement.nextElementSibling;
                                    let div = el ? el.querySelector('div[tabindex]') : null;
                                    if (el && div) {
                                        div.focus();
                                    }
                                    else {
                                        const dataTables = e.currentTarget.closest('dialog').querySelectorAll('div.data');
                                        const dataTable = e.currentTarget.closest('div.data');
                                        const i = [...dataTables].indexOf(dataTable);
                                        if (i < (dataTables.length - 1)) {
                                            div = dataTables[i + 1].querySelector('div.item > div[tabindex]');
                                        }
                                        if (div) {
                                            div.focus();
                                        }
                                    }
                                    e.preventDefault();
                                }
                                else if (e.key === 'ArrowUp' && e.shiftKey === false) {
                                    let el = e.currentTarget.parentElement.previousElementSibling;
                                    let div = el ? el.querySelector('div[tabindex]') : null;
                                    if (el && div) {
                                        div.focus();
                                    }
                                    else {
                                        const dataTables = e.currentTarget.closest('dialog').querySelectorAll('div.data');
                                        const dataTable = e.currentTarget.closest('div.data');
                                        const i = [...dataTables].indexOf(dataTable);
                                        if (i > 0 ) {
                                            div = dataTables[i - 1].querySelector('div.item:last-of-type > div[tabindex]');
                                        }
                                        if (div) {
                                            div.focus();
                                        }
                                        else {
                                            this.UI.elements.search.focus();
                                        }
                                    }
                                    e.preventDefault();
                                }
                            });
                        }
                        for (let j = 0; j < item.children.length; j++) {
                            item.children[j].addEventListener('click', (e) => {
                                const obj = this.API.parse(dataArray[i]);
                                if (!obj) {
                                    throw new Error(`The parse function did not return an object.`);
                                }
                                // Select the data to the input element
                                this.UI.select.toInput(obj);
                                // Close the dialog
                                this.UI.elements.dialog.close();
                                // Fire onChange event
                                if (this.UI.events.onChange) {
                                    this.UI.events.onChange(this, dataArray[i]);
                                }
                                // Clear data
                                if (isSearch) {
                                    this.API.clear();
                                }
                            });
                        }
                    });
                }
            } catch (error) {
                // Remove loader
                if (loader) {
                    loader.remove();    
                }
                // Show error message
                if (isSearch && resultPlaceholder) {
                    resultPlaceholder.innerHTML = `<p class="thin icon-error" style="margin: var(--margin-paragraph-bottom) 0 0 0;">Error</p>`;
                }
                else if (resultPlaceholder) {
                    resultPlaceholder.remove();
                }
                console.error(error.message);
            }
            // Remove loader
            loader.remove();
        },
        template: {
            headings: (obj) => {
                let html = '';
                Object.keys(obj).forEach((key) => {
                    html += `<div>${key}</div>`;
                });
                return html;
            },
            items: (obj) => {
                let html = '';
                Object.values(obj).forEach((val) => {
                    html += `<div>${val}</div>`;
                });
                return html;
            }
        },
        data: null,
        clear: () => {
            this.UI.elements.search.value = '';
            this.UI.elements.searchResult.innerHTML = '';
            this.API.data = null;
        }
    };

    // Create UI
    this.createUI = () => {

        // Create the dialog
        this.UI.elements.dialog = document.createElement('dialog');
        this.UI.elements.dialog.className = 'lookup-editor';
        this.UI.elements.dialog.id = `${this.input.id ? this.input.id : this.input.name}__dialog`;
        this.UI.elements.dialog.innerHTML = `<h3>${this.UI.text.title}</h3><p class="no-margin-bottom"><label class="icon-search"><input type="search" placeholder="${this.UI.text.search}" class="full-width" style="min-width:30ch;"></label></p><section></section>`;
        this.UI.elements.search = this.UI.elements.dialog.querySelector('input');
        this.UI.elements.searchResult = this.UI.elements.dialog.querySelector('section');
        document.body.append(this.UI.elements.dialog);
        if (typeof dialog === 'object') {
            dialog.other.prepare(this.UI.elements.dialog);
        }
        this.UI.elements.search.addEventListener('input', () => this.API.getData());
        this.UI.elements.search.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' && e.shiftKey === false) {
                const el = e.currentTarget.closest('dialog').querySelector('div[tabindex]');
                if (el) {
                    el.focus();
                }
            }
        });
        // Create the text element
        // First, check if the input element is a <select multiple> element
        this.UI.select.toMultiple = this.input.matches('select[multiple]');
        // Then create the text element based on the input element type
        if (this.UI.select.toMultiple) {
            this.UI.elements.text = document.createElement('span');
            this.UI.elements.text.className = 'lookup-editor';
            this.UI.elements.text.setAttribute('tabindex', '0');
        }
        else {
            this.UI.elements.text = document.createElement('input');
            this.UI.elements.text.type = 'text';
            this.UI.elements.text.setAttribute('readonly', '');
        }
        // Placeholder attribute for the text element
        this.UI.elements.text.setAttribute('placeholder', this.UI.text.empty);
        // Copy classes from the input element to the text element
        this.input.classList.forEach((className) => {
            this.UI.elements.text.classList.add(className);
        });
        // Set the initial value of the text element from the input element
        this.UI.select.fromInputToText();

        // Observe changes in the input element
        // This is used to:
        // 1. Sync the data between the input element and the text element
        // 2. Sync the classes between the input element and the text element - e.g. for validation
        const inputObserver = (mutationList, observer) => {
            for (const mutation of mutationList) {
                if (mutation.type === "childList" && this.UI.select.toMultiple) {
                    // Copy the selected options from the <select multiple> element to the text element
                    this.UI.select.fromInputToText();
                }
                else if (mutation.type === "attributes" && this.UI.select.toMultiple === false && mutation.attributeName === "data-text") {
                    // Copy the text attribute from the input element to the text element
                    this.UI.select.fromInputToText();
                }
                else if (mutation.type === "attributes" && mutation.attributeName === "class") {
                    // Update the class of the text element based on the input element's class
                    this.UI.elements.text.className = this.UI.select.toMultiple ? 'lookup-editor' : '';
                    this.input.classList.forEach((className) => {
                        if (className === 'hidden') {
                            return;
                        }
                        this.UI.elements.text.classList.add(className);
                    });
                }
            }
        };
        const inputMutationObserver = new MutationObserver(inputObserver);
        inputMutationObserver.observe(this.input, { childList: true, attributes: true });

        // Grouped links (context menu)
        this.UI.elements.details = document.createElement('details');
        this.UI.elements.details.innerHTML = `<summary></summary><nav><a href="#" class="icon-search" data-dialog="#${this.UI.elements.dialog.id}">${this.UI.text.select}</a><a href="#" class="icon-delete">${this.UI.text.clear}</a></nav>`;
        // Link: Search (open dialog)
        if (typeof dialog === 'object') {
            this.UI.elements.details.querySelector('a.icon-search').addEventListener('click', (e) => {
                this.API.clear();
                dialog.open.fromAttribute(e.target, e.detail === 0);
                this.UI.elements.details.open = false;
                this.UI.elements.search.focus();
                e.preventDefault();
            });
        }
        else {
            this.UI.elements.details.querySelector('a.icon-search').addEventListener('click', function (e) {
                this.API.clear();
                dialog.showModal();
                this.UI.elements.details.open = false;
                this.UI.elements.search.focus();
                e.preventDefault();
            });
        }
        // Link: Clear
        this.UI.elements.details.querySelector('a.icon-delete').addEventListener('click', (e) => {
            // Clear the value of the input element
            if (this.UI.select.toMultiple) {
                // Remove all options
                [...this.input.options].forEach((el) => el.remove());
                // Fire change event on the hidden input element
                this.input.dispatchEvent(new Event('change'));
            }
            else {
                // Remove the value of the input element
                this.input.value = '';
                // Remove the text attribute of the input element
                this.input.dataset.text = '';
                // Fire input event on the hidden input element
                this.input.dispatchEvent(new Event('input'));
            }
            // Close the details element
            this.UI.elements.details.open = false;
            // Focus the text element
            this.UI.elements.text.focus();
            // Fire onChange event
            if (this.UI.events.onChange) {
                this.UI.events.onChange(this, null);
            }
            e.preventDefault();
        });
        // Keyboard navigation
        const summary = this.UI.elements.details.querySelector('summary');
        this.UI.elements.text.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' && e.shiftKey === false) {
                summary.focus();
            }
            else if (e.key.length === 1) {
                // Key is a character, open the dialog and focus the search input
                this.UI.elements.details.querySelector('a.icon-search').dispatchEvent(new Event('click'));
            }
        });
        if (summary) {
            summary.addEventListener('keydown', (e) => {
                switch (e.key) {
                    case 'ArrowDown':
                        this.UI.elements.details.open = true;
                        const el = this.UI.elements.details.querySelector('a');
                        if (el) {
                            el.focus();
                        }
                        e.preventDefault();
                        break;
                    case 'ArrowLeft':
                        this.UI.elements.details.open = false;
                        this.UI.elements.text.focus();
                        e.preventDefault();
                        break;
                }
            });
        }
        const links = this.UI.elements.details.querySelectorAll('a');
        const linkOnKeydown = (e) => {
            const links = this.UI.elements.details.querySelectorAll('a');
            const index = [...links].indexOf(e.target);
            switch (e.key) {
                case 'ArrowDown':
                    if (index >= (links.length - 1)) {
                        return;
                    }
                    links[index + 1].focus();
                    e.preventDefault();
                    break;
                case 'ArrowUp':
                    if (index === 0 && summary) {
                        summary.focus();
                        this.UI.elements.details.open = false;
                        e.preventDefault();
                    }
                    else if (index <= 0) {
                        return;
                    }
                    else {
                        links[index - 1].focus();
                        e.preventDefault();
                    }
                    break;
            }
        };
        links.forEach((link) => {
            link.addEventListener('keydown', linkOnKeydown);
        });
        // Observe changes in the context menu, add keyboard navigation to new links
        const detailsObserver = (mutationList, observer) => {
            for (const mutation of mutationList) {
                for (const node of mutation.addedNodes) {
                    if (node.matches('a')) {
                        node.addEventListener('keydown', linkOnKeydown);
                    }
                }
            }
        };
        const detailsMutationObserver = new MutationObserver(detailsObserver);
        detailsMutationObserver.observe(this.UI.elements.details.querySelector('nav'), { childList: true });

        // Placement
        const parent = this.input.parentElement;
        if (parent.matches('label')) {
            parent.append(this.UI.elements.text);
            parent.insertAdjacentElement('afterend', this.UI.elements.details);
        }
        else {
            const label = document.createElement('label');
            label.append(this.UI.elements.text);
            this.input.insertAdjacentElement('afterend', label);
            label.insertAdjacentElement('afterend', this.UI.elements.details);
        }

        // Hide the input element
        this.input.classList.add('hidden');
        this.input.setAttribute('tabindex', '-1');
    };

    // Constructor function
    this.constructor = (configuration) => {
        // Validate configuration
        if (!configuration) {
            console.error('Lookup editor error: 🚩 No configuration.');
            return;
        }
        // Input element
        if (typeof (configuration.input) === 'string') {
            this.input = document.querySelector(configuration.input);
        }
        else if (typeof (configuration.input) === 'object') {
            this.input = configuration.input;
        }
        if (!this.input) {
            console.error('Lookup editor error: 🚩 Input element is not configured correctly.');
            return;
        }
        else if (!this.input.matches('input[type="text"],input[type="search"],input[type="hidden"],select[multiple]')) {
            console.error('Lookup editor error: 🚩 Input element must be an <input type="text">, <input type="search">, <input type="hidden"> or <select multiple> element.');
            return;
        }

        // API
        if (typeof configuration.API === 'object') {
            // Loop through the properties of the configuration API object
            for (const prop in configuration.API) {
                // Validate property type
                if (this.API.hasOwnProperty(prop) && typeof configuration.API[prop] !== typeof this.API[prop]) {
                    // Invalid type
                    console.warn(`Invalid property type: API.${prop} (is "${typeof configuration.API[prop]}", but should be "${typeof this.API[prop]}")`);
                }
                else {
                    // Assign the properties to the component API object
                    this.API[prop] = configuration.API[prop];
                }
            }
        }

        // Globalization (any language)
        if (typeof (configuration.text) === 'object') {
            for (let prop in configuration.text) {
                if (prop in this.UI.text) {
                    this.UI.text[prop] = configuration.text[prop];
                }
            }
        }

        // Callback function: onChange
        if (typeof (configuration.onChange) === 'function') {
            this.UI.events.onChange = configuration.onChange;
        }

        // Create UI
        this.createUI();

        // Autoload
        if (typeof configuration.autoload === 'object') {
            this.API.autoload(configuration.autoload);
        }

        // Callback function: onLoad
        if (typeof configuration.onLoad === 'function') {
            configuration.onLoad(this);
        }

        // Announce ready
        console.log('Lookup editor ready.');
    }

    document.addEventListener("DOMContentLoaded", (event) => {
        this.constructor(config);
    });
};
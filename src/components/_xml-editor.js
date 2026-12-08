/*---------------------------------------------------------------------------*\

    XML editor

    Enchanced user interface for XML code. Handles formatting and converting.

    Features:

    - Generates a user interface for XML code
    - Can be used to create a UI for the following input elements: 
      -- <textarea> (xml can be viewed and edited)
      -- <input type="hidden"> (xml can not be viewed or edited)
    - Support for text formatting:
      -- Via context menues (generated)
      -- Via markdown inspired input
    - Advanced keyboard navigation: Navigate via Arrow keys and Enter key,
      create new rows at current position via Ctrl + Enter and more
    - Re-order nodes via drag-and-drop
    - Configure saving order of nodes (for xml)
    - Configure number of decimals for numeric properties
    - Configure required for numeric properties (0 instead of empty)
    - Configure toggeable hidden input elements
    - Creates help text and dialog
    - Append html content to help dialog
    - Support for component: Dialog
    - Support for component: Change
    - Supported callback functions: Load (onLoad), change (onChange), delete row (onDeleteRow)
    - Fullscreen view function
    - Create layout with merge cells
    - Create data table with key column
    - Style input elements with css classes
    - Supports multiple components
    - Support for globalization (change language)
    - No dependencies

\*---------------------------------------------------------------------------*/

var xmlEditor = function (config) {

    // The input element (usually a <textarea>)
    this.input = null;

    // Nodes; Object with settings for all xml nodes and their properties
    this.nodes = null;

    // The UI (generated)
    this.UI = {

        // The root element (<div>) that is the UI
        element: null,

        // The context menu (<details>) for the UI
        contextMenu: null,

        // The help dialog (<dialog>) for the UI
        helpDialog: null,

        // Text for the UI
        text: {
            Format: 'Format',
            Normal: 'Normal',
            Delete: 'Delete'
        },

        // Properties and methods for the editor
        editor: {

            // Methods for XML
            XML: {
                load: (dispatchEvents) => {
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(this.input.value, "text/xml");
                    const items = xmlDoc.getElementsByTagName(this.nodes.items.name);
                    for (var item of items) {
                        this.UI.editor.events.createRow(item, false, false, dispatchEvents);
                    }
                },
                update: () => {
                    const rows = this.UI.element.querySelectorAll('div.item:not(.headings)');
                    if (rows.length > 0) {
                        var xmlDoc = document.implementation.createDocument(null, this.nodes.root);
                        for (var row of rows) {
                            // Skip row if first cell is empty
                            if (row.querySelector(`[data-node="${this.nodes.items.properties[0].node}"]`).value === '') {
                                continue;
                            }
                            var rowNode = xmlDoc.createElement(this.nodes.items.name);
                            // Nested function for creating xml from a property (needed for sorting)
                            function appendXml(property) {
                                var propertyNode = xmlDoc.createElement(property.node);
                                var input = row.querySelector(`[data-node="${property.node}"]`);
                                // Skip any empty values
                                if (!input || input.value === '') {
                                    return;
                                }
                                // Value
                                var valueElement;
                                if (property.type === 'text') {
                                    valueElement = xmlDoc.createCDATASection(input.value.trim());
                                }
                                else {
                                    valueElement = xmlDoc.createTextNode(input.value.trim());
                                }
                                propertyNode.appendChild(valueElement);
                                // Format
                                let formatNode;
                                if (property.format && input.hasAttribute('data-format')) {
                                    // Validate format
                                    const inputFormat = input.getAttribute('data-format');
                                    if (property.format.options.find(m => m.value === inputFormat)) {
                                        // Set format
                                        // Format as node
                                        if (property.format.node) {
                                            formatNode = xmlDoc.createElement(property.format.node);
                                            formatNode.textContent = inputFormat;
                                        }
                                        // Format as attribute
                                        else if (property.format) {
                                            propertyNode.setAttribute('format', inputFormat);
                                        }
                                    }
                                }
                                // Append
                                rowNode.appendChild(propertyNode);
                                if (formatNode) {
                                    rowNode.appendChild(formatNode);
                                }
                            }
                            // Saving order of nodes (for xml validation)
                            if (this.UI.editor.XML.sortedProperties !== undefined) {
                                for (var property of this.UI.editor.XML.sortedProperties) {
                                    appendXml(property);
                                }
                            }
                            else {
                                for (var property of this.nodes.items.properties) {
                                    appendXml(property);
                                }
                            }
                            xmlDoc.documentElement.appendChild(rowNode);
                        }
                        this.input.value = new XMLSerializer().serializeToString(xmlDoc.documentElement);
                    }
                    else {
                        this.input.value = '';
                    }
                    // Support component: change.js
                    if (typeof Change === 'object') {
                        Change.hasChanged = true;
                    }
                    if (this.input.nodeName === 'TEXTAREA' && this.input.classList.contains('visible')) {
                        this.UI.editor.events.resizeTextArea(this.input);
                    }
                    // Fire callback event
                    if (typeof this.UI.editor.events.onChange === 'function') {
                        this.UI.editor.events.onChange();
                    }
                }
            },

            // Event functions for the editor
            events: {

                // Event: Create row
                createRow: (item, autoPosition, autoFocus, dispatchEvents) => {
                    // Is there already an empty row?
                    var firstCells = this.UI.element.querySelectorAll('div.item>div:first-child');
                    for (var firstCell of firstCells) {
                        var input = firstCell.querySelector('input, textarea, select');
                        if (input && input.value === '') {
                            // Empty row exists
                            var emptyRow = input.closest('div.item');
                            // Does it have focus?
                            if (emptyRow.querySelector('input:focus, textarea:focus, select:focus')) {
                                return;
                            }
                            else {
                                input.closest('div.item').remove();
                                break;
                            }
                        }
                    }
                    // Create new row
                    var row = document.createElement('div');
                    row.className = 'item';
                    for (var property of this.nodes.items.properties) {

                        // Cell
                        let cell = document.createElement('div');

                        // Hidden?
                        if (property.hidden === true) {
                            cell.classList.add('hidden');
                        }

                        // Input type
                        var input;
                        switch (property.type) {
                            case 'number':
                                input = document.createElement('input');
                                cell.classList.add('text-right');
                                input.type = 'number';
                                if (typeof property.decimals === 'number') {
                                    // Specify number of decimals
                                    var formatString = 1 / Math.pow(10, property.decimals).toString();
                                    input.setAttribute('step', formatString);
                                    if (property.decimals === 0) {
                                        input.setAttribute('inputmode', 'numeric');
                                    }
                                    else {
                                        input.setAttribute('inputmode', 'decimal');
                                    }
                                }
                                else {
                                    // Default number of decimals (2)
                                    input.setAttribute('step', '0.01');
                                    input.setAttribute('inputmode', 'decimal');
                                }
                                if (property.required === true) {
                                    input.value = 0;
                                    // Input event: Don't allow empty
                                    input.addEventListener('input', (e) => {
                                        if (e.currentTarget.value === '') {
                                            e.currentTarget.value = 0;
                                        }
                                    });
                                }
                                break;
                            case 'select':
                                input = document.createElement('select');
                                for (var option of property.options) {
                                    if (option.group) {
                                        // Optgroup
                                        var optgroup = document.createElement('optgroup');
                                        optgroup.setAttribute('label', option.group);
                                        for (var groupOption of option.options) {
                                            var groupOptionElement = document.createElement('option');
                                            groupOptionElement.text = groupOption.text;
                                            groupOptionElement.value = groupOption.value;
                                            optgroup.appendChild(groupOptionElement);
                                        }
                                        input.appendChild(optgroup);
                                    }
                                    else {
                                        // Option
                                        var optionElement = document.createElement('option');
                                        optionElement.text = option.text;
                                        optionElement.value = option.value;
                                        input.appendChild(optionElement);
                                    }
                                }
                                break;
                            default:
                                input = document.createElement('textarea');
                                input.setAttribute('rows', '1');
                                // Input event: Resize textarea
                                input.addEventListener('input', (e) => {
                                    this.UI.editor.events.resizeTextArea(e.currentTarget);
                                });
                        }

                        // Placeholder attribute
                        if (property.placeholder) {
                            input.setAttribute('placeholder', property.placeholder);
                        }

                        // Class attribute
                        if (typeof(property.class) === 'string') {
                            input.classList.add(property.class);
                        }
                        else if (typeof (property.class) === 'object') {
                            for (var className of property.class) {
                                input.classList.add(className);
                            }
                        }

                        // Reference node on input element
                        input.setAttribute('data-node', property.node);

                        // Append to row
                        if (property.merge === true && this.nodes.items.properties.indexOf(property) > 0) {
                            // Merge with previous cell
                            cell = row.lastElementChild;
                            cell.classList.add('merge');
                            cell.appendChild(input);
                            // Hidden and merged? Add class to input element
                            if (property.hidden === true) {
                                input.classList.add('hidden');
                            }
                        }
                        else {
                            // Create new cell and append to row
                            cell.appendChild(input);
                            row.appendChild(cell);
                        }

                        // Keyboard navigation for input
                        input.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);

                        // Values from xml
                        if (item) {
                            var propertyNode = item.querySelector(property.node);
                            if (propertyNode) {
                                input.value = propertyNode.textContent;
                            }
                        }

                        // Input event: Callback
                        if (property.onInput) {
                            input.addEventListener('input', property.onInput);
                        }

                        // Change event for property: Callback
                        if (property.onChange) {
                            input.addEventListener('change', property.onChange);
                        }

                        // Change event for first node: Delete row if empty
                        if (this.nodes.items.properties.indexOf(property) === 0 && property.delete !== false) {
                            input.addEventListener('change', (e) => {
                                if (e.currentTarget.value === '') {
                                    this.UI.editor.events.deleteRow(e);
                                }
                            });
                        }

                        // Change event: Markdown
                        if (property.format) {
                            input.addEventListener('change', (e) => {

                                // Get property (settings)
                                const property = this.nodes.items.properties.find(m => m.node === e.currentTarget.getAttribute('data-node'));

                                // Can the property have formats?
                                if (property.format) {
                                    // Reset format?
                                    if (e.currentTarget.value.startsWith('  ')) {
                                        e.currentTarget.value = e.currentTarget.value.substring(2);
                                        this.UI.editor.events.setFormat(e.currentTarget, null);
                                    }
                                    else {
                                        const format = property.format.options.find(m => e.currentTarget.value.startsWith(m.markdown + ' '));
                                        if (format) {
                                            e.currentTarget.value = e.currentTarget.value.substring(format.markdown.length + 1);
                                            this.UI.editor.events.setFormat(e.currentTarget, format.value);
                                        }
                                    }
                                    this.UI.editor.XML.update();
                                }
                            });
                        }

                        // Change event: Update xml
                        input.addEventListener('change', (e) => {
                            this.UI.editor.XML.update();
                        });

                        // Append row after focused row or in the end?
                        if (autoPosition === false) {
                            this.UI.element.appendChild(row);
                        }
                        else {
                            var focusedInput = this.UI.element.querySelector(':focus');
                            if (focusedInput) {
                                focusedInput.closest('div.item').insertAdjacentElement('afterend', row);
                            }
                            else {
                                this.UI.element.appendChild(row);
                            }
                        }

                        // Format editor
                        if (property.format) {
                            var details = document.createElement('details');
                            details.setAttribute('name', 'format');
                            details.setAttribute('data-format-for', property.node);
                            var nav = document.createElement('nav');
                            nav.insertAdjacentHTML('afterbegin', `<h5>${this.UI.text.Format}</h5>`);
                            var aDefault = document.createElement('a');
                            aDefault.setAttribute('href', '#');
                            aDefault.textContent = this.UI.text.Normal;
                            aDefault.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
                            aDefault.addEventListener('click', (e) => {
                                const row = e.currentTarget.closest('div.item');
                                const input = row.querySelector(`[data-node="${e.currentTarget.closest('details').getAttribute('data-format-for')}"]`);
                                this.UI.editor.events.setFormat(input, null);
                                this.UI.editor.XML.update();
                                e.preventDefault();
                            });
                            nav.appendChild(aDefault);
                            for (var option of property.format.options) {
                                var a = document.createElement('a');
                                a.setAttribute('href', '#');
                                a.setAttribute('data-value', option.value);
                                a.textContent = option.text;
                                a.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
                                a.addEventListener('click', (e) => {
                                    const row = e.currentTarget.closest('div.item');
                                    const input = row.querySelector(`[data-node="${e.currentTarget.closest('details').getAttribute('data-format-for')}"]`);
                                    const value = e.currentTarget.getAttribute('data-value');
                                    this.UI.editor.events.setFormat(input, value);
                                    this.UI.editor.XML.update();
                                    e.preventDefault();
                                });
                                nav.appendChild(a);
                            }
                            var summary = document.createElement('summary');
                            summary.setAttribute('title', this.UI.text.Format);
                            summary.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
                            details.appendChild(summary);
                            details.appendChild(nav);
                            row.appendChild(details);

                            // Load format from xml
                            if (item) {
                                var propertyNode = item.querySelector(property.node);
                                if (propertyNode) {
                                    let requestedFormat = null;
                                    // Format from node
                                    if (property.format && property.format.node) {
                                        var formatNode = item.querySelector(property.format.node);
                                        if (formatNode) {
                                            requestedFormat = formatNode.textContent;
                                        }
                                    }
                                    // Format from attribute
                                    else if (property.format) {
                                        requestedFormat = propertyNode.getAttribute('format');
                                    }
                                    this.UI.editor.events.setFormat(input, requestedFormat);
                                }
                                else {
                                    this.UI.editor.events.setFormat(input, null);
                                }
                            }
                            else {
                                // Empty row
                                // Set default format
                                this.UI.editor.events.setFormat(input, null);
                            }
                        }

                        // Resize textarea
                        if (input.nodeName === 'TEXTAREA') {
                            this.UI.editor.events.resizeTextArea(input);
                        }
                    }

                    // Delete button
                    var cell = document.createElement('div');
                    var link = document.createElement('a');
                    link.className = 'icon-clear small';
                    link.setAttribute('href', '#');
                    link.setAttribute('title', this.UI.text.Delete);
                    link.addEventListener('click', (e) => {
                        this.UI.editor.events.deleteRow(e);
                        e.preventDefault();
                    });
                    link.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
                    cell.appendChild(link);
                    row.appendChild(cell);

                    // Focus the new row?
                    if (autoFocus !== false) {
                        row.querySelector('input, textarea, select').focus();
                    }

                    // Make draggable
                    row.setAttribute('draggable', 'true');
                    row.addEventListener('dragstart', (e) => {
                        e.currentTarget.classList.add('dragged');
                        // Store a reference on the dragged element
                        this.UI.editor.events.helperFunctions.draggedElement = e.currentTarget;
                    });
                    row.addEventListener('dragend', (e) => {
                        e.currentTarget.classList.remove('dragged');
                        // Remove the reference on the dragged element
                        this.UI.editor.events.helperFunctions.draggedElement = null;
                    });

                    // Make droppable
                    row.addEventListener('dragover', (e) => {
                            // Prevent default to allow drop
                            e.preventDefault();
                        },
                        false,
                    );
                    row.addEventListener('dragenter', (e) => {
                        // Same element?
                        if (e.currentTarget === this.UI.editor.events.helperFunctions.draggedElement) {
                            return;
                        }
                        // Is this element after or before the dragged element?
                        const draggedIndex = Array.prototype.indexOf.call(this.UI.element.children, this.UI.editor.events.helperFunctions.draggedElement);
                        const thisIndex = Array.prototype.indexOf.call(this.UI.element.children, e.currentTarget);
                        if (thisIndex < draggedIndex) {
                            e.currentTarget.classList.add('drop-before');
                        }
                        else {
                            e.currentTarget.classList.add('drop-after');
                        }
                    });
                    row.addEventListener('dragleave', (e) => {
                        e.currentTarget.classList.remove('drop-after');
                        e.currentTarget.classList.remove('drop-before');
                    });
                    row.addEventListener('drop', (e) => {
                        e.preventDefault();
                        // Insert after or before the dragged element?
                        if (e.currentTarget.classList.contains('drop-before')) {
                            e.currentTarget.insertAdjacentElement('beforebegin', this.UI.editor.events.helperFunctions.draggedElement);
                        }
                        else {
                            e.currentTarget.insertAdjacentElement('afterend', this.UI.editor.events.helperFunctions.draggedElement);
                        }
                        e.currentTarget.classList.remove('drop-after');
                        e.currentTarget.classList.remove('drop-before');
                        this.UI.editor.events.helperFunctions.draggedElement = null;
                        // Update xml
                        this.UI.editor.XML.update();
                    });

                    // Dispatch events to fire callback functions
                    if (typeof dispatchEvents !== 'boolean') {
                        dispatchEvents = true;
                    }
                    if (item && dispatchEvents !== false) {
                        // Dispatch input events
                        const propertiesWithInputEvent = this.nodes.items.properties.filter(m => m.onInput);
                        for (var property of propertiesWithInputEvent) {
                            row.querySelector(`[data-node="${property.node}"]`).dispatchEvent(new Event('input'));
                        }
                        // Dispatch change events
                        const propertiesWithChangeEvent = this.nodes.items.properties.filter(m => m.onChange);
                        for (var property of propertiesWithChangeEvent) {
                            row.querySelector(`[data-node="${property.node}"]`).dispatchEvent(new Event('change'));
                        }
                    }
                },

                // Event: Delete row
                deleteRow: (e) => {
                    e.currentTarget.closest('div.item').remove();
                    // Update xml
                    this.UI.editor.XML.update();
                    // Fire callback events
                    if (typeof this.UI.editor.events.onDeleteRow === 'function') {
                        this.UI.editor.events.onDeleteRow();
                    }
                },

                // Event: Set format for input
                // Checks if format is defined. Can be called from multiple instances (menu link, input element external functions), hence extensive validation and feedback.
                setFormat: (input, format) => {

                    // Input element
                    if (!input || input.matches('input, textarea, select') == false || input.hasAttribute('data-node') == false) {
                        console.warn('Could not set format. (Error: input element not configured correctly)');
                        return;
                    }

                    // Property (settings)
                    const property = this.nodes.items.properties.find(m => m.node === input.getAttribute('data-node'));
                    if (!property) {
                        console.warn('Could not set format. (Error: property not found)');
                        return;
                    }
                    else if (!property.format) {
                        console.warn('Could not set format. (Error: property format not configured)');
                        return;
                    }

                    // Format (settings)
                    let formatValue = null;
                    if (format) {
                        // Validate settings
                        const option = property.format.options.find(m => m.value === format);
                        if (option) {
                            formatValue = option.value;
                        }
                        else if (format === 'Normal') {
                        }
                        else {
                            console.warn('Could not set format. (Error: format "' + format + '" is not an option)');
                        }
                    }

                    // Set format for input element
                    if (formatValue === null) {
                        input.removeAttribute('data-format');
                    }
                    else {
                        input.setAttribute('data-format', formatValue);
                    }

                    // Resize textarea
                    if (input.nodeName === 'TEXTAREA') {
                        this.UI.editor.events.resizeTextArea(input);
                    }

                    // Format row (needed for finding menu)
                    const row = input.closest('div.item');
                    if (!row) {
                        console.warn('Could not indicate format in menu. (Error: row not found)');
                        return;
                    }

                    // Format menu
                    const menu = row.querySelector('details[data-format-for="' + property.node + '"]');
                    if (!menu) {
                        console.warn('Could not indicate format in menu. (Error: menu not found)');
                        return;
                    }
                    // Indicate format in menu
                    const links = menu.querySelectorAll('a');
                    for (var item of links) {
                        item.className = '';
                    }
                    const link = formatValue == null ? menu.querySelector('a:not([data-value])') : menu.querySelector(`a[data-value="${formatValue}"]`);
                    if (link) {
                        link.className = 'icon-check';
                    }
                    
                },

                // Event: Focus previous row
                focusPreviousRow: () => {
                    // Get focus info
                    const focused = this.UI.editor.events.helperFunctions.getFocusInfo();
                    // Validation
                    if (focused === null) {
                        return;
                    }
                    // Find the closest previously focusable row
                    let previousRow;
                    let iRow = focused.row.previousElementSibling;
                    while (iRow) {
                        if (iRow.querySelector('input, textarea, select, a, summary')) {
                            previousRow = iRow;
                            break;
                        }
                        iRow = iRow.previousElementSibling;
                    }
                    if (!previousRow) {
                        return;
                    }
                    // Cell in previous row
                    const previousRowCell = previousRow.children[focused.cellIndex];
                    // Input in previous row's cell
                    let previousRowInput;
                    if (previousRowCell && previousRowCell.classList.contains('merge')) {
                        // Merged cell
                        // - Get the last input element
                        previousRowInput = Array.from(previousRowCell.querySelectorAll('input, textarea, select, a, summary')).pop();
                        if (!previousRowInput) {
                            previousRowInput = Array.from(previousRow.querySelectorAll('input, textarea, select, a, summary')).pop();
                        }
                    }
                    else {
                        // Not merged cell
                        // - Get the first input element
                        if (previousRowCell) {
                            previousRowInput = previousRowCell.querySelector('input, textarea, select, a, summary');
                        }
                        if (!previousRowInput) {
                            previousRowInput = previousRow.querySelector('input, textarea, select, a, summary');
                        }
                    }
                    // Focus input
                    if (previousRowInput) {
                        // Make hidden link focusable
                        if (previousRowInput.nodeName === 'A' && window.getComputedStyle(previousRowInput).display === 'none') {
                            previousRowInput.style.display = 'inline-block';
                            previousRowInput.focus();
                            previousRowInput.style.display = '';
                            return;
                        }
                        previousRowInput.focus();
                    }
                },

                // Event: Focus next row
                focusNextRow: () => {
                    // Get focus info
                    const focused = this.UI.editor.events.helperFunctions.getFocusInfo();
                    // Validation
                    if (focused === null) {
                        return;
                    }
                    // Find the closest next focusable row
                    let nextRow;
                    let iRow = focused.row.nextElementSibling;
                    while (iRow) {
                        if (iRow.querySelector('input, textarea, select, a, summary')) {
                            nextRow = iRow;
                            break;
                        }
                        iRow = iRow.nextElementSibling;
                    }
                    if (!nextRow) {
                        return;
                    }
                    // Cell in next row
                    const nextRowCell = nextRow.children[focused.cellIndex];
                    // Input in next row's cell
                    // - Get the first input element (merged cell doesn't matter)
                    let nextRowInput = nextRowCell.querySelector('input, textarea, select, a, summary');
                    if (!nextRowInput) {
                        nextRowInput = nextRow.querySelector('input, textarea, select, a, summary');
                    }
                    if (nextRowInput) {
                        // Make hidden link focusable
                        if (nextRowInput.nodeName === 'A' && window.getComputedStyle(nextRowInput).display === 'none') {
                            nextRowInput.style.display = 'inline-block';
                            nextRowInput.focus();
                            nextRowInput.style.display = '';
                            return;
                        }
                        nextRowInput.focus();
                    }
                },

                // Event: Focus previous cell
                focusPreviousCell: () => {
                    // Get focus info
                    const focused = this.UI.editor.events.helperFunctions.getFocusInfo();
                    // Validation
                    if (focused === null) {
                        return false;
                    }
                    // Previous cell (in the same row)
                    const previousCell = focused.cell.previousElementSibling;
                    if (!previousCell) {
                        return false;
                    }
                    // Input in previous cell
                    let previousCellInput;
                    if (previousCell.classList.contains('merge')) {
                        // Merged cell
                        // - Try to get input element on same level (index)
                        // Get the index of focused element
                        const focusedElementIndex = Array.prototype.indexOf.call(focused.element.parentElement.children, focused.element);
                        // All focusable elements in previous cell
                        const previousCellInputs = previousCell.querySelectorAll('input, textarea, select, a, summary');
                        if (previousCellInputs.length > focusedElementIndex) {
                            // Get the element with same index
                            previousCellInput = previousCellInputs[focusedElementIndex];
                        }
                        else {
                            // Get the last input
                            previousCellInput = Array.from(previousCellInputs).pop();
                        }
                    }
                    else {
                        // Not merged cell
                        // - Get the first input element
                        previousCellInput = previousCell.querySelector('input, textarea, select, a, summary');
                    }
                    // Focus input
                    if (previousCellInput) {
                        previousCellInput.focus();
                        // Hidden cell?
                        if (previousCell.classList.contains('hidden')) {
                            
                            return this.UI.editor.events.focusPreviousCell() === false ? this.UI.editor.events.focusNextCell() : false;
                        }
                        return true;
                    }

                    return false;
                },

                // Event: Focus next cell
                focusNextCell: () => {
                    // Get focus info
                    const focused = this.UI.editor.events.helperFunctions.getFocusInfo();
                    // Validation
                    if (focused === null) {
                        return false;
                    }
                    // Next cell (in the same row)
                    const nextCell = focused.cell.nextElementSibling;
                    if (!nextCell) {
                        return false;
                    }
                    // Input in next cell
                    let nextCellInput;
                    if (nextCell.classList.contains('merge')) {
                        // Merged cell
                        // - Try to get input element on same level (index)
                        // Get the index of focused element
                        const focusedElementIndex = Array.prototype.indexOf.call(focused.element.parentElement.children, focused.element);
                        // All focusable elements in next cell
                        const nextCellInputs = nextCell.querySelectorAll('input, textarea, select, a, summary');
                        if (nextCellInputs.length > focusedElementIndex) {
                            // Get the element with same index
                            nextCellInput = nextCellInputs[focusedElementIndex];
                        }
                        else {
                            // Get the last input
                            nextCellInput = Array.from(previousCellInputs).pop();
                        }
                    }
                    else {
                        // Not merged cell
                        // - Get the first input element
                        nextCellInput = nextCell.querySelector('input, textarea, select, a, summary');
                    }
                    // Focus input
                    if (nextCellInput) {
                        nextCellInput.focus();
                        // Hidden cell?
                        if (nextCell.classList.contains('hidden')) {

                            return this.UI.editor.events.focusNextCell() === false ? this.UI.editor.events.focusPreviousCell() : false;
                        }
                        return true;
                    }

                    return false;
                },

                // Event: Resize text area
                resizeTextArea: (el) => {
                    el.style.height = '';
                    if (el.value.length === 0) {
                        return;
                    }
                    let offset = 0;
                    if (!el.hasAttribute('data-height-offset')) {
                        // Calculate offset
                        offset = el.offsetHeight - el.clientHeight + 1;
                        el.setAttribute('data-height-offset', offset);
                    }
                    else {
                        offset = parseInt(el.getAttribute('data-height-offset'));
                    }
                    el.style.height = el.scrollHeight + offset + 'px';
                },

                // Event: Resize text area
                resizeAllTextAreas: () => {
                    for (var el of this.UI.element.querySelectorAll('textarea')) {
                        this.UI.editor.events.resizeTextArea(el);
                    }
                    if (this.input.nodeName === 'TEXTAREA' && this.input.classList.contains('visible')) {
                        this.UI.editor.events.resizeTextArea(this.input);
                    }
                },

                // Event: Keyboard navigation
                keyboardNavigation: (e) => {
                    switch (e.key) {
                        // Enter
                        case 'Enter':

                            // Enter + Ctrl = Create new row (below focused)
                            if (e.ctrlKey === true) {
                                this.UI.editor.events.createRow();
                                e.preventDefault();
                                return;
                            }

                            // Textarea: Enter + Shift
                            if (e.currentTarget.nodeName === 'TEXTAREA' && e.shiftKey === true) {
                                // Key functions as normal = soft linebreak
                                return;
                            }

                            // No textarea or input (example: select, a or summary)
                            if (!e.currentTarget.matches('input, textarea')) {
                                // Key functions as normal = open
                                return;
                            }

                            // Go to input below (if merged in same cell), next row or create a new row (if last)
                            var row = e.currentTarget.closest('div.item');
                            if (e.currentTarget.parentElement.classList.contains('merge') && e.currentTarget.nextElementSibling && e.currentTarget.nextElementSibling.matches('input, textarea, select')) {
                                e.currentTarget.nextElementSibling.focus();
                            }
                            else if (row !== this.UI.element.lastElementChild) {
                                this.UI.editor.events.focusNextRow();
                            }
                            else {
                                this.UI.editor.events.createRow();
                            }
                            e.preventDefault();

                            break;

                        // Arrow up
                        case 'ArrowUp':

                            // Summary in opened details
                            if (e.currentTarget.nodeName === 'SUMMARY' && e.currentTarget.parentElement.hasAttribute('open')) {
                                // Close details before moving on
                                const details = e.currentTarget.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }

                            // Link in nav
                            if (e.currentTarget.nodeName === 'A' && e.currentTarget.parentElement.nodeName === 'NAV') {
                                // Go to previous link
                                let previousLink = e.currentTarget.previousElementSibling;
                                // Skip horizontal line
                                if (previousLink && previousLink.nodeName === 'HR') {
                                    previousLink = e.currentTarget.previousElementSibling.previousElementSibling;
                                }
                                if (previousLink) {
                                    previousLink.focus();
                                    e.preventDefault();
                                    return;
                                }
                                // Close details if first link
                                const details = e.currentTarget.parentElement.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                                // Focus on summary if first link
                                const summary = e.currentTarget.parentElement.previousElementSibling;
                                if (summary && summary.nodeName === 'SUMMARY') {
                                    summary.focus();
                                    e.preventDefault();
                                    return;
                                }
                                
                            }

                            // Arrow up + Shift
                            if (e.shiftKey === true) {
                                // Key functions as normal = Select text
                                return;
                            }

                            // Arrow up if text is selected
                            if (e.currentTarget.selectionEnd !== e.currentTarget.selectionStart) {
                                // Key functions as normal = Move caret
                                return;
                            }
                            
                            // Go to input above (if merged in same cell), or go to previous row
                            if (e.currentTarget.parentElement.classList.contains('merge') && e.currentTarget.previousElementSibling && e.currentTarget.previousElementSibling.matches('input, textarea, select')) {
                                e.currentTarget.previousElementSibling.focus();
                            }
                            else {
                                this.UI.editor.events.focusPreviousRow();
                            }
                            e.preventDefault();

                            break;

                        // Arrow down
                        case 'ArrowDown':

                            // Summary in opened details
                            if (e.currentTarget.nodeName === 'SUMMARY' && e.currentTarget.parentElement.hasAttribute('open')) {
                                // Go to next link
                                const nextLink = e.currentTarget.parentElement.querySelector('nav > a');
                                if (nextLink) {
                                    nextLink.focus();
                                    e.preventDefault();
                                    return;
                                }
                            }

                            // Link in nav
                            if (e.currentTarget.nodeName === 'A' && e.currentTarget.parentElement.nodeName === 'NAV') {
                                // Go to next link
                                let nextLink = e.currentTarget.nextElementSibling;
                                // Skip horizontal line
                                if (nextLink && nextLink.nodeName === 'HR') {
                                    nextLink = e.currentTarget.nextElementSibling.nextElementSibling;
                                }
                                // Focus
                                if (nextLink) {
                                    nextLink.focus();
                                    e.preventDefault();
                                    return;
                                }
                                // Close details if last link
                                const details = e.currentTarget.parentElement.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }
                            
                            // Arrow down + Shift
                            if (e.shiftKey === true) {
                                // Key functions as normal = Select text
                                return;
                            }

                            // Arrow down if text is selected
                            if (e.currentTarget.selectionEnd !== e.currentTarget.selectionStart) {
                                // Key functions as normal = Move caret
                                return;
                            }

                            // Go to input below (if merged in same cell), or go to next row
                            if (e.currentTarget.parentElement.classList.contains('merge') && e.currentTarget.nextElementSibling && e.currentTarget.nextElementSibling.matches('input, textarea, select')) {
                                e.currentTarget.nextElementSibling.focus();
                            }
                            else {
                                this.UI.editor.events.focusNextRow();
                            }
                            e.preventDefault();

                            break;

                        // Arrow left
                        case 'ArrowLeft':

                            // Summary in opened details
                            if (e.currentTarget.nodeName === 'SUMMARY' && e.currentTarget.parentElement.hasAttribute('open')) {
                                // Close details before moving on
                                const details = e.currentTarget.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }

                            // Link in nav
                            if (e.currentTarget.nodeName === 'A' && e.currentTarget.parentElement.nodeName === 'NAV') {
                                // Close details before moving on
                                const details = e.currentTarget.parentElement.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }

                            // Arrow left + Shift
                            if (e.shiftKey === true) {
                                // Key functions as normal = Select text
                                return;
                            }

                            // Arrow left if text is selected
                            if (e.currentTarget.selectionEnd !== e.currentTarget.selectionStart) {
                                // Key functions as normal = Move caret
                                return;
                            }

                            // Arrow left = Go to previous cell if exists, or move caret (normal)
                            if (this.UI.editor.events.focusPreviousCell() === true) {
                                e.preventDefault();
                            }

                            break;

                        // Arrow right
                        case 'ArrowRight':

                            // Summary in opened details
                            if (e.currentTarget.nodeName === 'SUMMARY' && e.currentTarget.parentElement.hasAttribute('open')) {
                                // Close details before moving on
                                const details = e.currentTarget.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }

                            // Link in nav
                            if (e.currentTarget.nodeName === 'A' && e.currentTarget.parentElement.nodeName === 'NAV') {
                                // Close details before moving on
                                const details = e.currentTarget.parentElement.parentElement;
                                if (details && details.nodeName === 'DETAILS' && details.hasAttribute('open')) {
                                    details.removeAttribute('open');
                                }
                            }

                            // Arrow right + Shift
                            if (e.shiftKey === true) {
                                // Key functions as normal = Select text
                                return;
                            }

                            // Arrow right if text is selected
                            if (e.currentTarget.selectionEnd !== e.currentTarget.selectionStart) {
                                // Key functions as normal = Move caret
                                return;
                            }

                            // Arrow right = Go to next cell if exists, or move caret (normal)
                            if (this.UI.editor.events.focusNextCell() === true) {
                                e.preventDefault();
                            }

                            break;
                    }
                },

                // Helper functions for events
                helperFunctions: {

                    // Events helper function: Get focus info
                    // Check which cell and row has focus in the editor.
                    getFocusInfo: () => {
                        // Focused element
                        const focusedElement = this.UI.element.querySelector(':focus');
                        if (!focusedElement) {
                            return null;
                        }
                        // Row
                        const focusedRow = focusedElement.closest('div.item,header');
                        if (!focusedRow) {
                            return null;
                        }
                        // Cell
                        let focusedCell = focusedElement;
                        while (focusedCell.parentElement !== focusedRow) {
                            focusedCell = focusedCell.parentElement;
                            if (!focusedCell) {
                                break;
                            }
                        }
                        // Cell index
                        const focusedCellIndex = Array.prototype.indexOf.call(focusedRow.children, focusedCell);
                        return { element: focusedElement, cell: focusedCell, row: focusedRow, cellIndex: focusedCellIndex };
                    },

                    // Events helper property: Dragged element
                    // A reference to an element that is being dragged.
                    draggedElement: null,

                    // Events helper property: Resize timer
                    // A reference to a function. Used to prevent it from fire too often when resize event occurs.
                    resizeTimer: null
                }
            }
        }
    };
    // Constructor function
    this.constructor = function (configuration) {
        // Validate configuration
        // Input element
        if (!configuration.input) {
            console.error('XML editor error: 🚩 Input element is not configured.');
            return;
        }
        if (typeof (configuration.input) === 'string') {
            this.input = document.querySelector(configuration.input);
        }
        else if (typeof (configuration.input) === 'object') {
            this.input = configuration.input;
        }
        if (this.input === null) {
            console.error('XML editor error: 🚩 Input element is not configured correctly.');
            return;
        }
        else if (this.input.nodeName !== 'TEXTAREA' && !(this.input.nodeName === 'INPUT' && this.input.type === 'hidden')) {
            console.error('XML editor error: 🚩 Input element must be an <input type="hidden"> or <textarea> element.');
            return;
        }
        // Nodes
        if (!configuration.nodes) {
            console.error('XML editor error: 🚩 Nodes are not configured.');
            return;
        }
        else if (typeof (configuration.nodes) === 'object') {
            this.nodes = configuration.nodes;
        }
        if (this.nodes === null || this.nodes.root === null || this.nodes.items === null || this.nodes.items.properties === null) {
            console.error('XML editor error: 🚩 Nodes are not configured correctly.');
            return;
        }
        // Events 
        if (typeof (configuration.onDeleteRow) === 'function') {
            this.UI.editor.events.onDeleteRow = configuration.onDeleteRow;
        }
        // Properties saving order for xml
        if (this.nodes.items.properties.some((m) => typeof m.order === 'number')) {
            // Apply order number from index for properties without specified order
            for (var property of this.nodes.items.properties) {
                if (typeof (property.order) !== 'number') {
                    property.order = this.nodes.items.properties.indexOf(property);
                }
            }
            // Sort properties by order number
            this.UI.editor.XML.sortedProperties = this.nodes.items.properties.toSorted((a, b) => a.order > b.order ? 1 : -1);
        }
        // Text 
        if (typeof (configuration.text) === 'string' && configuration.text === 'sv') {
            // Language: Swedish
            // - Recurring text
            this.UI.text.Delete = 'Ta bort';
            // - Text for config
            configuration.text = {
                NewRow: 'Ny rad',
                Sort: 'Sortera',
                Rearrange: 'Arrangera om raderna genom att dra och släppa dem.',
                KeyboardNavigation: 'Navigera med tangentbord',
                GoToFieldAbove: 'Gå till fältet ovanför',
                GoToFieldBelow: 'Gå till fältet nedanför',
                GoToFieldRight: 'Gå till fältet till höger',
                GoToFieldLeft: 'Gå till fältet till vänster',
                GoToFieldBelowNewLine: 'Gå till fältet nedanför / Ny rad ',
                ifLastLine: '(om sista raden)',
                NewLineBelow: 'Ny rad nedanför',
                FormatText: 'Formatera text',
                StartWith: 'Inled med',
                space: 'mellanslag',
                twoSpaces: '2 mellanslag',
                resetFormatting: 'nollställ formatering',
                SpecifyFormattingViaMenu: 'Det går också bra att ange formatering via menyn',
                ForDevelopers: 'För utvecklare',
                AboutTheEditor: 'Verktyget genererar XML-kod. Se XML-koden via menyn i övre högra hörnet.',
                AboutTheXMLCode: 'XML-koden används för felsökning. Det går bra att ändra direkt i XML-koden (även om poängen med verktyget är att man ska slippa det).',
                Help: 'Hjälp',
                FullScreen: 'Helskärm',
                ExitFullScreen: 'Avsluta helskärm'
            };
        }
        else if (typeof (configuration.text) === 'object') {
            // Other languages
            // - Recurring text
            this.UI.text.Normal = configuration.text.Normal;
            this.UI.text.Format = configuration.text.Format;
            this.UI.text.Delete = configuration.text.Delete;
            // - Text for config (as is)
        }
        else {
            // Language: English
            // - Recurring text (as is)
            // - Text for config
            configuration.text = {
                NewRow: 'New row',
                Sort: 'Sort',
                Rearrange: 'Rearrange the rows by dragging and dropping them.',
                KeyboardNavigation: 'Keyboard navigation',
                GoToFieldAbove: 'Go to field above',
                GoToFieldBelow: 'Go to field below',
                GoToFieldRight: 'Go to field on the right',
                GoToFieldLeft: 'Go to field on the left',
                GoToFieldBelowNewLine: 'Go to field below / New line',
                ifLastLine: '(if last line)',
                NewLineBelow: 'New line below',
                FormatText: 'Format text',
                StartWith: 'Start with',
                space: 'space',
                twoSpaces: '2 spaces',
                resetFormatting: 'reset formatting',
                SpecifyFormattingViaMenu: 'It is also possible to specify formatting via the context menu',
                ForDevelopers: 'For developers',
                AboutTheEditor: 'The editor generates XML code. See the XML code via the menu in the upper right corner.',
                AboutTheXMLCode: 'The XML code is used for debugging. It is possible to change directly in the XML code (although the point of the tool is to avoid it).',
                Help: 'Help',
                FullScreen: 'Full screen',
                ExitFullScreen: 'Exit full screen'
            };
        }
        // Create UI
        // Data table
        this.UI.element = document.createElement('div');
        this.UI.element.className = 'data xml-editor';
        this.UI.element.setAttribute('style', `--columns: ${this.nodes.items.properties.length + Array.prototype.filter.call(this.nodes.items.properties, (m) => m.format).length - Array.prototype.filter.call(this.nodes.items.properties, (m) => m.merge === true).length + 1};`);
        // Key column
        var keyColumnIndex = this.nodes.items.properties.findIndex((prop) => prop.key === true);
        if (keyColumnIndex > 0) {
            this.UI.element.classList.add('change-key-column');
            this.UI.element.style.setProperty('--key-column', keyColumnIndex + 1);
        }
        // Headings
        var row = document.createElement('div');
        row.className = 'item headings small';
        for (var item of this.nodes.items.properties.filter(m => !m.merge)) {
            var cell = document.createElement('div');
            switch (item.type) {
                case 'number':
                    cell.classList.add('text-right');
                    break;
            }
            cell.textContent = item.label;
            // Hidden
            if (item.hidden === true) {
                cell.classList.add('hidden');
            }
            row.appendChild(cell);
            if (item.format) {
                row.appendChild(document.createElement('div'));
            }
        }
        // Context menu
        this.UI.contextMenu = document.createElement('details');
        this.UI.contextMenu.setAttribute('name', 'property');
        var summary = document.createElement('summary');
        summary.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
        this.UI.contextMenu.appendChild(summary);
        var nav = document.createElement('nav');
        // Link: Add row
        var link = document.createElement('a');
        link.className = 'icon-add';
        link.setAttribute('href', '#');
        link.textContent = configuration.text.NewRow;
        link.addEventListener('click', (e) => {
            this.UI.editor.events.createRow(null, false);
            e.preventDefault();
            e.currentTarget.closest('details').removeAttribute('open');
        });
        link.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
        nav.appendChild(link);
        // Help dialog
        this.helpDialog = document.createElement('dialog');
        this.helpDialog.id = `${this.input.id}_help`;
        // Text: Title
        if (typeof (configuration.title) === 'string') {
            this.helpDialog.insertAdjacentHTML('beforeend', `<h2>${configuration.title}</h2>`);
        }
        // Text: Sort
        this.helpDialog.insertAdjacentHTML('beforeend', `<details><summary><h4>${configuration.text.Sort}</h4></summary><p>${configuration.text.Rearrange}</p><hr /></details>`);
        // Text: Keyboard navigation
        this.helpDialog.insertAdjacentHTML('beforeend', `<details><summary><h4>${configuration.text.KeyboardNavigation}</h4></summary><div class="data list"><div class="item"><div class="text-center"><code>&uarr;</code></div><div>${configuration.text.GoToFieldAbove}</div></div><div class="item"><div class="text-center"><code>&darr;</code></div><div>${configuration.text.GoToFieldBelow}</div></div><div class="item"><div class="text-center"><code>&rarr;</code></div><div>${configuration.text.GoToFieldRight}</div></div><div class="item"><div class="text-center"><code>&larr;</code></div><div>${configuration.text.GoToFieldLeft}</div></div><div class="item"><div class="text-center"><code>Enter</code></div><div>${configuration.text.GoToFieldBelowNewLine} <span class="comment">${configuration.text.ifLastLine}</span></div></div><div class="item"><div class="text-center"><code>Ctrl + Enter</code></div><div>${configuration.text.NewLineBelow}</div></div></div></details >`);
        // Text: Markdown
        const markdownProperties = this.nodes.items.properties.filter(m => m.format && m.format.options.filter(n => n.markdown).length > 0);
        if (markdownProperties.length > 0) {
            let markdownHtml = `<details><summary><h4>${configuration.text.FormatText}</h4></summary>`;
            for (var property of markdownProperties) {
                markdownHtml += '<div class="data list">';
                if (property.label) {
                    markdownHtml += `<header><h5>${property.label}</h5></header>`;
                }
                markdownHtml += `<div class="item headings"><div class="text-center">${configuration.text.StartWith}</div><div></div><div>${this.UI.text.Format}</div></div>`;
                for (var option of property.format.options) {
                    markdownHtml += `<div class="item"><div class="text-center"><code>${option.markdown}</code></div><div><span class="comment">(+ ${configuration.text.space})</span></div><div>${option.text}</div></div>`;
                }
                markdownHtml += `<div class="item"><div class="text-center"><code>  </code></div><div><span class="comment">(${configuration.text.twoSpaces})</span></div><div>${this.UI.text.Normal} <span class="comment">(${configuration.text.resetFormatting})</span></div></div></div>`;
            }
            markdownHtml += `<p class="comment icon-lightbulb">${configuration.text.SpecifyFormattingViaMenu}</p></details>`;
            this.helpDialog.insertAdjacentHTML('beforeend', markdownHtml);
        }
        // Help content from configuration
        if (typeof (configuration.help) === 'string') {
            this.helpDialog.insertAdjacentHTML('beforeend', configuration.help);
        }
        // Text: About the editor and the XML
        this.helpDialog.insertAdjacentHTML('beforeend', `<hr /><details class="readability-width"><summary><h5>${configuration.text.ForDevelopers}</h5></summary><p>${configuration.text.AboutTheEditor}</p><p class="comment icon-lightbulb">${configuration.text.AboutTheXMLCode}</p></details>`);
        // Help dialog: Add to DOM
        document.body.appendChild(this.helpDialog);
        // Link: Help dialog
        link = document.createElement('a');
        link.className = 'icon-help';
        link.setAttribute('href', '#');
        link.setAttribute('data-dialog', `#${this.helpDialog.id}`);
        link.textContent = configuration.text.Help;
        link.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
        nav.appendChild(link);
        // Dialog initiated?
        if (typeof (dialog) === 'object') {
            link.addEventListener('click', (e) => {
                dialog.open.fromAttribute(e.currentTarget, e.detail === 0); // Detect keyboard
                e.preventDefault();
            });
        }
        // Link: Fullscreen
        link = document.createElement('a');
        link.className = 'icon-fullscreen';
        link.setAttribute('href', '#');
        link.textContent = configuration.text.FullScreen;
        link.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
        link.addEventListener('click', (e) => {
            e.preventDefault();
            if (this.input.parentElement && this.input.parentElement.nodeName === 'DIV' && this.input.parentElement.className === 'xml-editor-fullscreen') {
                // Exit fullscreen
                const wrap = this.input.parentElement;
                wrap.insertAdjacentElement('afterend', this.input);
                wrap.insertAdjacentElement('afterend', this.UI.element);
                wrap.remove();
                document.documentElement.classList.remove('xml-editor-fullscreen');
                this.UI.editor.events.resizeAllTextAreas();
                // Adjust link
                e.currentTarget.className = 'icon-fullscreen';
                e.currentTarget.textContent = 'Helskärm';
            }
            else {
                // Enter fullscreen
                const wrap = document.createElement('div');
                wrap.className = 'xml-editor-fullscreen';
                this.input.insertAdjacentElement('afterend', wrap);
                wrap.appendChild(this.UI.element);
                wrap.appendChild(this.input);
                document.documentElement.classList.add('xml-editor-fullscreen');
                this.UI.editor.events.resizeAllTextAreas();
                // Adjust link
                e.currentTarget.className = 'icon-fullscreen_exit';
                e.currentTarget.textContent = configuration.text.ExitFullScreen;
            }
        });
        nav.appendChild(link);
        // Separator
        if (this.input.nodeName === 'TEXTAREA' || this.nodes.items.properties.some(item => item.hidden === true)) {
            link = document.createElement('hr');
            nav.appendChild(link);
        }
        // Links: Toggle hidden properties
        let cellIndex = 0;
        for (var i = 0; i < this.nodes.items.properties.length; i++) {
            if (this.nodes.items.properties[i].merge !== true) {
                cellIndex++;
            }
            if (this.nodes.items.properties[i].hidden === true) {
                link = document.createElement('a');
                link.className = 'icon-toggle_off';
                link.setAttribute('href', '#');
                if (this.nodes.items.properties[i].merge === true) {
                    link.dataset.dataNode = this.nodes.items.properties[i].node;
                }
                link.dataset.cellIndex = cellIndex;
                link.dataset.propertyIndex = i;
                link.textContent = this.nodes.items.properties[i].label !== undefined ? this.nodes.items.properties[i].label : this.nodes.items.properties[i].placeholder;
                link.addEventListener('click', (e) => {
                    // Merged property: Select node
                    // Not merged = Select cell
                    var selector = `div.item>*:nth-child(${e.currentTarget.dataset.cellIndex})`;
                    if (e.currentTarget.dataset.dataNode !== undefined) {
                        selector += `>*[data-node="${e.currentTarget.dataset.dataNode}"]`;
                    }
                    // Class name to show/hide
                    this.UI.element.querySelectorAll(selector).forEach((el) => {
                        el.classList.toggle('hidden');
                    });
                    // Change icon on link
                    e.currentTarget.className = e.currentTarget.className === 'icon-toggle_off' ? 'icon-toggle_on' : 'icon-toggle_off';
                    // Set property to keep state
                    this.nodes.items.properties[parseInt(e.currentTarget.dataset.propertyIndex)].hidden = !this.nodes.items.properties[parseInt(e.currentTarget.dataset.propertyIndex)].hidden;
                    // Prevent link
                    e.preventDefault();
                    // Re-render
                    this.UI.editor.events.resizeAllTextAreas();
                });
                nav.appendChild(link);
            }
        }
        // Link: Show XML
        if (this.input.nodeName === 'TEXTAREA') {
            link = document.createElement('a');
            link.className = 'icon-toggle_off';
            link.setAttribute('href', '#');
            link.textContent = 'Xml';
            link.addEventListener('click', (e) => {
                if (this.input.classList.contains('visible')) {
                    this.input.setAttribute('readonly', '');
                    this.input.setAttribute('tabindex', '-1');
                    this.input.style.height = '';
                    this.input.classList.remove('visible');
                    e.currentTarget.className = 'icon-toggle_off';
                }
                else {
                    this.input.removeAttribute('readonly');
                    this.input.setAttribute('tabindex', '0');
                    this.input.classList.add('visible');
                    this.UI.editor.events.resizeTextArea(this.input);
                    this.input.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
                    e.currentTarget.className = 'icon-toggle_on';
                }
                e.preventDefault();
            });
            link.addEventListener('keydown', this.UI.editor.events.keyboardNavigation);
            nav.appendChild(link);
        }
        // Append
        this.UI.contextMenu.appendChild(nav);
        row.appendChild(this.UI.contextMenu);
        this.UI.element.appendChild(row);
        // Input element
        this.input.insertAdjacentElement('beforebegin', this.UI.element);
        if (this.input.nodeName === 'TEXTAREA') {
            this.input.setAttribute('readonly', '');
            this.input.setAttribute('tabindex', '-1');
            this.input.addEventListener('input', () => {
                this.UI.editor.events.resizeTextArea(this.input);
            });
            this.input.addEventListener('change', () => {
                this.UI.element.querySelectorAll('div.item:not(.headings)').forEach((item) => item.remove())
                this.UI.editor.XML.load();
                // Fire callback events
                if (typeof this.UI.editor.events.onChange === 'function') {
                    this.UI.editor.events.onChange();
                }
            });
        }
        // Load XML
        window.addEventListener('DOMContentLoaded', () => {
            this.UI.editor.XML.load(false);
            // Create a new row for empty records
            if (this.input.value === '') {
                this.UI.editor.events.createRow(null, false, false);
            }
            // Callback function: onLoad
            if (typeof (configuration.onLoad) === 'function') {
                configuration.onLoad(this);
            }
        });
        // Resize event
        window.addEventListener('resize', () => {
            clearTimeout(this.UI.editor.events.helperFunctions.resizeTimer);
            this.UI.editor.events.helperFunctions.resizeTimer = setTimeout(this.UI.editor.events.resizeAllTextAreas, 100);
        });
        document.addEventListener('DOMContentLoaded', (e) => {
            this.UI.editor.events.resizeAllTextAreas();
        });
        // Callback function: onChange
        if (typeof (configuration.onChange) === 'function') {
            this.UI.editor.events.onChange = configuration.onChange;
        }
        console.log('XML editor ready.');
    }
    this.constructor(config);
}
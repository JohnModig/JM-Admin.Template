/*---------------------------------------------------------------------------*\

    Data table bulk details (add-on)

    Extended functionality to component: Data table

    Features:

    - Generate a user interface for toggle of multiple <details> elements in 
      a data table.
    - Enables you to perform actions to multiple records at once.
    - Does not affect context menues (<details> with empty <summary> element).
    - Can be configurated to only affect <details> elements with a certain class.
    - Works with all variants of the Data table component.
    - Support for globalization (change language)

\*---------------------------------------------------------------------------*/

var DataTableBulkDetails = function (config) {
    // The input element (<div>)
    this.input = null;

    // The UI (generated)
    this.UI = {

        // Checkbox
        checkbox: null,

        // Text (for globalization)
        text: 'Show content',

        // Class name of the affected details element
        detailsClass: null,

        // Details elements
        details: () => {
            return this.input.querySelectorAll(`div.item:not(.headings) details${this.UI.detailsClass ? '.' + this.UI.detailsClass : ''}:not(:has(summary:empty))`);
        },

        // Event: on selection
        onSelect: () => {
            // Details elements
            var els = this.UI.details();
            // Count the details elements (all minus opened)
            var diff = els.length - Array.from(els).filter(item => item.open === true).length;
            // Checkbox tri state
            if (diff < 1) {
                this.UI.checkbox.checked = true;
                this.UI.checkbox.classList.remove('partly');
            }
            else if (diff >= els.length) {
                this.UI.checkbox.checked = false;
                this.UI.checkbox.classList.remove('partly');
            }
            else {
                this.UI.checkbox.checked = false;
                this.UI.checkbox.classList.add('partly');
            }
        }
    };

    // Constructor function
    this.constructor = function (configuration) {
        // Validate configuration
        // Input element
        if (!configuration.input) {
            console.error('Bulk details error: 🚩 Input element is not configured correctly.');
            return;
        }
        else if (typeof (configuration.input) === 'string') {
            this.input = document.querySelector(configuration.input);
        }
        else if (typeof (configuration.input) === 'object') {
            this.input = configuration.input;
        }
        if (!this.input || this.input.nodeName !== 'DIV') {
            console.error('Bulk details error: 🚩 Input element is not configured correctly.');
            return;
        }
        // Text
        if (typeof (configuration.text) === 'string') {
            this.UI.text = configuration.text;
        }
        // Details class name
        if (typeof (configuration.detailsClass) === 'string') {
            this.UI.detailsClass = configuration.detailsClass;
        }
        // Details
        var els = this.UI.details();
        if (els.length < 1) {
            return;
        }
        for (var el of els) {
            el.addEventListener('click', (e) => {
                setTimeout(this.UI.onSelect, 50);
            });
        }

        // Create the UI

        // Checkbox
        this.UI.checkbox = document.createElement('input');
        this.UI.checkbox.type = 'checkbox';
        var elLabel = document.createElement('label');
        elLabel.className = 'small bulk-details';
        elLabel.textContent = this.UI.text;
        elLabel.prepend(this.UI.checkbox);
        this.UI.checkbox.addEventListener('change', (e) => {
            var els = this.UI.details();
            if (e.currentTarget.checked) {
                els.forEach((el) => el.open = true);
            }
            else {
                els.forEach((el) => el.open = false);
            }
            this.UI.onSelect();
        });

        // Header present?
        var header = null;
        if (this.input.firstElementChild && this.input.firstElementChild.nodeName === 'HEADER') {
            // Header exists
            header = this.input.firstElementChild;
            header.classList.add('align')
            header.classList.add('header')
        }
        else {
            // No header - create one
            header = document.createElement('section');
            header.className = 'align';
            header.innerHTML = '<span></span>';
            this.input.prepend(header);
        }
        header.append(elLabel);

        // Fire select event
        this.UI.onSelect();
        console.log('Data table bulk details ready.');
    }
    this.constructor(config);
}
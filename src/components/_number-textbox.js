/*---------------------------------------------------------------------------*\

    Number textbox

    Optional component for the application.

    Progressive enhancement for display of numbers in form fields.

    Features:

    - Display numbers as readable text according to culture - with localized 
      characters for thousand separator, decimal separator and minus sign 
      (where applicable)
    - Revert text to numbers upon form submission
    - For display purposes only, not validation (validation should be handled separately)
    - Uses Intl.NumberFormat object for formatting (https://developer.mozilla.org/en/docs/Web/JavaScript/Reference/Global_Objects/NumberFormat)
    - Supported input types: text
    - Supports negative numbers
    - Supports floats (any number of decimals)
    - Supports a separate server locale (may be different from the UI locale)
    - Support for globalization (change language)
    - Parse function is influenced by: https://stackoverflow.com/questions/29255843/is-there-a-way-to-reverse-the-formatting-by-intl-numberformat-in-javascript

\*---------------------------------------------------------------------------*/

// Singleton pattern (for performance)
const numberTextBox = {
    // Settings: These variables may be changed before initializing
    settings: {
        locale: 'en-GB',
        selector: 'input[type=text][data-number]',
        maximumFractionDigits: 4,
        serverDecimalSeparator: '.' // For server side validation and parsing, may be different from the UI decimal separator
    },
    // Properties for formatting (used internally)
    formatting: {
        forms: [],
        numberFormat: null,
        thousandSeparator: null,
        decimalSeparator: null,
        minnusSign: null
    },
    // Functions
    // Create a number textbox from an element
    create: function (el) {
        // Element
        if (typeof (el) !== 'object' || el.matches(this.settings.selector) === false) {
            return;
        }
        // Input mode 
        if (!el.hasAttribute('inputmode')) {
            el.setAttribute('inputmode', this.settings.maximumFractionDigits < 1 ? 'numeric' : 'decimal');
        }
        // Form
        if (el.form && this.formatting.forms.includes(el.form) === false) {
            this.formatting.forms.push(el.form);
            // Form event
            el.form.addEventListener('submit', (e) => {
                el.form.querySelectorAll(this.settings.selector).forEach((input) => {
                    const decoded = this.decode(input.value);
                    if (!isNaN(decoded)) {
                        input.value = this.settings.serverDecimalSeparator !== '.' ? decoded.toString().replace('.', this.settings.serverDecimalSeparator) : decoded;
                    }
                });
            });
        }
        // Element event: Display text on input
        el.addEventListener('input', (e) => {
            if (el.value.length < 1 || isNaN(el.value.slice(-1)) || el.value.slice(-1) === ' ') {
                return;
            }
            const decoded = this.decode(el.value);
            if (isNaN(decoded)) {
                return;
            }
            else {
                el.value = this.encode(decoded);
            }
        });
        // Display text initially
        if (el.value !== '' && this.settings.serverDecimalSeparator !== '.') {
            const converted = el.value.replace(this.settings.serverDecimalSeparator, '.');
            if (isNaN(converted) === false && this.settings.serverDecimalSeparator !== this.formatting.decimalSeparator) {
                el.value = converted;
            }
        }
        el.dispatchEvent(new Event('input'));
    },
    // Encode a number into a localized string
    encode: function (val) {
        return this.formatting.numberFormat.format(val);
    },
    // Decode a localized string into a number
    decode: function (val) {
        if (!val) {
            return NaN;
        }
        return parseFloat(val
            .replace(new RegExp(`\\${this.formatting.minnusSign}`, 'g'), '-')
            .replace(new RegExp(`\\${this.formatting.thousandSeparator}`, 'g'), '')
            .replace(new RegExp(`\\${this.formatting.decimalSeparator}`), '.'));
    },
    // Set locale and assign formatting properties
    setLocale: function (loc) {
        this.settings.locale = loc;
        // Create Intl.NumberFormat object
        this.formatting.numberFormat = new Intl.NumberFormat(this.settings.locale, { maximumFractionDigits: this.settings.maximumFractionDigits });
        // Get properties from numberFormat
        const parts = this.settings.maximumFractionDigits < 1 ? new Intl.NumberFormat(this.settings.locale, { maximumFractionDigits: 1 }).formatToParts(-10000.1) : this.formatting.numberFormat.formatToParts(-10000.1); // Use > 10,000 becasuse of Spanish
        // Set thousand and decimal separators
        this.formatting.minnusSign = parts.find(part => part.type === 'minusSign').value;
        this.formatting.thousandSeparator = parts.find(part => part.type === 'group').value;
        this.formatting.decimalSeparator = parts.find(part => part.type === 'decimal').value;
    }
};

// Create objects
document.addEventListener("DOMContentLoaded", (event) => {
    (function () {
        // Set locale and properties
        numberTextBox.setLocale(numberTextBox.settings.locale);
        // Find all elements
        let els = document.querySelectorAll(numberTextBox.settings.selector);
        if (els.length > 0) {
            for (var el of els) {
                numberTextBox.create(el);
            }
            console.log(`Number textbox${els.length == 1 ? '' : 'es'} ready.`);
        }
    })();
});

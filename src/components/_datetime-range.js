/*---------------------------------------------------------------------------*\

    Datetime range editor

    Optional component for the application.

    Progressive enhancement for a range of two date and/or time input fields.

    Features:

    - Show / hide end date (or time)
    - Reset end date
    - Range control: Ensure that end date is not earlier than start date
    - Display range as readable text
    - Supported input types: date, datetime-local, time (end)
    - Option to enable manual entry with parsing of text
    - Support for JM Admin component: validation
    - Supported server side validation: .NET DataAnnotation attribute
      [Required]
    - Support for globalization (change language)

\*---------------------------------------------------------------------------*/

// Singleton pattern (for performance)
const dateTimeRange = {
    settings: {
        // Variables for display format
        locale: 'en-GB',
        timeOptions: { hour: '2-digit', minute: '2-digit' },
        text: { endDate: 'End date', endTime: 'End time', enterManually: 'Enter manually' }
    },
    create: function (el) {

        // Validate
        if (el.children.length < 2) {
            return;
        }
        var elStart = el.children[0].querySelector('input');
        var elEnd = el.children[1].querySelector('input')
        if (elStart === null || elEnd === null) {
            return;
        }

        // Create display element
        var display = document.createElement('section');
        display.className = 'display';
        el.insertAdjacentElement('afterend', display);

        // Create arrow link
        var link = document.createElement('a');
        link.className = 'icon-arrow_forward vertical-top';
        link.setAttribute('href', '#');
        link.setAttribute('title', elEnd.type === 'time' ? this.settings.text.endTime : this.settings.text.endDate);
        el.children[0].insertAdjacentElement('afterend', link);

        // Hide end element?
        if (elEnd.value === '' && elEnd.hasAttribute('data-val-required') === false) {
            elEnd.classList.add('hidden');
        }
        
        // Events
        link.addEventListener('click', (e) => {
            if (elEnd.hasAttribute('data-val-required')) {
                elEnd.focus();
                e.preventDefault();
                return;
            }
            if (elEnd.classList.contains('hidden')) {
                elEnd.classList.remove('hidden');
                // Add defalt value
                if (elStart.value !== '' && elEnd.value === '') {
                    let startDate = new Date(elStart.value);
                    if (elStart.type === 'datetime-local' && elEnd.type === 'datetime-local') {
                        startDate.setHours(startDate.getHours() + 1);
                        elEnd.value = `${startDate.toLocaleDateString('sv')}T${startDate.toLocaleTimeString('sv')}`;
                    }
                    else if (elStart.type === 'datetime-local' && elEnd.type === 'time') {
                        startDate.setHours(startDate.getHours() + 1);
                        elEnd.value = startDate.toLocaleTimeString('sv', { hour: '2-digit', minute: '2-digit' });
                    }
                    else if (elStart.type === 'date' && elEnd.type === 'date') {
                        startDate.setDate(startDate.getDate() + 1);
                        elEnd.value = startDate.toLocaleDateString('sv');
                    }
                }
            }
            else {
                elEnd.value = '';
                elEnd.classList.add('hidden');
            }
            dateTimeRange.display(elStart, elEnd, display);
            e.preventDefault();
        });
        elStart.addEventListener('change', () => {
            dateTimeRange.checkEnd(elStart, elEnd, display);
            dateTimeRange.display(elStart, elEnd, display);
        });
        elEnd.addEventListener('change', () => {
            dateTimeRange.checkStart(elStart, elEnd, display);
            dateTimeRange.display(elStart, elEnd, display);
        });
        dateTimeRange.display(elStart, elEnd, display);

        // Textbox
        if (el.hasAttribute('data-range-manual')) {
            dateTimeRange.parser.getFormat();
            // Textbox
            var textbox = document.createElement('input');
            textbox.type = 'text';
            //For development: textbox.placeholder = dateTimeRange.parser.formatString;
            textbox.placeholder = dateTimeRange.settings.text.enterManually
            var p = document.createElement('p');
            p.style.display = 'none';
            p.appendChild(textbox);
            el.insertAdjacentElement('afterbegin', p);
            // Label for start element
            var label = document.createElement('label');
            var a = document.createElement('a');
            a.setAttribute('href', '#');
            a.setAttribute('title', dateTimeRange.settings.text.enterManually);
            a.className = 'icon-keyboard';
            elStart.insertAdjacentElement('beforebegin', label);
            label.appendChild(elStart);
            label.appendChild(a);
            // Event for link
            a.addEventListener('click', function (e) {
                if (p.style.display === 'none') {
                    p.style.display = 'inline-flex'
                    textbox.focus();
                }
                else {
                    p.style.display = 'none';
                    textbox.value = '';
                }
                e.preventDefault();
            });
            // Event for textbox
            textbox.addEventListener('input', (e) => {
                if (e.target.value.length === 0) {
                    e.target.className = e.target.hasAttribute('data-val-required') ? 'input-validation-error' : '';
                    elStart.value = '';
                    elStart.dispatchEvent(new Event('change'));
                    return;
                }
                const result = this.parser.tryParse(e.target.value);
                // For development: console.log(date);
                if (!result) {
                    e.target.className = 'input-validation-error';
                    elStart.value = '';
                    elEnd.value = '';
                }
                else {
                    e.target.className = 'input-validation-valid';
                    switch (elStart.type) {
                        case 'datetime-local':
                            elStart.value = `${result.start.toLocaleDateString('sv')}T${result.start.toLocaleTimeString('sv')}`;
                            break;
                        case 'date':
                            elStart.value = result.start.toLocaleDateString('sv');
                            break;
                    }
                    if (result.end === null) {
                        elEnd.value = '';
                        elEnd.classList.add('hidden');
                    }
                    else {
                        switch (elEnd.type) {
                            case 'datetime-local':
                                elEnd.value = `${result.end.toLocaleDateString('sv')}T${result.end.toLocaleTimeString('sv')}`;
                                break;
                            case 'date':
                                elEnd.value = result.end.toLocaleDateString('sv');
                                break;
                            case 'time':
                                elEnd.value = result.end.toLocaleTimeString('sv', { hour: '2-digit', minute: '2-digit' });
                                break;
                        }
                        elEnd.classList.remove('hidden');
                    }
                }
                elStart.dispatchEvent(new Event('change'));
            });
            // Reset and hide textbox on blur
            textbox.addEventListener('blur', function (e) {
                textbox.value = '';
                p.style.display = 'none';
            });
        }
    },
    checkEnd: function (elStart, elEnd) {
        // Check the end date
        // - it can not be earlier than the start date
        // - if it is, then change it to one hour after
        if (!(elStart.type === 'datetime-local' || elStart.type === 'date')) {
            return;
        }
        if (elStart.value === '' && elEnd.classList.contains('hidden') === false) {
            elEnd.value = '';
            return;
        }
        if (elEnd.type === 'time') {
            return;
        }
        let update = false;
        if (elStart.value === '') {
            update = false;
        }
        else if (elEnd.value === '' && elEnd.classList.contains('hidden') === false) {
            update = true;
        }
        else {
            update = Date.parse(elEnd.value) < Date.parse(elStart.value);
        }
        if (update) {
            let startDate = new Date(elStart.value);
            if (elEnd.type === 'datetime-local') {
                startDate.setHours(startDate.getHours() + 1);
                elEnd.value = `${startDate.toLocaleDateString('sv')}T${startDate.toLocaleTimeString('sv')}`;
            }
            else if (elEnd.type === 'date') {
                startDate.setDate(startDate.getDate() + 1);
                elEnd.value = startDate.toLocaleDateString('sv');
            }
            elEnd.classList.remove('hidden');
        }
    },
    checkStart: function (elStart, elEnd) {
        // Check the start date
        // - it can not be earlier than the end date
        // - if it is, then change it to one hour before
        if (!(elStart.type === 'datetime-local' || elStart.type === 'date')) {
            return;
        }
        if (elEnd.type === 'time') {
            return;
        }
        let update = false;
        if (elEnd.value === '') {
            update = false;
        }
        else if (elStart.value === '') {
            update = true;
        }
        else {
            update = Date.parse(elStart.value) > Date.parse(elEnd.value);
        }
        if (update) {
            let endDate = new Date(elEnd.value);
            if (elStart.type === 'datetime-local') {
                endDate.setHours(endDate.getHours() - 1);
                elStart.value = `${endDate.toLocaleDateString('sv')}T${endDate.toLocaleTimeString('sv')}`;
            }
            else if (elStart.type === 'date') {
                endDate.setDate(endDate.getDate() - 1);
                elStart.value = endDate.toLocaleDateString('sv');
            }
        }
    },
    display: function (elStart, elEnd, elDisplay) {
        // Display the datetime range as text
        if (!elStart || !elEnd || !elDisplay) {
            return;
        }
        let result = null;
        if (elStart.value !== '' && (elStart.type === 'datetime-local' || elStart.type === 'date')) {
            const startDate = new Date(elStart.value);
            result = `<span style="text-transform: capitalize;">${startDate.toLocaleDateString(this.settings.locale, { weekday: 'long' })}</span> ${startDate.toLocaleDateString(this.settings.locale, { day: 'numeric', month: 'long', year: 'numeric' })}`;
            if (elStart.type === 'datetime-local') {
                result += `, ${startDate.toLocaleTimeString(this.settings.locale, this.settings.timeOptions)}`;
            }
            if (elEnd.value !== '' && (elEnd.type === 'datetime-local' || elEnd.type === 'date' || elEnd.type === 'time')) {
                if (elEnd.type === 'time') {
                    const endDate = new Date();
                    const timeArray = elEnd.value.split(":");
                    endDate.setHours(parseInt(timeArray[0]), parseInt(timeArray[1]), 0, 0);
                    result += `&nbsp;&ndash;&nbsp;${endDate.toLocaleTimeString(this.settings.locale, this.settings.timeOptions)}`;
                }
                else {
                    const endDate = new Date(elEnd.value);
                    const startDatePlusOneDay = new Date(startDate);
                    startDatePlusOneDay.setDate(startDate.getDate() + 1);
                    if (endDate > startDate && endDate < startDatePlusOneDay) {
                        if (elEnd.type === 'datetime-local') {
                            result += `&nbsp;&ndash;&nbsp;${endDate.toLocaleTimeString(this.settings.locale, this.settings.timeOptions)}`;
                        }
                    }
                    else {
                        result += `&nbsp;&ndash;&nbsp;<span style="text-transform: capitalize;">${endDate.toLocaleDateString(this.settings.locale, { weekday: 'long' })}</span> ${endDate.toLocaleDateString(this.settings.locale, { day: 'numeric', month: 'long', year: 'numeric' })}`;
                        if (elEnd.type === 'datetime-local') {
                            result += `, ${endDate.toLocaleTimeString(this.settings.locale, this.settings.timeOptions)}`;
                        }
                    }
                }
            }
        }
        elDisplay.innerHTML = result ? `<p class="comment icon-info" style="margin: var(--padding-buttons) 0 0 .5em;">${result}</p>` : '';
    },
    parser: {
        // Parse date and time from locale strings
        // - Needed for textbox
        formatString: null,
        // Get local formatstring
        getFormat: function () {
            var dateTimeValues = [
                [2010, 'yyyy'],
                [11, 'MM'],
                [12, 'dd'],
                [13, 'HH'],
                [14, 'mm'],
                [15, 'ss']
            ];
            var localeString = new Date(dateTimeValues[0][0], dateTimeValues[1][0] - 1, dateTimeValues[2][0], dateTimeValues[3][0], dateTimeValues[4][0], dateTimeValues[5][0]).toLocaleDateString(dateTimeRange.settings.locale, { hour: '2-digit', minute: '2-digit' });
            var localeFormatString = dateTimeValues.reduce((acc, [id, str]) => acc.replace(id, str), localeString);
            if (localeFormatString.includes('PM')) {
                var replaceValue = (dateTimeValues[3][0] - 12).toString().padStart(2, '0');
                localeFormatString = localeFormatString.replace(replaceValue, dateTimeValues[3][1]).replace('PM', '12H');
            }
            this.formatString = localeFormatString;
            // For development: console.log(`formatString = ${this.formatString}`);
        },
        tryParse: function (str) {

            // Validate input
            if (!str || str.length < 3) {
                return null;
            }

            // Get local formatstring (on first parsing attempt if not set before)
            if (!this.formatString) {
                this.getFormat();
            }

            // Validate formatstring
            if (!this.formatString) {
                console.error('Could not set format.');
                return null;
            }

            // Check if day is entered before month (according to the components locale)
            const dayBeforeMonth = this.formatString.indexOf('dd') < this.formatString.indexOf('MM');

            // Check if year is normally entered first (according to the components locale)
            const yearFirst = this.formatString.indexOf('yyyy') === 0;

            // Create regex pattern
            // https://regexr.com/8oleo
            const pattern = [
                ['(?<startDate>'], // Start date group start
                ['(?<startYear1group>(?<startYear1>\\d{4})[ /\\\\-])?'], // Start year - placed before day and month
                [`(?<start${dayBeforeMonth ? 'Day' : 'Month'}>\\d{1,2})[ /\\\\-](?<start${dayBeforeMonth ? 'Month' : 'Day'}>\\d{1,2})`], // Start month and start day (ín the same order as the local format string)
                ['(?<startYear2group>[ /\\\\-](?<startYear2>\\d{4}))?'], // Start year - placed after day and month
                [')?'], // Start date group end
                ['(?<startTime>[ ,]*(?<startHour>\\d{1,2})[:,]?(?<startMinute>(\\d{1,2}))?(?<start12Hgroup> *(?<start12H>[aApP][mM]) *)?)?'], // Start time group
                ['(?<endGroup> *- *'], // End date and time group start
                ['(?<endDate>'], // End date group start
                ['(?<endYear1group>(?<endYear1>\\d{4})[ /\\\\-])?'], // End year - placed before day and month)
                [`(?<end${dayBeforeMonth ? 'Day' : 'Month'}>\\d{1,2})[ /\\\\-](?<end${dayBeforeMonth ? 'Month' : 'Day'}>\\d{1,2})`], // End month and end day (ín the same order as the local format string)
                ['(?<endYear2group>[ /\\\\-](?<endYear2>\\d{4}))?'], // End year - placed after day and month
                [')?'], // End date group end
                ['(?<endTime>[ ,]*(?<endHour>\\d{1,2})[:,]?(?<endMinute>(\\d{1,2}))?(?<end12Hgroup> *(?<end12H>[aApP][mM]) *)?)?'], // End time group
                [')?'], // End date and time group end
            ].join('');

            // Create regex match
            const match = new RegExp(pattern).exec(str);
            if (match[0] === '') {
                // No match
                return null;
            }

            // Match found
            // For development: console.log(match);

            // Get current date and time
            const now = new Date();

            // Swap day and month In some rare situations
            // Example: Swedish locale, 2001-02-03 = February, 2/3 2001 = March
            const swapDayAndMonth = yearFirst == true && dayBeforeMonth === false && match.groups.startYear1 === undefined && match.groups.startMonth !== undefined && match.groups.startDay !== undefined;

            // Start date and time
            const startDate = new Date(
                match.groups.startYear1 ?? match.groups.startYear2 ?? match.groups.endYear1 ?? match.groups.endYear2 ?? now.getFullYear(),
                swapDayAndMonth ? match.groups.startDay - 1 : match.groups.startMonth ? match.groups.startMonth - 1 : now.getMonth(),
                swapDayAndMonth ? match.groups.startMonth : match.groups.startDay ?? now.getDate(),
                match.groups.startHour ?? 0,
                match.groups.startMinute ?? 0,
                0
            );

            // End date and time (optional)
            let endDate = null;
            if (match.groups.endDate !== undefined || match.groups.endTime !== undefined) {
                endDate = new Date(
                    match.groups.endYear1 ?? match.groups.endYear2 ?? startDate.getFullYear(),
                    swapDayAndMonth ? (match.groups.endDay !== undefined ? match.groups.endDay - 1 : startDate.getMonth()) : (match.groups.endMonth !== undefined ? match.groups.endMonth - 1 : startDate.getMonth()),
                    swapDayAndMonth ? (match.groups.endMonth !== undefined ? match.groups.endMonth : startDate.getDate()) : (match.groups.endDay !== undefined ? match.groups.endDay : startDate.getDate()),
                    match.groups.endHour ?? 0,
                    match.groups.endMinute ?? 0,
                    0
                );
            }

            // Adjust time for 12-hour format if necessary
            if (match.groups.start12H && match.groups.start12H.toLowerCase() === 'pm' && parseInt(match.groups.startHour) <= 12) {
                // Start date is in PM
                startDate.setHours(startDate.getHours() + 12);
            }
            else if (match.groups.start12H === undefined && match.groups.end12H && match.groups.end12H.toLowerCase() === 'pm' && parseInt(match.groups.startHour) <= 12) {
                // Start date has no 12-hour format, but end date is in PM. In this case, we assume that the start date is also in PM.
                startDate.setHours(startDate.getHours() + 12);
            }
            if (endDate !== null && match.groups.end12H && match.groups.end12H.toLowerCase() === 'pm' && parseInt(match.groups.endHour) <= 12) {
                // End date is in PM
                endDate.setHours(endDate.getHours() + 12);
            }

            // Adjust end date if it is earlier than or equal to the start date
            if (endDate !== null && endDate <= startDate) {
                if (match.groups.endDate === undefined) {
                    // No date was entered for the end date, but a time was entered. In this case, we assume that the end date is the next day.
                    endDate.setDate(endDate.getDate() + 1);
                }
                else if (match.groups.endYear1group === undefined && match.groups.endYear2group === undefined) {
                    // No year was entered for the end date, but a date was entered. In this case, we assume that the end date is the next year.
                    endDate.setFullYear(endDate.getFullYear() + 1);
                }
                else {
                    return null; // Invalid range: end date is earlier than or equal to start date
                }
            }

            return { start: startDate, end: endDate };
        }
    }
};

// Create objects
document.addEventListener("DOMContentLoaded", (event) => {
    (function () {
        // Find all elements
        let els = document.querySelectorAll('.datetime-range');
        for (var el of els) {
            dateTimeRange.create(el);
        }
    })();
    console.log("Datetime ranges ready.");
});
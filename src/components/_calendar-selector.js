/*---------------------------------------------------------------------------*\

    Calendar selector

    Enchanced user interface for selecting a range of dates.

    Features:

    - Generates a calendar user interface for visualizing and selecting a
      range of dates (start and end)
    - Connects to two input fields; start and end (hidden or date)
    - Can be used to select days, weeks or months
    - Navigation to browse dates in the calendar
    - Add text to the dates with values from an API
    - Keeps display state between page loads (in session storage)
    - Support for component: tooltip.js
    - Supports multiple components
    - Support for globalization (change language)
    - No dependencies

\*---------------------------------------------------------------------------*/

const calendarSelector = function (config) {

    // Elements associated with the component
    this.elements = {
        // The target element where the UI is created
        target: null,
        // The element that holds the start date
        start: null,
        // The element that holds the end date
        end: null
    };

    // Locale
    this.locale = 'en-GB';

    // Current year of the calendar
    this.year = -1;

    // Current month of the calendar
    this.month = -1;

    // The UI (generated)
    this.UI = {
        element: null,
        text: {
            week: 'week',
            month: 'month',
            year: 'year',
            reset: 'reset',
            next: 'next',
            previous: 'previous',
            select: 'select',
            today: 'today',
            tomorrow: 'tomorrow',
            yesterday: 'yesterday',
            thisWeekend: 'this weekend',
            nextWeekend: 'next weekend',
            lastWeekend: 'last weekend',
            thisWeek: 'this week',
            nextWeek: 'next week',
            lastWeek: 'last week',
            thisMonth: 'this month',
            nextMonth: 'next month',
            lastMonth: 'last month',
            all: 'all'
        },
        events: {
            onChange: null
        }
    }

    // State key - used in sessionStorage to preserve the display state of the calendar between page loads
    this.stateKey = null;

    // Selected date range
    this.select = (d) => {
        // Select date (start or end)
        if (this.selection.start !== null && (this.selection.end === null || this.selection.end === this.selection.start)) {
            if (d === this.selection.start) {
                this.selection.end = d; // Select end date on double select
            }
            else if (new Date(d) < new Date(this.selection.start)) {
                this.selection.end = this.selection.start;
                this.selection.start = d;
            }
            else {
                this.selection.end = d;
            }
        }
        else {
            this.selection.start = d;
            this.selection.end = null;
        }
        this.selection.render();
    }
    this.selectRange = (start, end) => {
        if (this.selection.start !== null && this.selection.end !== null && this.selection.start === start && this.selection.end === end) {
            this.selection.start = null;
            this.selection.end = null;
        }
        else {
            this.selection.start = null;
            this.selection.end = null;
            this.select(start);
            this.select(end);
        }
        this.selection.render();
    }
    this.selection = {
        start: null,
        end: null,
        render: () => {
            // Mark selected dates
            // Clear previous selection
            this.UI.element.querySelectorAll('div.selected').forEach((link) => { link.classList.remove('selected'); });
            if (this.selection.start === null) {
            }
            else if (this.selection.end === null) {
                // Single date
                const el = this.UI.element.querySelector(`div[data-date="${this.selection.start}"]`);
                if (el) {
                    el.classList.add('selected');
                }
            }
            else if (new Date(this.selection.start) <= new Date(this.selection.end)) {
                // Multiple dates
                let days = [];
                for (let i = new Date(this.selection.start); i <= new Date(this.selection.end); i.setDate(i.getDate() + 1)) {
                    days.push(this.helperFunctions.toLocalISODateString(new Date(i)));
                }
                days.forEach((dateString) => {
                    const el = this.UI.element.querySelector(`div[data-date="${dateString}"]`);
                    if (el) {
                        el.classList.add('selected');
                    }
                });
            }
        },
        transferToInputElements: () => {
            // Transfer selected values to input elements
            this.elements.start.value = this.selection.start === null ? '' : this.helperFunctions.toLocalISODateString(new Date(this.selection.start));
            this.elements.end.value = this.selection.end === null ? '' : this.helperFunctions.toLocalISODateString(new Date(this.selection.end));
        }
    }

    // API (data to populate the calendar with)
    this.API = {
        url: '',
        parameters: {
            year: () => this.year,
            month: () => this.month
        },
        parse: (record) => ({
            date: record.date, // Format: yyyy-MM-dd (string)
            text: typeof record.count === 'number' && record.count > 0 ? `${record.count} record${record.count === 1 ? "" : "s"}` : null
        }),
        renameParameter: (oldKey, newKey) => {
            if (!oldKey || !newKey) {
                retrn;
            }
            delete Object.assign(this.API.parameters, { [newKey]: this.API.parameters[oldKey] })[oldKey];
        },
        getData: async () => {
            if (!this.API.url) {
                return;
            }
            // Clear the old data
            this.UI.element.querySelectorAll('div[data-date][data-tooltip]').forEach((el) => {
                el.removeAttribute('data-tooltip');
            });
            // Modify url
            const url = this.API.url.startsWith('http') ? new URL(this.API.url) : new URL(this.API.url, window.location.origin);
            // Add parameters
            for (const [key, value] of Object.entries(this.API.parameters)) {
                if (typeof (value) === 'function') {
                    url.searchParams.set(key, value(this));
                }
                else {
                    url.searchParams.set(key, value);
                }
            }
            // Get the data from the API
            try {
                const response = await fetch(url);
                if (!response.ok) {
                    throw new Error(`response status: ${response.status}`);
                }
                const result = await response.json();
                result.forEach((m) => {
                    const obj = this.API.parse(m);
                    const el = this.UI.element.querySelector(`div[data-date="${obj.date}"]`);
                    if (el && obj.date && obj.text) {
                        el.setAttribute('data-tooltip', obj.text);
                    }
                });
            } catch (error) {
                console.error(`Failed to load data from API (${error.message}).`);
            }
        }
    };

    // Render a calendar
    this.render = (y, m) => {
        // Set dates
        this.year = !y ? new Date().getFullYear() : y;
        this.month = !m ? new Date().getMonth() + 1 : m;
        // Calculate dates
        // Dates for the month
        const startOfMonth = new Date(this.year, this.month - 1, 1);
        const endOfMonth = new Date(this.year, this.month, 0);
        // Dates for the calendar
        // - Start (monday)
        const startOfMonthDOW = startOfMonth.getDay();
        const startCalendar = new Date(startOfMonth);
        if (startOfMonthDOW > 1) {
            startCalendar.setDate(startCalendar.getDate() - (startOfMonthDOW - 1));
        }
        else if (startOfMonthDOW === 0) {
            startCalendar.setDate(startCalendar.getDate() - 6);
        }
        // Debug: console.log(`startOfMonth: ${startOfMonth},  startOfMonthDOW: ${startOfMonthDOW}, startCalendar: ${startCalendar}`);
        // - End (sunday)
        const endOfMonthDOW = endOfMonth.getDay();
        const endCalendar = new Date(endOfMonth);
        if (endOfMonthDOW > 0) {
            endCalendar.setDate(endCalendar.getDate() + (7 - endOfMonthDOW));
        }
        // Debug: console.log(`endOfMonth: ${endOfMonth},  endOfMonthDOW: ${endOfMonthDOW}, endCalendar: ${endCalendar}`);
        // Show today?
        let today = new Date();
        today.setHours(0, 0, 0, 0);
        const showToday = today >= startCalendar && today <= endCalendar;
        // Days
        const days = [];
        for (let d = startCalendar; d <= endCalendar; d.setDate(d.getDate() + 1)) {
            days.push(new Date(d));
        }
        // Debug: console.log(days);
        // Create UI?
        if (this.UI.element === null) {
            this.UI.element = document.createElement('div');
            this.UI.element.className = 'data list calendar-selector';
            this.UI.element.innerHTML = `<header class="align header"><h5></h5><a href="#" title="${this.helperFunctions.capitalize(this.UI.text.previous)} ${this.UI.text.month}" class="icon-keyboard_arrow_left"></a><a href="#" title="${this.helperFunctions.capitalize(this.UI.text.next)} ${this.UI.text.month}" class="icon-keyboard_arrow_right"></a><details><summary></summary><nav><a href="#" class="icon-restart">${this.helperFunctions.capitalize(this.UI.text.reset)}</a><hr /><a href="#" class="icon-keyboard_arrow_right" title="${this.helperFunctions.capitalize(this.UI.text.next)} ${this.UI.text.year}">${this.helperFunctions.capitalize(this.UI.text.year)}</a><a href="#" class="icon-keyboard_arrow_left" title="${this.helperFunctions.capitalize(this.UI.text.previous)} ${this.UI.text.year}">${this.helperFunctions.capitalize(this.UI.text.year)}</a><hr /><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.today)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.tomorrow)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.yesterday)}</a><hr /><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.thisWeekend)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.nextWeekend)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.lastWeekend)}</a><hr /><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.thisWeek)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.nextWeek)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.lastWeek)}</a><hr /><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.thisMonth)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.nextMonth)}</a><a href="#" class="icon-select">${this.helperFunctions.capitalize(this.UI.text.lastMonth)}</a></nav></details></header>`;
            this.UI.element.style.setProperty('--columns', 8);
            this.elements.target.append(this.UI.element);
            const els = this.UI.element.querySelectorAll('a');
            els[0].addEventListener('click', (e) => {
                if (this.month === 1) {
                    this.render(this.year - 1, 12);
                }
                else {
                    this.render(this.year, this.month - 1);
                }
                e.preventDefault();
            });
            els[1].addEventListener('click', (e) => {
                if (this.month === 12) {
                    this.render(this.year + 1, 1);
                }
                else {
                    this.render(this.year, this.month + 1);
                }
                e.preventDefault();
            });
            els[2].addEventListener('click', (e) => {
                // Reset
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                e.preventDefault();
                // Reset selection
                this.selection.start = null;
                this.selection.end = null;
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                // Render
                this.render();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[3].addEventListener('click', (e) => {
                this.render(this.year + 1, this.month);
                e.preventDefault();
            });
            els[4].addEventListener('click', (e) => {
                this.render(this.year - 1, this.month);
                e.preventDefault();
            });
            els[5].addEventListener('click', (e) => {
                // Today
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                this.helperFunctions.clearSelectAndRenderIfNeeded(new Date());
                this.selection.transferToInputElements();
                e.preventDefault();
                e.currentTarget.closest('details').open = false;
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[6].addEventListener('click', (e) => {
                // Tomorrow
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let d = new Date();
                d.setDate(d.getDate() + 1);
                this.helperFunctions.clearSelectAndRenderIfNeeded(d);
                this.selection.transferToInputElements();
                e.preventDefault();
                e.currentTarget.closest('details').open = false;
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[7].addEventListener('click', (e) => {
                // Yesterday
                const previousStart = this.selection.start;
                const previousEnd = this.selection.end;
                let d = new Date();
                d.setDate(d.getDate() - 1);
                this.helperFunctions.clearSelectAndRenderIfNeeded(d);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[8].addEventListener('click', (e) => {
                // This weekend
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                const DOW = start.getDay();
                if (DOW === 6) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 1);
                }
                else {
                    start.setDate(start.getDate() + (6 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 1);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[9].addEventListener('click', (e) => {
                // Next weekend
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                start.setDate(start.getDate() + 7);
                const DOW = start.getDay();
                if (DOW === 6) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 1);
                }
                else {
                    start.setDate(start.getDate() + (6 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 1);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[10].addEventListener('click', (e) => {
                // Previous weekend
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                start.setDate(start.getDate() - 7);
                const DOW = start.getDay();
                if (DOW === 6) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 1);
                }
                else {
                    start.setDate(start.getDate() + (6 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 1);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[11].addEventListener('click', (e) => {
                // This week
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                const DOW = start.getDay();
                if (DOW === 1) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 6);
                }
                else {
                    start.setDate(start.getDate() + (1 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 6);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[12].addEventListener('click', (e) => {
                // Next week
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                start.setDate(start.getDate() + 7);
                const DOW = start.getDay();
                if (DOW === 1) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 6);
                }
                else {
                    start.setDate(start.getDate() + (1 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 6);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[13].addEventListener('click', (e) => {
                // Last week
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                let start = new Date();
                start.setDate(start.getDate() - 7);
                const DOW = start.getDay();
                if (DOW === 1) {
                }
                else if (DOW === 0) {
                    start.setDate(start.getDate() - 6);
                }
                else {
                    start.setDate(start.getDate() + (1 - DOW));
                }
                let end = new Date(start);
                end.setDate(end.getDate() + 6);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[14].addEventListener('click', (e) => {
                // This month
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                const d = new Date();
                const start = new Date(d.getFullYear(), d.getMonth(), 1);
                const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[15].addEventListener('click', (e) => {
                // Next month
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                const d = new Date();
                const start = new Date(d.getFullYear(), d.getMonth() + 1, 1);
                const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            els[16].addEventListener('click', (e) => {
                // Last month
                const previousStart = this.selection.start; // Prevent unnecessary form submit
                const previousEnd = this.selection.end; // Prevent unnecessary form submit
                const d = new Date();
                const start = new Date(d.getFullYear(), d.getMonth() - 1, 1);
                const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
                this.helperFunctions.clearSelectAndRenderIfNeeded(start, end);
                this.selection.transferToInputElements();
                e.currentTarget.closest('details').open = false;
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
        }
        // Header text
        this.UI.element.querySelector('h5').textContent = startOfMonth.toLocaleDateString(this.locale, { month: 'long', year: 'numeric' });
        // Days
        this.UI.element.querySelectorAll('div').forEach(e => e.remove());
        let html = `<div class="item headings"><div class="icon-select" data-date-start="${this.helperFunctions.toLocalISODateString(days[0])}" data-date-end="${this.helperFunctions.toLocalISODateString(days[days.length - 1])}" tabindex="0" title="${this.helperFunctions.capitalize(this.UI.text.select)} ${this.UI.text.all}"></div>`;
        for (let i = 0; i < 7; i++) {
            html += `<div title="${this.helperFunctions.capitalize(days[i].toLocaleDateString(this.locale, { weekday: 'long' }))}">${days[i].toLocaleDateString(this.locale, { weekday: 'short' }).substring(0, 2)}</div>`;
        }
        html += '</div>';
        days.forEach((d, i) => {
            if (i % 7 === 0) {
                if (i > 0) {
                    html += '</div>';
                }
                let endOfWeek = new Date(d);
                endOfWeek.setDate(endOfWeek.getDate() + 6);
                html += `<div class="item"><div data-date-start="${this.helperFunctions.toLocalISODateString(d)}" data-date-end="${this.helperFunctions.toLocalISODateString(endOfWeek)}" tabindex="0" title="${this.helperFunctions.capitalize(this.UI.text.week)} ${this.helperFunctions.getWeek(d)}">${this.UI.text.week.substring(0, 1).toLowerCase()}${this.helperFunctions.getWeek(d)}</div>`;
            }
            const classNames = d.getMonth() === this.month - 1 ? [] : ['thin', 'light'];
            if (showToday && today.getTime() === d.getTime()) {
                classNames.push('today');
                html += `<div${classNames.length > 0 ? ' class="' + classNames.join(' ') + '"' : ''} data-date="${this.helperFunctions.toLocalISODateString(d)}" tabindex="0"><span>${d.getDate()}</span></div>`;
            }
            else {
                html += `<div${classNames.length > 0 ? ' class="' + classNames.join(' ') + '"' : ''} data-date="${this.helperFunctions.toLocalISODateString(d)}" tabindex="0">${d.getDate()}</div>`;
            }
        });
        html += '</div>';
        this.UI.element.insertAdjacentHTML('beforeend', html);
        this.UI.element.querySelectorAll('div[data-date]').forEach((el) => {
            el.addEventListener('click', (e) => {
                this.select(e.currentTarget.getAttribute('data-date'));
                this.selection.transferToInputElements();
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    this.select(e.currentTarget.getAttribute('data-date'));
                    this.selection.transferToInputElements();
                    // Fire onChange event
                    if (this.UI.events.onChange) {
                        this.UI.events.onChange(this);
                    }
                }
                else if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) {
                    this.selectRange(days[0].toLocaleDateString(this.locale), days[days.length - 1].toLocaleDateString(this.locale));
                    this.selection.transferToInputElements();
                    e.preventDefault();
                    // Fire onChange event
                    if (this.UI.events.onChange) {
                        this.UI.events.onChange(this);
                    }
                }
                else {
                    let pos;
                    switch (e.key) {
                        case 'ArrowUp':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row - 1, pos.col);
                            break;
                        case 'ArrowDown':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row + 1, pos.col);
                            break;
                        case 'ArrowLeft':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row, pos.col - 1);
                            break;
                        case 'ArrowRight':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row, pos.col + 1);
                            break;
                    }
                }
            });
        });
        this.UI.element.querySelectorAll('div[data-date-start]').forEach((el) => {
            el.addEventListener('click', (e) => {
                this.selectRange(e.currentTarget.getAttribute('data-date-start'), e.currentTarget.getAttribute('data-date-end'));
                this.selection.transferToInputElements();
                e.preventDefault();
                // Fire onChange event
                if (this.UI.events.onChange) {
                    this.UI.events.onChange(this);
                }
            });
            el.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    this.selectRange(e.currentTarget.getAttribute('data-date-start'), e.currentTarget.getAttribute('data-date-end'));
                    this.selection.transferToInputElements();
                    e.preventDefault();
                    // Fire onChange event
                    if (this.UI.events.onChange) {
                        this.UI.events.onChange(this);
                    }
                }
                else if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) {
                    this.selectRange(days[0].toLocaleDateString(this.locale), days[days.length - 1].toLocaleDateString(this.locale));
                    this.selection.transferToInputElements();
                    e.preventDefault();
                    // Fire onChange event
                    if (this.UI.events.onChange) {
                        this.UI.events.onChange(this);
                    }
                }
                else {
                    let pos;
                    switch (e.key) {
                        case 'ArrowUp':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row - 1, pos.col);
                            break;
                        case 'ArrowDown':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row + 1, pos.col);
                            break;
                        case 'ArrowLeft':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row, pos.col - 1);
                            break;
                        case 'ArrowRight':
                            pos = this.helperFunctions.getPosition(e.currentTarget);
                            this.helperFunctions.setFocus(pos.row, pos.col + 1);
                            break;
                    }
                }
            });
        });
        // Save state (in session storage)
        if (this.stateKey) {
            sessionStorage.setItem(this.stateKey, JSON.stringify({ year: this.year, month: this.month }));
        }
        // Render selection
        this.selection.render();
        // Get data from API (if configured)
        this.API.getData();
    };

    // Helper functions
    this.helperFunctions = {
        getWeek: (date) => {
            let d = new Date(date);
            d.setHours(0, 0, 0, 0);
            // Thursday in current week decides the year.
            d.setDate(date.getDate() + 3 - (d.getDay() + 6) % 7);
            // January 4 is always in week 1.
            let week1 = new Date(d.getFullYear(), 0, 4);
            // Adjust to Thursday in week 1 and count number of weeks from date to week1.
            return 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
        },
        getPosition: (el) => {
            const item = el.closest('div.item');
            const rows = this.UI.element.querySelectorAll('div.item:not(.headings)');
            const cols = item.children;
            return { row: [...rows].indexOf(item), col: [...cols].indexOf(el) };
        },
        setFocus: (row, col) => {
            if (row < 0 || col < 0) {
                return;
            }
            const rows = this.UI.element.querySelectorAll('div.item:not(.headings)');
            if (row >= rows.length) {
                return;
            }
            const cols = rows[row].children;
            if (col >= cols.length) {
                return;
            }
            cols[col].focus();
        },
        toLocalISODateString: (d) => {
            // https://stackoverflow.com/questions/49330139/date-toisostring-but-local-time-instead-of-utc
            const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
            return localDate.toISOString().substring(0, 10);
        },
        capitalize: (s) => {
            return (!s || s.length < 1 ? '' : s.substring(0, 1).toUpperCase()) + (s.length > 1 ? s.substring(1) : '');
        },
        clearSelectAndRenderIfNeeded: (start, end) => {
            const m = start.getMonth() + 1;
            const y = start.getFullYear();
            if (this.year !== y || this.month !== m) {
                this.render(y, start.getMonth() + 1);
            }
            this.selection.start = null;
            this.selection.end = null;
            if (!end) {
                this.select(this.helperFunctions.toLocalISODateString(start));
            }
            else {
                this.selectRange(this.helperFunctions.toLocalISODateString(start), this.helperFunctions.toLocalISODateString(end));
            }
        }
    }

    // Constructor function
    this.constructor = (configuration) => {
        // Validate configuration
        // Target element
        if (typeof configuration.target === 'object' && configuration.target.matches && configuration.target.matches('div,section')) {
            this.elements.target = configuration.target;
        }
        else {
            console.error('Calendar selector error: 🚩 Target element is not configured correctly.');
            return;
        }
        // Start element
        if (typeof configuration.start === 'object' && configuration.start.matches && configuration.start.matches('input[type="hidden"],input[type="date"]')) {
            this.elements.start = configuration.start;
        }
        else {
            console.error('Calendar selector error: 🚩 Start element is not configured correctly.');
            return;
        }
        // End element
        if (typeof configuration.end === 'object' && configuration.end.matches && configuration.end.matches('input[type="hidden"],input[type="date"]')) {
            this.elements.end = configuration.end;
        }
        else {
            console.error('Calendar selector error: 🚩 End element is not configured correctly.');
            return;
        }
        // Locale
        if (typeof configuration.locale === 'string') {
            this.locale = configuration.locale;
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

        // Text
        // Shorthand: Swedish
        if (this.locale === 'sv-SE') {
            this.UI.text.week = 'vecka';
            this.UI.text.month = 'månad';
            this.UI.text.year = 'år';
            this.UI.text.reset = 'nollställ';
            this.UI.text.next = 'nästa';
            this.UI.text.previous = 'föregående';
            this.UI.text.select = 'välj';
            this.UI.text.today = 'idag';
            this.UI.text.tomorrow = 'imorgon';
            this.UI.text.yesterday = 'igår';
            this.UI.text.thisWeekend = 'den här helgen';
            this.UI.text.nextWeekend = 'nästa helg';
            this.UI.text.lastWeekend = 'förra helgen';
            this.UI.text.thisWeek = 'den här veckan';
            this.UI.text.nextWeek = 'nästa vecka';
            this.UI.text.lastWeek = 'förra veckan';
            this.UI.text.thisMonth = 'den här månaden';
            this.UI.text.nextMonth = 'nästa månad';
            this.UI.text.lastMonth = 'förra månaden';
            this.UI.text.all = 'alla';
        }
        // Custom globalization (any language)
        if (typeof (configuration.text) === 'object') {
            for (let prop in configuration.text) {
                if (prop in this.UI.text) {
                    this.UI.text[prop] = configuration.text[prop];
                }
            }
        }

        // State key - to preserve the display state of the calendar between page loads
        this.stateKey = window.location.pathname + '#' + this.elements.target.id;

        // Remove state if the document is not requested by itself (reset on open)
        if (document.referrer !== '' && sessionStorage.getItem(this.stateKey) && new URL(document.referrer).pathname !== window.location.pathname) {
            sessionStorage.removeItem(this.stateKey);
        }

        // Hide the start and end elements
        this.elements.start.classList.add('hidden');
        this.elements.end.classList.add('hidden');

        // Default display (keep state)
        if (sessionStorage.getItem(this.stateKey)) {
            const state = JSON.parse(sessionStorage.getItem(this.stateKey));
            this.render(state.year, state.month);
        }
        else {
            // No state
            this.render();
        }

        // Default selection
        if (this.elements.start.value !== '' && this.elements.end.value !== '') {
            this.selectRange(this.elements.start.value, this.elements.end.value);
        }
        else if (this.elements.start.value !== '') {
            this.select(this.elements.start.value, this.elements.end.value);
        }
        else if (this.elements.end.value !== '') {
            this.select(this.elements.end.value);
        }

        // Start and end element events 
        this.elements.start.addEventListener('change', () => {
            this.selectRange(this.elements.start.value, this.elements.end.value);
        });
        this.elements.end.addEventListener('change', () => {
            this.selectRange(this.elements.start.value, this.elements.end.value);
        });

        // Callback function: onChange
        if (typeof (configuration.onChange) === 'function') {
            this.UI.events.onChange = configuration.onChange;
        }

        // Callback function: onLoad
        if (typeof configuration.onLoad === 'function') {
            configuration.onLoad(this);
        }

        // Announce ready
        console.log('Calendar selector ready.');
    }

    document.addEventListener("DOMContentLoaded", (event) => {
        this.constructor(config);
    });
}
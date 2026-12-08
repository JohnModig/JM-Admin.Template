/*---------------------------------------------------------------------------*\

    Changes

    Used for edit pages. Warn about unsaved changes when a user leaves the 
    page.

    Features:

    - Uses the browser's native dialog (and language) to warn for unsaved changes.
    - Can be modified to control specific elements.

\*---------------------------------------------------------------------------*/

const Change = {
    // Flag to track if changes have been made
    hasChanged: false,
    selectors: {
        // Elements for change event
        change: 'article input, article textarea, article select',
        // Elements for submit event
        submit: 'article form'
    }
};
// Create event listeners
document.addEventListener("DOMContentLoaded", (event) => {
    (function () {
        // Find all elements for change event
        let els = document.querySelectorAll(Change.selectors.change);
        for (var el of els) {
            el.addEventListener('change', function () { Change.hasChanged = true; });
        }
        // Find all elements for submit event
        els = document.querySelectorAll(Change.selectors.submit);
        for (var el of els) {
            el.addEventListener('submit', function () { Change.hasChanged = false; });
        }
        // Add event listener to window beforeunload
        window.addEventListener('beforeunload', (e) => {
            if (Change.hasChanged) {
                // Recommended
                e.preventDefault();
                // Included for legacy support, e.g. Chrome/Edge < 119
                e.returnValue = true;
            }
        });
    })();
});
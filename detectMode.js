/**
 * @title Auto AE detectMode.js
 * @author K
 * @version 1.0.0
 */

function detectMode(urlInput, validTabs) {
    // Define exact pathname-to-mode mappings
    const SEGMENT_MODE_MAP = {
        "/student/dictan-r/": "V",
        "/student/sorting/": "G",
        "/student/dictation/": "D",
        "/student/listan/": "L",
        "/student/selectedtraining/reading/": "R"
    };

    let fullPath = "";
    if (typeof urlInput === "string") {
        try {
            const parsed = new URL(urlInput, window.location.origin);
            fullPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
        } catch (e) {
            fullPath = urlInput;
        }
    } else if (urlInput && typeof urlInput === "object") {
        fullPath = `${urlInput.pathname || ""}${urlInput.search || ""}${urlInput.hash || ""}`;
    }

    // Normalize case and ensure trailing slash for boundary matching
    const normalized = fullPath.toLowerCase().endsWith("/")
        ? fullPath.toLowerCase()
        : `${fullPath.toLowerCase()}/`;

    for (const [segment, mode] of Object.entries(SEGMENT_MODE_MAP)) {
        if (normalized.includes(segment) && validTabs.includes(mode)) {
            return mode;
        }
    }
    return null;
}

// timer modify bridge

(function() {
    const DEFAULT_TIME_RANGE = { timeMin: 10.0, timeMax: 25.0 };

    function sendTimeRangeToMain(timeMin, timeMax) {
        window.postMessage({
            type: 'SET_TIME_RANGE',
            timeMin: Number(timeMin),
            timeMax: Number(timeMax)
        }, location.origin);
    }

    // Send initial values on load
    chrome.storage.local.get(DEFAULT_TIME_RANGE, (data) => {
        sendTimeRangeToMain(data.timeMin, data.timeMax);
    });

    // Sync immediately when popup.js updates storage
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && (changes.timeMin || changes.timeMax)) {
            chrome.storage.local.get(DEFAULT_TIME_RANGE, (data) => {
                sendTimeRangeToMain(data.timeMin, data.timeMax);
            });
        }
    });
})();
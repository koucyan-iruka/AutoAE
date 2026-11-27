/**
 * @title Auto AE detectMode.js
 * @author K
 * @version 1.4.2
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
    const VALID_MODES = ["V", "G", "D", "L", "R"];
    const DEFAULT_MODE_RANGES = {
        V_S1: { min: 1, max: 4 },
        V_S2: { min: 3, max: 8 },
        G: { min: 9, max: 25 },
        D: { min: 7, max: 15 },
        L: { min: 7, max: 16 },
        R: { min: 10, max: 15 }
    };

    function getUrlForDetection() {
        try {
            if (window.top && window.top !== window && window.top.location.href) {
                const topDetected = detectMode(window.top.location.href, VALID_MODES);
                if (topDetected) {
                    return window.top.location.href;
                }
            }
        } catch (e) {
            // Ignore cross-origin frame access error
        }
        return window.location.href;
    }

    function resolveTimeMode(storedLastMode) {
        const targetUrl = getUrlForDetection();
        const baseMode = detectMode(targetUrl, VALID_MODES) || storedLastMode || "V";

        if (baseMode === "V") {
            const urlsToCheck = [window.location.href];
            try {
                if (window.top && window.top !== window) {
                    urlsToCheck.push(window.top.location.href);
                }
            } catch (e) {
                // Ignore cross-origin frame access error
            }

            // Check wdType query parameter case-insensitively
            for (const u of urlsToCheck) {
                try {
                    const parsed = new URL(u, window.location.origin);
                    for (const [key, val] of parsed.searchParams.entries()) {
                        if (key.toLowerCase() === "wdtype" && val === "2") {
                            return "V_S2";
                        }
                    }
                } catch (e) {
                    // Ignore invalid URL
                }
            }
            return "V_S1";
        }

        return baseMode;
    }

    function pushConfigToMain() {
        chrome.storage.local.get({ modeTimeRanges: DEFAULT_MODE_RANGES, lastMode: "V" }, (data) => {
            const ranges = { ...DEFAULT_MODE_RANGES, ...data.modeTimeRanges };
            const activeMode = resolveTimeMode(data.lastMode);
            window.postMessage({
                type: "SET_TIME_CONFIG",
                ranges: ranges,
                activeMode: activeMode
            }, location.origin);
        });
    }

    // Send on initial load
    pushConfigToMain();

    // Reply immediately when TimeGenerator.js finishes loading in MAIN world
    window.addEventListener("message", (ev) => {
        if (ev.source === window && ev.origin === location.origin && ev.data?.type === "TIME_GEN_READY") {
            pushConfigToMain();
        }
    });

    // Sync immediately when storage updates (popup or overlay tab click)
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && (changes.modeTimeRanges || changes.lastMode)) {
            pushConfigToMain();
        }
    });
})();
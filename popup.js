/**
 * @title Auto AE popup.js
 * @author K
 * @version 1.3.1
 */

const toggleAutoShow = document.getElementById("toggleAutoShow");
const selectUiSize = document.getElementById("selectUiSize");
const toggleDModeWithMiss = document.getElementById("toggleDModeWithMiss");

const TIME_MODES = ["V_S1", "V_S2", "G", "D", "L", "R"];

const DEFAULT_SETTINGS = {
    autoShow: true,
    uiSize: "medium",
    dModeWithMiss: false,
    modeTimeRanges: {
        V_S1: { min: 1, max: 4 },
        V_S2: { min: 3, max: 8 },
        G: { min: 9, max: 25 },
        D: { min: 7, max: 15 },
        L: { min: 7, max: 16 },
        R: { min: 10, max: 15 }
    }
};

let currentRanges = structuredClone(DEFAULT_SETTINGS.modeTimeRanges);

// Load saved settings
chrome.storage.local.get(DEFAULT_SETTINGS, (data) => {
    toggleAutoShow.checked = data.autoShow;
    selectUiSize.value = data.uiSize;
    toggleDModeWithMiss.checked = data.dModeWithMiss;

    currentRanges = { ...DEFAULT_SETTINGS.modeTimeRanges, ...data.modeTimeRanges };

    TIME_MODES.forEach((mode) => {
        const minEl = document.getElementById(`timeMin_${mode}`);
        const maxEl = document.getElementById(`timeMax_${mode}`);
        if (minEl && maxEl) {
            minEl.value = currentRanges[mode].min;
            maxEl.value = currentRanges[mode].max;
        }
    });
});

// Save toggles and select
toggleAutoShow.addEventListener("change", () => {
    chrome.storage.local.set({ autoShow: toggleAutoShow.checked });
});

selectUiSize.addEventListener("change", () => {
    chrome.storage.local.set({ uiSize: selectUiSize.value });
});

toggleDModeWithMiss.addEventListener("change", () => {
    chrome.storage.local.set({ dModeWithMiss: toggleDModeWithMiss.checked });
});

// Save mode-specific time ranges
TIME_MODES.forEach((mode) => {
    const minEl = document.getElementById(`timeMin_${mode}`);
    const maxEl = document.getElementById(`timeMax_${mode}`);

    if (minEl) {
        minEl.addEventListener("change", () => {
            const val = parseFloat(minEl.value);
            if (!isNaN(val)) {
                currentRanges[mode].min = val;
                chrome.storage.local.set({ modeTimeRanges: currentRanges });
            }
        });
    }

    if (maxEl) {
        maxEl.addEventListener("change", () => {
            const val = parseFloat(maxEl.value);
            if (!isNaN(val)) {
                currentRanges[mode].max = val;
                chrome.storage.local.set({ modeTimeRanges: currentRanges });
            }
        });
    }
});
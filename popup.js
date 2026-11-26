/**
 * @title Auto AE popup.js
 * @author K
 * @version 1.1.1
 */

const toggleAutoShow = document.getElementById("toggleAutoShow");
const selectUiSize = document.getElementById("selectUiSize");
const toggleDModeWithMiss = document.getElementById("toggleDModeWithMiss");
const inputTimeMin = document.getElementById("inputTimeMin");
const inputTimeMax = document.getElementById("inputTimeMax");

const DEFAULT_SETTINGS = {
    autoShow: true,
    uiSize: "medium",
    dModeWithMiss: false,
    timeMin: 10.0,
    timeMax: 25.0
};

// Load saved settings
chrome.storage.local.get(DEFAULT_SETTINGS, (data) => {
    toggleAutoShow.checked = data.autoShow;
    selectUiSize.value = data.uiSize;
    toggleDModeWithMiss.checked = data.dModeWithMiss;
    inputTimeMin.value = data.timeMin;
    inputTimeMax.value = data.timeMax;
});

// Save on change
toggleAutoShow.addEventListener("change", () => {
    chrome.storage.local.set({ autoShow: toggleAutoShow.checked });
});

selectUiSize.addEventListener("change", () => {
    chrome.storage.local.set({ uiSize: selectUiSize.value });
});

toggleDModeWithMiss.addEventListener("change", () => {
    chrome.storage.local.set({ dModeWithMiss: toggleDModeWithMiss.checked });
});

inputTimeMin.addEventListener("change", () => {
    const val = parseFloat(inputTimeMin.value);
    if (!isNaN(val)) {
        chrome.storage.local.set({ timeMin: val });
    }
});

inputTimeMax.addEventListener("change", () => {
    const val = parseFloat(inputTimeMax.value);
    if (!isNaN(val)) {
        chrome.storage.local.set({ timeMax: val });
    }
});
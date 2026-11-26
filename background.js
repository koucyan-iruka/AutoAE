/**
 * @title Auto AE background.js
 * @author K
 * @version 1.1.0
 */

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.url) {
        chrome.tabs.sendMessage(tabId, {
            type: "URL_CHANGED",
            url: changeInfo.url
        }).catch(() => {});
    }
});

// Run window.showAns() in MAIN world
async function runShowAnsInMain() {
    if (typeof window.showAns === "function") {
        return await window.showAns();
    }
    return undefined;
}

// Define window.setStatus() in MAIN world.
// Injected before every mode file, so main(), showAns() and the helpers they call
// can all use setStatus(text). The overlay shows the text in its output field.
function installSetStatusInMain() {
    if (typeof window.setStatus === "function") {
        return;
    }
    window.setStatus = (text) => {
        window.postMessage({ type: "OVERLAY_STATUS", text: String(text) }, window.location.origin);
    };
}

// Run window.main() in MAIN world
async function runMainInMain() {
    if (typeof window.main !== "function") {
        throw new Error("main() is not defined");
    }
    return await window.main();
}

// Run window.mainWithMiss() in MAIN world
async function runMainWithMissInMain() {
    if (typeof window.mainWithMiss !== "function") {
        throw new Error("mainWithMiss() is not defined");
    }
    return await window.mainWithMiss();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!sender.tab) return;

    const target = {
        tabId: sender.tab.id,
        frameIds: [sender.frameId]
    };

    // Step 1: Load script file into MAIN world (once per URL/mode)
    if (message.type === "LOAD_MODE_FILE") {
        chrome.scripting.executeScript({
            target,
            world: "MAIN",
            func: installSetStatusInMain
        })
            .then(() => chrome.scripting.executeScript({
                target,
                world: "MAIN",
                files: [message.file]
            }))
            .then(() => sendResponse({ ok: true }))
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }

    // Step 2: Execute showAns() and return its value immediately
    if (message.type === "RUN_SHOW_ANS") {
        chrome.scripting.executeScript({
            target,
            world: "MAIN",
            func: runShowAnsInMain
        })
            .then((results) => {
                const res = results && results[0] ? results[0].result : undefined;
                sendResponse({ ok: true, result: res });
            })
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }

    // Step 3: Execute main()
    if (message.type === "RUN_MAIN") {
        chrome.scripting.executeScript({
            target,
            world: "MAIN",
            func: runMainInMain
        })
            .then((results) => {
                const res = results && results[0] ? results[0].result : undefined;
                sendResponse({ ok: true, result: res });
            })
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }

    // Step 4: Execute mainWithMiss()
    if (message.type === "RUN_MAIN_MISS") {
        chrome.scripting.executeScript({
            target,
            world: "MAIN",
            func: runMainWithMissInMain
        })
            .then((results) => {
                const res = results && results[0] ? results[0].result : undefined;
                sendResponse({ ok: true, result: res });
            })
            .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
    }
});
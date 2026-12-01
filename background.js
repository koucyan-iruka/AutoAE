/**
 * @title Auto Express background.js
 * @author K
 * @version 2.0.6
 */

const MATCHES_MAIN = ["https://ae3.supereigo.com/as/lplayer/*"];
const MATCHES_ISOLATED = ["https://ae3.supereigo.com/*"];

const SCRIPT_IDS = {
    MAIN: "aae-main-world",
    ISOLATED: "aae-isolated-world"
};

let registrationQueue = Promise.resolve();

function applyOperationMode(mode) {
    registrationQueue = registrationQueue.then(async () => {
        const isManual = mode === "manual";
        const folder = isManual ? "manual" : "auto";

        // Unregister all existing dynamic scripts safely
        try {
            await chrome.scripting.unregisterContentScripts();
        } catch (e) {
            // Ignore if none registered yet
        }

        const mainJsFiles = isManual
            ? ["manual/src/hook.js"]
            : ["auto/src/hook.js", "auto/src/Timehack.js"];

        // Register content scripts from the selected folder (manual/ or auto/)
        await chrome.scripting.registerContentScripts([
            {
                id: SCRIPT_IDS.MAIN,
                matches: MATCHES_MAIN,
                js: mainJsFiles,
                runAt: "document_start",
                world: "MAIN",
                allFrames: true
            },
            {
                id: SCRIPT_IDS.ISOLATED,
                matches: MATCHES_ISOLATED,
                js: [
                    `${folder}/detectMode.js`,
                    `${folder}/overlay.js`
                ],
                runAt: "document_idle",
                world: "ISOLATED",
                allFrames: true
            }
        ]);
        console.log("[Background] Applied operation mode:", folder);
    }).catch((err) => {
        console.error("[Background] Failed to apply operation mode:", err);
    });

    return registrationQueue;
}

function syncOperationMode() {
    chrome.storage.local.get({ operationMode: "auto" }, (data) => {
        applyOperationMode(data.operationMode);
    });
}

// Run immediately when Service Worker evaluates
syncOperationMode();

chrome.runtime.onInstalled.addListener(syncOperationMode);
chrome.runtime.onStartup.addListener(syncOperationMode);

// Switch scripts immediately when operationMode changes in popup
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.operationMode) {
        const nextMode = changes.operationMode.newValue;
        applyOperationMode(nextMode).then(() => {
            chrome.tabs.query({ url: MATCHES_ISOLATED }, (tabs) => {
                for (const tab of tabs) {
                    if (tab.id) {
                        chrome.tabs.reload(tab.id);
                    }
                }
            });
        });
    }
});

// Notify overlay on SPA URL changes
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.url) {
        chrome.tabs.sendMessage(tabId, {
            type: "URL_CHANGED",
            url: changeInfo.url
        }).catch(() => {});
    }
});

async function runShowAnsInMain() {
    if (typeof window.showAns === "function") {
        return await window.showAns();
    }
    return undefined;
}

function installSetStatusInMain() {
    if (typeof window.setStatus === "function") {
        return;
    }
    window.setStatus = (text) => {
        window.postMessage({ type: "OVERLAY_STATUS", text: String(text) }, window.location.origin);
    };
}

async function runMainInMain() {
    if (typeof window.main !== "function") {
        throw new Error("main() is not defined");
    }
    return await window.main();
}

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

    if (message.type === "LOAD_MODE_FILE") {
        chrome.storage.local.get({ operationMode: "auto" }, (data) => {
            const folder = data.operationMode === "manual" ? "manual" : "auto";
            const relativePath = message.file.replace(/^(manual|auto)\//, "");
            const targetFile = `${folder}/${relativePath}`;

            chrome.scripting.executeScript({
                target,
                world: "MAIN",
                func: installSetStatusInMain
            })
                .then(() => chrome.scripting.executeScript({
                    target,
                    world: "MAIN",
                    files: [targetFile]
                }))
                .then(() => sendResponse({ ok: true }))
                .catch((err) => sendResponse({ ok: false, error: err.message }));
        });
        return true;
    }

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
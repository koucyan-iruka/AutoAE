/**
 * @title Auto AE overlay.js
 * @mode auto
 * @author K
 * @version 1.4.1
 */

(() => {
    if (window !== window.top) return;

    const HOST_ID = "aae-overlay-host";
    const TABS = ["V", "G", "D", "L", "R"];

    const MODE_FILES = {
        V: "src/AutoVocab.js",
        G: "src/AutoGrammer.js",
        D: "src/AutoDictan.js",
        L: "src/AutoListan.js",
        R: "src/AutoReading.js"
    };

    const TAB_TINTS = {
        V: { bg: "rgba(26, 46, 33, 0.88)", border: "rgba(52, 199, 89, 0.55)", btn: "#34c759" },
        G: { bg: "rgba(50, 36, 20, 0.88)", border: "rgba(255, 149, 0, 0.55)", btn: "#ff9500" },
        D: { bg: "rgba(48, 42, 20, 0.88)", border: "rgba(255, 204, 0, 0.55)", btn: "#e6b800" },
        L: { bg: "rgba(50, 24, 24, 0.88)", border: "rgba(255, 59, 48, 0.55)", btn: "#ff3b30" },
        R: { bg: "rgba(22, 40, 52, 0.88)", border: "rgba(90, 200, 250, 0.55)", btn: "#32ade6" }
    };

    const UI_SCALES = {
        small: 0.85,
        medium: 1.0,
        large: 1.2
    };

    let currentTab = "V";
    let currentUiSize = "medium";
    let savedPos = null;
    let trackedUrl = window.location.href;
    let activeLoadedMode = null;
    const capabilityCache = {};

    function applyUiSize(sizeKey) {
        currentUiSize = UI_SCALES[sizeKey] ? sizeKey : "medium";
        const host = document.getElementById(HOST_ID);
        if (!host || !host.shadowRoot) return;
        const panel = host.shadowRoot.getElementById("glassPanel");
        if (panel) {
            panel.style.transform = `scale(${UI_SCALES[currentUiSize]})`;
        }
    }

    function updateCustomTimeAttribute(minVal, maxVal) {
        const low = Math.min(minVal, maxVal);
        const high = Math.max(minVal, maxVal);
        const randomTime = Math.round((Math.random() * (high - low) + low) * 10) / 10;
        document.documentElement.dataset.aaeCustomTime = String(randomTime);
    }

    // Auto-detect each mode's @capabilities header
    async function getModeCapability(modeKey) {
        if (capabilityCache[modeKey]) {
            return capabilityCache[modeKey];
        }
        try {
            const url = chrome.runtime.getURL(`auto/${MODE_FILES[modeKey]}`);
            const res = await fetch(url);
            const text = await res.text();

            const header = text.split("\n").slice(0, 8).join("\n");
            const match = header.match(/@capabilities\s+(auto|showAns)/i);
            const cap = match ? match[1] : "auto";
            capabilityCache[modeKey] = cap;
            return cap;
        } catch {
            return "auto";
        }
    }

    function resetUrlState(newUrl) {
        if (newUrl !== trackedUrl) {
            trackedUrl = newUrl;
            activeLoadedMode = null;
        }
    }

    function sendRuntimeMessage(payload) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(payload, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                if (response && response.ok) {
                    resolve(response.result);
                } else {
                    reject(new Error((response && response.error) || "Execution failed"));
                }
            });
        });
    }

    async function executeAction(modeKey, actionType) {
        resetUrlState(window.location.href);

        if (activeLoadedMode !== modeKey) {
            await sendRuntimeMessage({
                type: "LOAD_MODE_FILE",
                file: MODE_FILES[modeKey]
            });
            activeLoadedMode = modeKey;
        }

        return await sendRuntimeMessage({ type: actionType });
    }

    function mountOverlay() {
        if (document.getElementById(HOST_ID)) return;

        const initialTint = TAB_TINTS[currentTab];
        const initialScale = UI_SCALES[currentUiSize] || 1.0;
        const posStyle = savedPos
            ? `top: ${savedPos.top}px; left: ${savedPos.left}px; right: auto;`
            : `top: 80px; right: 20px;`;
        const originStyle = savedPos ? "top left" : "top right";

        const host = document.createElement("div");
        host.id = HOST_ID;
        const shadow = host.attachShadow({ mode: "open" });

        shadow.innerHTML = `
            <style>
                * {
                    box-sizing: border-box;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                    user-select: none;
                }
                .panel {
                    --accent: ${initialTint.btn};
                    position: fixed;
                    ${posStyle}
                    z-index: 2147483647;
                    width: 220px;
                    padding: 12px;
                    border-radius: 16px;
                    background: ${initialTint.bg};
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                    border: 1px solid ${initialTint.border};
                    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    cursor: grab;
                    transform-origin: ${originStyle};
                    transform: scale(${initialScale});
                    transition: background 0.2s, border-color 0.2s, transform 0.2s ease;
                }
                .panel.dragging {
                    cursor: grabbing;
                    transition: none;
                }

                /* Tab bar */
                .tab-bar {
                    position: relative;
                    display: grid;
                    grid-template-columns: repeat(5, 1fr);
                    padding: 3px;
                    border-radius: 10px;
                    background: rgba(0, 0, 0, 0.35);
                }
                .tab-indicator {
                    position: absolute;
                    top: 3px;
                    left: 3px;
                    width: calc((100% - 6px) / 5);
                    height: calc(100% - 6px);
                    border-radius: 8px;
                    background: #ffffff;
                    transition: transform 0.22s ease;
                    pointer-events: none;
                }
                .tab-btn {
                    position: relative;
                    z-index: 1;
                    background: none;
                    border: none;
                    padding: 5px 0;
                    font-size: 12px;
                    font-weight: 700;
                    color: rgba(255, 255, 255, 0.85);
                    cursor: pointer;
                }
                .tab-btn.active {
                    color: #111111;
                }

                /* Button group */
                .btn-group {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                .btn {
                    width: 100%;
                    padding: 9px 12px;
                    border-radius: 10px;
                    border: none;
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: opacity 0.15s, transform 0.1s, background 0.2s;
                }
                .btn:hover:not(:disabled) {
                    opacity: 0.9;
                }
                .btn:active:not(:disabled) {
                    transform: scale(0.98);
                }
                .btn:disabled {
                    cursor: not-allowed;
                }
                .btn-start {
                    background: var(--accent);
                    color: #ffffff;
                }
                .btn-start:disabled {
                    background: rgba(255, 255, 255, 0.12);
                    color: rgba(255, 255, 255, 0.35);
                    box-shadow: none;
                }
                .btn-answer {
                    background: rgba(255, 255, 255, 0.16);
                    color: #ffffff;
                    border: 1px solid rgba(255, 255, 255, 0.28);
                }
                .btn-stop {
                    background: #ff3b30;
                    color: #ffffff;
                    border: none;
                }

                /* Output field */
                .output-field {
                    width: 100%;
                    padding: 8px 10px;
                    border-radius: 10px;
                    border: 1px solid rgba(255, 255, 255, 0.2);
                    background: rgba(0, 0, 0, 0.45);
                    color: #ffffff;
                    font-size: 12px;
                    font-family: ui-monospace, Menlo, monospace;
                    text-align: center;
                    outline: none;
                    user-select: text;
                    cursor: text;
                }
                .output-field::placeholder {
                    color: rgba(255, 255, 255, 0.55);
                }
            </style>

            <div class="panel" id="glassPanel">
                <div class="tab-bar">
                    <div class="tab-indicator" id="tabIndicator"></div>
                    <button class="tab-btn" data-tab="V">V</button>
                    <button class="tab-btn" data-tab="G">G</button>
                    <button class="tab-btn" data-tab="D">D</button>
                    <button class="tab-btn" data-tab="L">L</button>
                    <button class="tab-btn" data-tab="R">R</button>
                </div>

                <div class="btn-group">
                    <button class="btn btn-start" id="startBtn">Start</button>
                    <button class="btn btn-answer" id="answerBtn">Answer</button>
                </div>

                <input
                    type="text"
                    class="output-field"
                    id="outputField"
                    readonly
                    placeholder="Start Quiz"
                />
            </div>
        `;

        document.body.appendChild(host);

        const glassPanel = shadow.getElementById("glassPanel");
        const indicator = shadow.getElementById("tabIndicator");
        const tabBtns = shadow.querySelectorAll(".tab-btn");
        const outputField = shadow.getElementById("outputField");
        const startBtn = shadow.getElementById("startBtn");
        const answerBtn = shadow.getElementById("answerBtn");

        // Drag to move panel
        let isDragging = false;
        let dragOffsetX = 0;
        let dragOffsetY = 0;

        glassPanel.addEventListener("mousedown", (e) => {
            if (e.target.closest("button, input")) return;
            isDragging = true;
            glassPanel.classList.add("dragging");

            const rect = glassPanel.getBoundingClientRect();
            glassPanel.style.transformOrigin = "top left";
            glassPanel.style.left = `${rect.left}px`;
            glassPanel.style.top = `${rect.top}px`;
            glassPanel.style.right = "auto";

            dragOffsetX = e.clientX - rect.left;
            dragOffsetY = e.clientY - rect.top;
        });

        window.addEventListener("mousemove", (e) => {
            if (!isDragging) return;
            const maxLeft = window.innerWidth - 60;
            const maxTop = window.innerHeight - 60;
            const newLeft = Math.min(Math.max(0, e.clientX - dragOffsetX), maxLeft);
            const newTop = Math.min(Math.max(0, e.clientY - dragOffsetY), maxTop);

            glassPanel.style.left = `${newLeft}px`;
            glassPanel.style.top = `${newTop}px`;
        });

        window.addEventListener("mouseup", () => {
            if (!isDragging) return;
            isDragging = false;
            glassPanel.classList.remove("dragging");

            savedPos = {
                left: parseFloat(glassPanel.style.left),
                top: parseFloat(glassPanel.style.top)
            };
            chrome.storage.local.set({ overlayPos: savedPos });
        });

        // Listen for status updates sent by setStatus() in MAIN world scripts
        let statusSeen = false;
        window.addEventListener("message", (event) => {
            if (event.source !== window) return;
            if (event.data && event.data.type === "OVERLAY_STATUS") {
                statusSeen = true;
                outputField.value = String(event.data.text);
            }
        });

        let isRunning = false;

        function setRunningState(running) {
            isRunning = running;
            if (running) {
                startBtn.disabled = true;
                answerBtn.textContent = "Stop";
                answerBtn.classList.remove("btn-answer");
                answerBtn.classList.add("btn-stop");
            } else {
                answerBtn.disabled = false;
                answerBtn.textContent = "Answer";
                answerBtn.classList.remove("btn-stop");
                answerBtn.classList.add("btn-answer");
            }
        }

        async function applyCapabilities(tabKey) {
            if (isRunning) {
                startBtn.disabled = true;
                return;
            }
            const cap = await getModeCapability(tabKey);
            const isShowAnsOnly = cap.toLowerCase() === "showans";
            startBtn.disabled = isShowAnsOnly;
            answerBtn.style.display = "block";
        }

        async function selectTab(tabKey, updateField = true) {
            const idx = TABS.indexOf(tabKey);
            if (idx === -1) return;

            currentTab = tabKey;
            chrome.storage.local.set({ lastMode: currentTab });
            const tint = TAB_TINTS[currentTab];

            tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === currentTab));
            indicator.style.transform = `translateX(${idx * 100}%)`;
            glassPanel.style.background = tint.bg;
            glassPanel.style.borderColor = tint.border;
            glassPanel.style.setProperty("--accent", tint.btn);

            if (updateField) {
                switch (currentTab) {
                    case "V":
                        outputField.value = "Vocabulary";
                        break;
                    case "G":
                        outputField.value = "Grammar";
                        break;
                    case "D":
                        outputField.value = "Dictan";
                        break;
                    case "L":
                        outputField.value = "Listan";
                        break;
                    case "R":
                        outputField.value = "Reading";
                        break;
                    default:
                        outputField.value = `Mode: ${currentTab}`;
                }
            }
            await applyCapabilities(tabKey);
        }

        window.__liquidGlassSelectTab = selectTab;
        selectTab(currentTab, false);

        tabBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                if (isRunning) return;
                selectTab(btn.dataset.tab, true);
            });
        });

        async function handleAction(actionType, defaultMsg, isMainRun = false) {
            if (isRunning) return;
            statusSeen = false;

            if (isMainRun) {
                delete document.documentElement.dataset.aaeStop;
                setRunningState(true);
            }

            try {
                const res = await executeAction(currentTab, actionType);
                if (res !== undefined && res !== null) {
                    outputField.value = String(res);
                } else if (!statusSeen) {
                    outputField.value = defaultMsg;
                }
            } catch (err) {
                if (err.message && err.message.includes("Extension context invalidated")) {
                    outputField.value = "Reload page (F5)";
                } else {
                    outputField.value = `Error: ${err.message}`;
                }
            } finally {
                if (isMainRun) {
                    setRunningState(false);
                    await applyCapabilities(currentTab);
                }
            }
        }

        // Start button executes main() (or mainWithMiss() for D mode)
        startBtn.addEventListener("click", () => {
            if (startBtn.disabled || isRunning) return;

            if (currentTab === "D") {
                setRunningState(true);
                chrome.storage.local.get({ dModeWithMiss: false }, (data) => {
                    isRunning = false;
                    const actionType = data.dModeWithMiss ? "RUN_MAIN_MISS" : "RUN_MAIN";
                    handleAction(actionType, `[${currentTab}] Started`, true);
                });
            } else {
                handleAction("RUN_MAIN", `[${currentTab}] Started`, true);
            }
        });

        // Answer button executes showAns(), or stops execution when running
        answerBtn.addEventListener("click", async () => {
            if (isRunning) {
                answerBtn.disabled = true;
                answerBtn.textContent = "Stopping...";
                outputField.value = "Stopping...";

                document.documentElement.dataset.aaeStop = "1";
                try {
                    await sendRuntimeMessage({ type: "STOP_MAIN" });
                } catch {
                    // Ignore if background handler is not defined
                }
                return;
            }

            handleAction("RUN_SHOW_ANS", `[${currentTab}] No answer`, false);
        });
    }

    function unmountOverlay() {
        const host = document.getElementById(HOST_ID);
        if (host) host.remove();
    }

    chrome.storage.local.get(
        { autoShow: true, lastMode: "V", uiSize: "medium", timeMin: 1.0, timeMax: 3.0, overlayPos: null },
        (data) => {
            const detected = typeof detectMode === "function" ? detectMode(window.location.href, TABS) : null;
            currentTab = detected || data.lastMode;
            currentUiSize = data.uiSize;
            savedPos = data.overlayPos;
            updateCustomTimeAttribute(data.timeMin, data.timeMax);

            if (data.autoShow) {
                mountOverlay();
            }
        }
    );

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes.autoShow) {
            changes.autoShow.newValue ? mountOverlay() : unmountOverlay();
        }
        if (changes.uiSize) {
            applyUiSize(changes.uiSize.newValue);
        }
        if (changes.timeMin || changes.timeMax) {
            chrome.storage.local.get({ timeMin: 1.0, timeMax: 3.0 }, (data) => {
                updateCustomTimeAttribute(data.timeMin, data.timeMax);
            });
        }
    });

    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === "URL_CHANGED" && message.url) {
            resetUrlState(message.url);
            const detected = typeof detectMode === "function" ? detectMode(message.url, TABS) : null;
            if (detected) {
                currentTab = detected;
                if (typeof window.__liquidGlassSelectTab === "function") {
                    window.__liquidGlassSelectTab(currentTab, false);
                }
            }
        }
    });
})();
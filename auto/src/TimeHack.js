/**
 * @title Auto AE TimeHack.js
 * @version 1.4.1 
 */

(function() {
    let currentMode = "V_S1";
    let modeRanges = {
        V_S1: { min: 1, max: 4 },
        V_S2: { min: 3, max: 8 },
        G: { min: 9, max: 25 },
        D: { min: 7, max: 15 },
        L: { min: 7, max: 16 },
        R: { min: 10, max: 15 }
    };

    function getActiveRange() {
        return modeRanges[currentMode] || { min: 10, max: 25 };
    }

    function logCurrentState(trigger) {
        const range = getActiveRange();
        console.log(
            `[TimeGenerator][DEBUG] (${trigger}) Mode: ${currentMode} | Range: ${range.min} - ${range.max}`
        );
    }

    // Initial load log
    logCurrentState("Init");

    // Receive active mode and time ranges from isolated content script
    window.addEventListener("message", function(ev) {
        if (ev.source !== window || ev.origin !== location.origin) {
            return;
        }
        const d = ev.data;
        if (d && d.type === "SET_TIME_CONFIG") {
            if (d.ranges) {
                modeRanges = { ...modeRanges, ...d.ranges };
            }
            if (d.activeMode) {
                currentMode = d.activeMode;
            }
            logCurrentState("Config Synced");
        }
    });

    // Notify bridge that MAIN world listener is ready
    window.postMessage({ type: "TIME_GEN_READY" }, location.origin);

    // Generate random integer for the current mode
    function getRandomTime() {
        const range = getActiveRange();
        const min = Math.ceil(Math.min(Number(range.min), Number(range.max)));
        const max = Math.floor(Math.max(Number(range.min), Number(range.max)));
        const generated = (min > max)
            ? Math.round(Number(range.min))
            : Math.floor(Math.random() * (max - min + 1)) + min;

        console.log(
            `[TimeGenerator][DEBUG] (Generate) Mode: ${currentMode} | Range: ${range.min} - ${range.max} -> Generated: ${generated}`
        );
        return generated;
    }

    const proto = XMLHttpRequest.prototype;
    const origOpen = proto.open;
    const origSend = proto.send;

    proto.open = function(method, url) {
        this._reqMethod = String(method).toUpperCase();
        this._reqUrl = String(url);
        return origOpen.apply(this, arguments);
    };

    proto.send = function(body) {
        const isTargetCfc = this._reqMethod === "POST" && /\.cfc(\?|$)/i.test(this._reqUrl);

        if (isTargetCfc && typeof body === "string") {
            try {
                const params = new URLSearchParams(body);
                const randomTime = getRandomTime();

                // V Mode / G Mode: learn_time inside JSON data parameter
                if (body.includes("learn_time") && params.has("data")) {
                    const dataObj = JSON.parse(params.get("data"));
                    if ("learn_time" in dataObj) {
                        console.log(`[TimeGenerator] [${currentMode}] Original learn_time:`, dataObj.learn_time);
                        dataObj.learn_time = randomTime;
                        params.set("data", JSON.stringify(dataObj));
                        body = params.toString();
                        console.log(`[TimeGenerator] [${currentMode}] Modified learn_time:`, dataObj.learn_time);
                    }
                }
                // D Mode / L Mode / R Mode: top-level learning_time parameter
                else if (body.includes("learning_time=") && params.has("learning_time")) {
                    console.log(`[TimeGenerator] [${currentMode}] Original learning_time:`, params.get("learning_time"));
                    params.set("learning_time", randomTime);
                    body = params.toString();
                    console.log(`[TimeGenerator] [${currentMode}] Modified learning_time:`, params.get("learning_time"));
                }
            } catch (e) {
                console.warn("[TimeGenerator] Failed to modify payload:", e);
            }
        }
        return origSend.call(this, body);
    };
})();
/**
 * @title Auto AE FakeTimeGen.js
 * @version 1.0.1
 */

(function() {
    let minTime = 10.0;
    let maxTime = 25.0;

    // Receive time range from isolated content script
    window.addEventListener('message', function(ev) {
        if (ev.source !== window || ev.origin !== location.origin) {
            return;
        }
        const d = ev.data;
        if (d && d.type === 'SET_TIME_RANGE') {
            const parsedMin = Number(d.timeMin);
            const parsedMax = Number(d.timeMax);
            if (!isNaN(parsedMin) && !isNaN(parsedMax)) {
                minTime = parsedMin;
                maxTime = parsedMax;
                console.log('[FTG] Updated range:', minTime, '-', maxTime);
            }
        }
    });

    // Generate random integer between minTime and maxTime (inclusive)
    function getRandomTime() {
        const min = Math.ceil(Math.min(minTime, maxTime));
        const max = Math.floor(Math.max(minTime, maxTime));
        if (min > max) {
            return Math.round(minTime);
        }
        return Math.floor(Math.random() * (max - min + 1)) + min;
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
        const isTargetCfc = this._reqMethod === 'POST' && /\.cfc(\?|$)/i.test(this._reqUrl);

        if (isTargetCfc && typeof body === 'string') {
            try {
                const randomTime = getRandomTime();

                // V Mode / G Mode: learn_time inside JSON data parameter
                if (body.includes('learn_time')) {
                    const params = new URLSearchParams(body);
                    if (params.has('data')) {
                        const dataObj = JSON.parse(params.get('data'));
                        if ('learn_time' in dataObj) {
                            console.log('[FTG] Original learn_time:', dataObj.learn_time);
                            dataObj.learn_time = randomTime;
                            params.set('data', JSON.stringify(dataObj));
                            body = params.toString();
                            console.log('[FTG] Modified learn_time:', dataObj.learn_time);
                        }
                    }
                }
                // D Mode / L Mode / R Mode: top-level learning_time parameter
                else if (body.includes('learning_time=')) {
                    const params = new URLSearchParams(body);
                    if (params.has('learning_time')) {
                        console.log('[FTG] Original learning_time:', params.get('learning_time'));
                        params.set('learning_time', randomTime);
                        body = params.toString();
                        console.log('[FTG] Modified learning_time:', params.get('learning_time'));
                    }
                }
            } catch (e) {
                console.warn('[FTG] Failed to modify payload:', e);
            }
        }
        return origSend.call(this, body);
    };
})();
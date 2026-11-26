/**
 * @title Auto AE TimeHack.js
 * @author K
 * @version 1.0.2
 */

(function() {
    let minTime = 10;
    let maxTime = 25;

    // Receive time range from isolated content script
    window.addEventListener('message', function(ev) {
        if (ev.source !== window || ev.origin !== location.origin) {
            return;
        }
        const d = ev.data;
        if (d && d.type === 'SET_TIME_RANGE') {
            minTime = Number(d.timeMin) || 1;
            maxTime = Number(d.timeMax) || minTime;
            console.log('[TimeModifier] Updated range:', minTime, '-', maxTime);
        }
    });

    // Generate random integer between minTime and maxTime (inclusive)
    function getRandomTime() {
        const min = Math.min(minTime, maxTime);
        const max = Math.max(minTime, maxTime);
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
                            console.log('[TimeModifier] Original learn_time:', dataObj.learn_time);
                            dataObj.learn_time = randomTime;
                            params.set('data', JSON.stringify(dataObj));
                            body = params.toString();
                            console.log('[TimeModifier] Modified learn_time:', dataObj.learn_time);
                        }
                    }
                }
                // D Mode / L Mode / R Mode: top-level learning_time parameter
                else if (body.includes('learning_time=')) {
                    const params = new URLSearchParams(body);
                    if (params.has('learning_time')) {
                        console.log('[TimeModifier] Original learning_time:', params.get('learning_time'));
                        params.set('learning_time', randomTime);
                        body = params.toString();
                        console.log('[TimeModifier] Modified learning_time:', params.get('learning_time'));
                    }
                }
            } catch (e) {
                console.warn('[TimeModifier] Failed to modify payload:', e);
            }
        }
        return origSend.call(this, body);
    };
})();
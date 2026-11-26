/**
 * @title Auto AE TimeHack.js
 * @author K
 * @version 1.0.0
 */

(function() {
    const CUSTOM_TIME = 15; // Target time value in seconds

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
                // V Mode / G Mode: learn_time inside JSON data parameter
                if (body.includes('learn_time')) {
                    const params = new URLSearchParams(body);
                    if (params.has('data')) {
                        const dataObj = JSON.parse(params.get('data'));
                        if ('learn_time' in dataObj) {
                            console.log('[TimeModifier] Original learn_time:', dataObj.learn_time);
                            dataObj.learn_time = CUSTOM_TIME;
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
                        params.set('learning_time', CUSTOM_TIME);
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
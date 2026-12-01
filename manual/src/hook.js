// XHR hook. Runs in the page (MAIN world) at document_start.
//
// The players load question data with jQuery $.ajax (XMLHttpRequest).
// This keeps the response so the mode files (V, G, D, L, R) can read it
// without fetching it again:
//
//     window.__ae3Hook.getXml()    -> XMLDocument of the question XML (G, D, L, R)
//     window.__ae3Hook.getJson()   -> object of the question JSON (V)
//     window.__ae3Hook.getRaw()    -> { url, body } of the latest question data,
//                                     body is the response text as received
//
// Each returns null when nothing has been captured yet.
function ae3InstallHook() {
    if (window.__ae3Hook) {
        return;
    }

    var TAG = 'ae3-hook';
    var modes = {}; // mode -> { match(url: URL), parse(body: string, url: URL) }
    var results = {}; // mode -> data
    var captures = []; // kept responses, for modes registered later

    function publish(mode, data) {
        results[mode] = data;
        window.postMessage({ source: TAG, type: 'data', mode: mode, data: data }, location.origin);
    }

    function run(mode, capture) {
        var def = modes[mode];
        var url = new URL(capture.url);
        try {
            if (!def.match(url)) {
                return;
            }
            var data = def.parse(capture.body, url);
            if (data != null) {
                publish(mode, data);
            }
        } catch (e) {
            console.warn('[ae3-hook] failed to parse ' + mode + ':', e);
        }
    }

    function resolveUrl(rawUrl) {
        try {
            return new URL(rawUrl, location.href);
        } catch (e) {
            return null;
        }
    }

    // ---- XMLHttpRequest hook ----
    function hookXhr() {
        var proto = XMLHttpRequest.prototype;
        var origOpen = proto.open;
        var origSend = proto.send;

        proto.open = function (method, url) {
            this.__ae3 = { method: String(method).toUpperCase(), url: String(url) };
            return origOpen.apply(this, arguments);
        };

        proto.send = function () {
            var xhr = this;
            var info = xhr.__ae3;
            var url = info ? resolveUrl(info.url) : null;

            // Question data is always a GET to a .cfc URL (answers are sent by POST).
            if (url && info.method === 'GET' && /\.cfc$/i.test(url.pathname)) {
                xhr.addEventListener('load', function () {
                    var body;
                    try {
                        body = xhr.responseText;
                    } catch (e) {
                        return;
                    }
                    var capture = { url: url.href, body: body };
                    captures.push(capture);
                    Object.keys(modes).forEach(function (mode) {
                        run(mode, capture);
                    });
                });
            }
            return origSend.apply(this, arguments);
        };
    }

    // Re-send stored results when the receiver starts after the data arrived.
    function listenReplay() {
        window.addEventListener('message', function (ev) {
            if (ev.source !== window || ev.origin !== location.origin) {
                return;
            }
            var d = ev.data;
            if (!d || d.source !== TAG || d.type !== 'replay') {
                return;
            }
            Object.keys(results).forEach(function (mode) {
                publish(mode, results[mode]);
            });
        });
    }

    // ---- helpers for the mode functions ----
    function parseXml(body) {
        return new DOMParser().parseFromString(body, 'text/xml');
    }

    // Text of the direct child element <tag> ('' when missing).
    function childText(el, tag) {
        var child = Array.from(el.children).find(function (c) {
            return c.tagName === tag;
        });
        return child ? child.textContent : '';
    }

    // <answers><answer>..</answer>..</answers> as an array of strings.
    function answerList(q) {
        return Array.from(q.querySelectorAll('answers > answer')).map(function (a) {
            return a.textContent;
        });
    }

    // Single-choice question. <answer> holds the N of <choice no="N">.
    // Choices are shuffled on screen, so match by answerText, not by position.
    function choiceQuestion(q) {
        var choices = Array.from(q.querySelectorAll('choices > choice')).map(function (c) {
            return { no: c.getAttribute('no'), text: c.textContent };
        });
        var answerNo = (answerList(q)[0] || '').trim();
        var hit = choices.find(function (c) {
            return c.no === answerNo;
        });
        return { choices: choices, answerNo: answerNo, answerText: hit ? hit.text : null };
    }

    // Contents of every [ ... ] in the string, in order.
    function brackets(s) {
        var out = [];
        s.replace(/\[([\s\S]+?)\]/g, function (m, inner) {
            out.push(inner);
            return m;
        });
        return out;
    }

    // ---- raw access for the mode files ----
    // Question XML: authoring.cfc (D, L, R) and question_authoring.cfc (G).
    function isXmlCapture(capture) {
        var url = new URL(capture.url);
        return /\/player_data\/(question_)?authoring\.cfc$/i.test(url.pathname);
    }

    // Question JSON: tango_data_manipulate.cfc?method=get_question (V).
    // Other GETs to the same URL (save_progress_start, ...) are not question data.
    function isJsonCapture(capture) {
        var url = new URL(capture.url);
        var method = url.searchParams.get('method') || '';
        return /\/tango_data_manipulate\.cfc$/i.test(url.pathname) && /^get_/i.test(method);
    }

    // Latest capture that passes the test, or null.
    function findCapture(test) {
        for (var i = captures.length - 1; i >= 0; i--) {
            if (test(captures[i])) {
                return captures[i];
            }
        }
        return null;
    }

    function getRaw() {
        var capture = findCapture(function (c) {
            return isXmlCapture(c) || isJsonCapture(c);
        });
        return capture ? { url: capture.url, body: capture.body } : null;
    }

    function getXml() {
        var capture = findCapture(isXmlCapture);
        return capture ? parseXml(capture.body) : null;
    }

    function getJson() {
        var capture = findCapture(isJsonCapture);
        return capture ? JSON.parse(capture.body) : null;
    }

    function register(mode, def) {
        modes[mode] = def;
        captures.forEach(function (capture) {
            run(mode, capture);
        });
    }

    hookXhr();
    listenReplay();

    window.__ae3Hook = {
        results: results,
        getXml: getXml,
        getJson: getJson,
        getRaw: getRaw,
        register: register,
        util: {
            xml: parseXml,
            text: childText,
            answers: answerList,
            choiceQuestion: choiceQuestion,
            brackets: brackets
        }
    };
}

// The manifest loads this file alone, so install the hook right here.
ae3InstallHook();

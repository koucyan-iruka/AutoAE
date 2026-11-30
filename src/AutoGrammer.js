/**
- @title Auto AE Grammar Player
- @author K
- @version 1.3.1
- @capabilities Auto
 */

async function fetchQuestions() {
    const xml = window.__ae3Hook && window.__ae3Hook.getXml();
    if (!xml) throw new Error('Question XML not captured. Reload the page.');
    return xml;
}

async function forceFetchQuestions() {
    const params = new URLSearchParams({
        method: window.playerModel.cfc_method,
        au_token: window.playerModel.au_token,
        ran: Date.now()
    });
    const res = await fetch(
        window.playerModel.get_xml_url + '?' + params,
        { credentials: 'include' }
    );
    return new DOMParser().parseFromString(await res.text(), 'application/xml');
}

// Normalize text and strip blank placeholders like -------
const norm = s => (s || '').replace(/[-_]{2,}|\s+/g, '');

function isMultipleChoice(xml) {
    const q = xml.querySelector('questions > question');
    return !!q && (q.getAttribute('type') === 'multipleChoice' || q.querySelector('choices') !== null);
}

// --- Sorting functions ---

function currentQuestion(xml) {
    const domEl = document.querySelector('[class*="__question___"]');
    if (!domEl) return null;
    const domText = norm(domEl.textContent);

    for (const q of xml.querySelectorAll('questions > question')) {
        const qt = q.querySelector('questionText')?.textContent || '';
        const jp = norm(qt.split('\n').find(l => l.trim() && !l.includes('[')) || '');
        if (jp && domText.includes(jp)) return q;
    }
    return null;
}

function extractAnswer(q) {
    const qt = q.querySelector('questionText')?.textContent || '';
    const m = qt.match(/\[([\s\S]+?)\]/);
    return m && m[1].split('/');
}

function clickWord(text) {
    const words = [...document.querySelectorAll('[class*="sortStringList"] li')];
    const target = words.find(li => li.textContent.trim() === text);
    if (!target) throw new Error('Not Found: ' + text);
    target.click();
}

// --- Multiple-choice functions ---

function currentChoiceQuestion(xml) {
    const domEl = document.querySelector('[class*="__question___"]');
    if (!domEl) return null;
    const domText = norm(domEl.textContent);

    for (const q of xml.querySelectorAll('questions > question')) {
        const qt = norm(q.querySelector('questionText')?.textContent);
        if (qt && domText.includes(qt)) return q;
    }
    return null;
}

function extractChoiceAnswer(q) {
    const ansNo = q.querySelector('answers > answer')?.textContent.trim();
    if (!ansNo) return null;
    const choices = [...q.querySelectorAll('choices > choice')];
    const target = choices.find(c => c.getAttribute('no') === ansNo);
    return target ? target.textContent.trim() : null;
}

// --- Common functions ---

// Auto click for Choice, Kanryo, idk, Reset Buttons
function tapButton(label) {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find(button => button.textContent.trim() === label);
    if (!target) throw new Error('Button not found: ' + label);
    for (const type of ['mousedown', 'mouseup']) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
    target.click();
}

async function showAns() {
    const xml = await fetchQuestions();
    if (isMultipleChoice(xml)) {
        const q = currentChoiceQuestion(xml);
        return q ? extractChoiceAnswer(q) : null;
    }
    const q = currentQuestion(xml);
    if (!q) return null;
    const m = q.querySelector('questionText').textContent.match(/\[([\s\S]+?)\]/);
    return m && m[1].split('/').map(w => w.trim()).join(' ');
}

async function main() {
    delete document.documentElement.dataset.aaeStop;
    const isStopped = () => document.documentElement.dataset.aaeStop === "1";
    const checkStop = () => { if (isStopped()) throw new Error("Stopped by user"); };

    const wait = ms => new Promise((resolve, reject) => {
        let elapsed = 0;
        const timer = setInterval(() => {
            if (isStopped()) {
                clearInterval(timer);
                reject(new Error("Stopped by user"));
                return;
            }
            if ((elapsed += 50) >= ms) {
                clearInterval(timer);
                resolve();
            }
        }, 50);
    });

    while (true) {
        try {
            checkStop();
            setStatus("Composing...");

            const xml = window.__ae3Hook && window.__ae3Hook.getXml();
            if (!xml) break;

            setStatus("Running...");

            if (isMultipleChoice(xml)) {
                const q = currentChoiceQuestion(xml);
                if (!q) break;
                const ans = extractChoiceAnswer(q);
                tapButton(ans);
            } else {
                const q = currentQuestion(xml);
                if (!q) break;
                const ans = extractAnswer(q);
                for (const word of ans) {
                    checkStop();
                    clickWord(word);
                    await wait(100);
                }
                tapButton("完了");
            }

            await wait(300);
        } catch (err) {
            if (err.message === "Stopped by user") {
                setStatus("Stopped");
                return "Stopped";
            }
            throw err;
        }
    }

    setStatus("Done!");
    return "Done!";
}
/**
 * @title Auto AE Dictan Player
 * @author K
 * @version 1.1.10
 * @capabilities auto
 */

// Question XML captured by src/hook.js when the player loaded it (no extra request).
// The answer is the [ ] part of <questionText>.
async function fetchQuestions() {
    setStatus("Fetching...");
    const xml = window.__ae3Hook && window.__ae3Hook.getXml();
    if (!xml) {
        throw new Error('Question XML not captured. Reload the page.');
    }
    return xml;
}

async function forceFetchQuestions() {
    const params = new URLSearchParams({
        method: 'bookXml',
        au_token: window.config.au_token,
        ran: Date.now()
    });

    const res = await fetch(
        window.config.get_xml_url + '?' + params,   // ../player_data/authoring.cfc
        { credentials: 'include' });

    const text = await res.text();
    return new DOMParser().parseFromString(text, 'application/xml');
}

// Answer button: the sentence to type.
async function showAns() {
    const xml = await fetchQuestions();
    const text = xml.querySelector('questionText').textContent;
    const match = text.match(/\[([^\]]*)\]/);
    return match ? match[1].trim() : '';
}

function extractAnswer(xml){
    const text = xml.querySelector('questionText').textContent;
    const matches = text.match(/\[([^\]]*)\]/g);
    return matches ? matches.map(s => s.slice(1, -1)).join('') : '';
}


function sendKey(keyCode) {
    const event = new KeyboardEvent('keydown', {
        keyCode: keyCode,
        which: keyCode,
        bubbles: true,
        cancelable: true
    });

    // prevent overrite keycode
    Object.defineProperty(event, 'keyCode', { get: () => keyCode });
    Object.defineProperty(event, 'which', { get: () => keyCode });

    window.dispatchEvent(event);
}

function genWrongKeyCode(excludeCode) {
    let randomCode;
    do {
        // random number of 65(A) 〜 90(Z)
        randomCode = Math.floor(Math.random() * 26) + 65;
    } while (randomCode === excludeCode); // prevent to coincidence
    return randomCode;
}

async function sendAnswer(text, delayMs = 75) {
    for (const char of text) {
        const code = char.toUpperCase().charCodeAt(0);
        
        // exclude not allowed keyCode
        if (code >= 65 && code <= 90) {
        sendKey(code);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        }
    }
}

async function sendAnswerWithMiss(text, delayMs = 75) {
    // make keycodes
    const codes = [];
    for (const char of text) {
        const code = char.toUpperCase().charCodeAt(0);
        if (code >= 65 && code <= 90) {
            codes.push(code);
        }
    }

    if (codes.length === 0) return;

    // Determine a single total number of errors (from 0 to 4) for the entire word.
    const totalMissCount = Math.floor(Math.random() * 7);

    // An array specifying the number of errors to insert before each character (initially all set to 0)
    const missPerChar = new Array(codes.length).fill(0);
    for (let m = 0; m < totalMissCount; m++) {
        // Randomly select the position of the character at which an error occurs.
        const randomIndex = Math.floor(Math.random() * codes.length);
        missPerChar[randomIndex]++;
    }

    // send letter by letter
    for (let i = 0; i < codes.length; i++) {
        const correctCode = codes[i];
        const missCount = missPerChar[i];

        // send wrong key for specified times
        for (let m = 0; m < missCount; m++) {
            const wrongCode = genWrongKeyCode(correctCode);
            sendKey(wrongCode);
            await new Promise(resolve => setTimeout(resolve, delayMs));
        }

        // send correct key
        sendKey(correctCode);
        await new Promise(resolve => setTimeout(resolve, delayMs));
    }
    setStatus("Done!");
}

function clickButton(text) {
    const words = [...document.querySelectorAll('[class*="sortStringList"] li')];
    const target = words.find(li => li.textContent.trim() === text);
    if (!target) throw new Error('Not Found: ' + text);
    target.click();
}

function tapButton(label) {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find(button => button.textContent.trim() === label);
    if (!target) throw new Error('Button not found: ' + label);
    for (const type of ['mousedown', 'mouseup']) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
    target.click();
}


async function mainWithMiss() {
    // Clear previous stop flag on start
    delete document.documentElement.dataset.aaeStop;

    const isStopped = () => document.documentElement.dataset.aaeStop === "1";

    const checkStop = () => {
        if (isStopped()) {
            throw new Error("Stopped by user");
        }
    };

    // Interruptible wait
    const wait = ms => new Promise((resolve, reject) => {
        const step = 50;
        let elapsed = 0;
        const timer = setInterval(() => {
            if (isStopped()) {
                clearInterval(timer);
                reject(new Error("Stopped by user"));
                return;
            }
            elapsed += step;
            if (elapsed >= ms) {
                clearInterval(timer);
                resolve();
            }
        }, step);
    });

    try {
        checkStop();
        setStatus("Composing...");
        const xml = await fetchQuestions();
        checkStop();

        const ans = extractAnswer(xml);
        checkStop();

        setStatus("Running...");
        await sendAnswerWithMiss(ans);
        await wait(500);
        checkStop();

        tapButton("終了");
        setStatus("Done!");
        return "Done!";
    } catch (err) {
        if (err.message === "Stopped by user") {
            setStatus("Stopped");
            return "Stopped";
        }
        throw err;
    }
}

async function main() {
    // Clear previous stop flag on start
    delete document.documentElement.dataset.aaeStop;

    const isStopped = () => document.documentElement.dataset.aaeStop === "1";

    const checkStop = () => {
        if (isStopped()) {
            throw new Error("Stopped by user");
        }
    };

    // Interruptible wait
    const wait = ms => new Promise((resolve, reject) => {
        const step = 50;
        let elapsed = 0;
        const timer = setInterval(() => {
            if (isStopped()) {
                clearInterval(timer);
                reject(new Error("Stopped by user"));
                return;
            }
            elapsed += step;
            if (elapsed >= ms) {
                clearInterval(timer);
                resolve();
            }
        }, step);
    });

    try {
        checkStop();
        setStatus("Composing...");
        const xml = await fetchQuestions();
        checkStop();

        const ans = extractAnswer(xml);
        checkStop();

        setStatus("Running...");
        await sendAnswer(ans);
        await wait(500);
        checkStop();

        tapButton("終了");
        setStatus("Done!");
        return "Done!";
    } catch (err) {
        if (err.message === "Stopped by user") {
            setStatus("Stopped");
            return "Stopped";
        }
        throw err;
    }
}
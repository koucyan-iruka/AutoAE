/**
 * @title Auto AE Listan Player
 * @author K
 * @version 1.1.1
 * @capabilities auto
 */

// Question XML captured by src/hook.js when the player loaded it (no extra request).
// The answer is the [ ] part of <questionText>.
async function fetchQuestions() {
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


async function showAns() {
    const xml = await fetchQuestions();
    const q = xml.querySelector('question[type="listan"]');
    if (!q) {
        throw new Error('Question not found');
    }
    return q.querySelector('questionText').textContent.replace(/\s+/g, ' ').trim();
}

function prepareAns(text) {
    const q = text.querySelector('question[type="listan"]');
    if (!q) {
        throw new Error('Question not found');
    }

    const rawText = q.querySelector('questionText')?.textContent ?? '';

    return rawText
        .split(/\r?\n/)
        .map(line =>
            line
                .trim()
                .replace(/^[A-Za-z]+:\s*/, '') // remove speaker labels
                .replace(/\s+/g, ' ')          
                .trim()
        )
        .filter(Boolean);
}

function inputAns(text) {
    const textarea = document.querySelector('textarea#listan_box');
    if (!textarea) {
        console.error('Cannot find input area.');
        return;
    }

    textarea.value = text;

    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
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

/**
 * Auto-answer Listan question and click the Judge button.
 */
async function main() {
    const stopper = window.__aaeStopper || {
        isStopped: () => document.documentElement.dataset.aaeStop === "1",
        check() {
            if (this.isStopped()) throw new Error("Stopped by user");
        },
        wait(ms) {
            return new Promise((resolve, reject) => {
                const step = 50;
                let elapsed = 0;
                const timer = setInterval(() => {
                    if (this.isStopped()) {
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
        },
        isStopError: err => Boolean(err && err.message === "Stopped by user")
    };

    try {
        stopper.check();

        const xml = await fetchQuestions();
        stopper.check();

        const ans = prepareAns(xml);
        inputAns(ans);
        console.log("Input answer:", ans);

        await stopper.wait(300);
        stopper.check();

        tapButton("判定");
        console.log("Clicked Judge button.");

        return "Done!";
    } catch (err) {
        if (stopper.isStopError(err)) {
            console.log("Execution stopped by user.");
            return "Stopped";
        }
        console.error("Listan error:", err);
        throw err;
    }
}
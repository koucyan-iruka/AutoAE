/**
 * @title Auto AE Reading Player
 * @author K
 * @version 2.0.0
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
        method: window.playerModel.cfc_method,   // 'sortingXml'
            au_token: window.playerModel.au_token,
        ran: Date.now()});

    const res = await fetch(
        window.playerModel.get_xml_url + '?' + params,  // ../player_data/question_authoring.cfc
        {credentials: 'include' });

    const text = await res.text();
    return new DOMParser().parseFromString(text, 'application/xml');
}


async function showAns() {
    const strip = s => (s || '').replace(/\s+/g, '');
    const xml = await fetchQuestions();
    const main = document.querySelector('[class*="MainView__main"]') || document.body;
    const domText = strip(main.textContent);

    // Longest piece of the question text outside [ ] and tags: used to find it on screen.
    const keyOf = q => {
        const text = q.querySelector('questionText').textContent;
        const pieces = text.split(/\[[\s\S]+?\]|<[^>]+>|\n/).map(strip).filter(Boolean);
        return pieces.sort((a, b) => b.length - a.length)[0] || '';
    };

    const answerOf = q => {
        const answers = [...q.querySelectorAll('answers > answer')].map(a => a.textContent.trim());
        if (q.getAttribute('type') === 'multipleChoice') {
            const choice = q.querySelector('choices > choice[no="' + answers[0] + '"]');
            return choice ? choice.textContent.trim() : answers[0];
        }
        // anaumeFilIn: "together/themselves" -> one word per blank
        return (answers[0] || '').split('/').join(', ');
    };

    const found = [];
    for (const q of xml.querySelectorAll('questions question')) {
        const key = keyOf(q);
        if (key && domText.includes(key)) {
            found.push(answerOf(q));
        }
    }
    if (!found.length) {
        throw new Error('No match');
    }
    return found.join(' | ');
}

 // Auto click for Word Buttons
function clickWord(text) {      
    const words = [...document.querySelectorAll('[class*="sortStringList"] li')];
    const target = words.find(li => li.textContent.trim() === text);
    if (!target) throw new Error('Not Found: ' + text);
    target.click();
}

 // Auto click for Buttons
function tapButton(label) {    
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find(button => button.textContent.trim() === label);
    if (!target) throw new Error('Button not found: ' + label);
    for (const type of ['mousedown', 'mouseup']) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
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

// Auto-answer all questions across multiple pages.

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

    // Find and click an element by exact text match
    const clickByText = (text, root = document) => {
        const buttons = [...root.querySelectorAll('button')];
        const btn = buttons.find(b => b.textContent.trim() === text);
        if (btn) {
            for (const type of ['mousedown', 'mouseup']) {
                btn.dispatchEvent(new MouseEvent(type, { bubbles: true }));
            }
            btn.click();
            return true;
        }

        const candidates = [...root.querySelectorAll('li, label, [role="button"], [class*="choice"], [class*="option"]')];
        const target = candidates.find(el => el.textContent.trim() === text);
        if (target) {
            for (const type of ['mousedown', 'mouseup']) {
                target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
            }
            target.click();
            return true;
        }
        return false;
    };

    // Find an enabled button by label (ignores disabled / aria-disabled buttons)
    const findEnabledButton = label => {
        return [...document.querySelectorAll('button')].find(b => {
            if (b.textContent.trim() !== label) return false;
            if (b.disabled) return false;
            if (b.getAttribute('aria-disabled') === 'true') return false;
            return true;
        });
    };

    // Set value and dispatch events for a text input element
    const fillInput = (el, val) => {
        el.focus();
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.blur();
    };

    while (true) {
        try {
            checkStop();

            // 1. Fetch all answers for the current page
            const rawResult = await showAns();
            const ansList = rawResult.split(' | ').map(s => s.trim());
            console.log('Answers on current page:', ansList);

            const textInputs = [...document.querySelectorAll('input[type="text"][autocapitalize="off"]')];
            const wordLists = [...document.querySelectorAll('[class*="sortStringList"]')];
            let textInputIdx = 0;
            let wordListIdx = 0;

            // 2. Process each question in order
            for (let i = 0; i < ansList.length; i++) {
                checkStop();
                const ans = ansList[i];

                if (clickByText(ans)) {
                    console.log(`[Q${i + 1}] Selected: ${ans}`);
                } else if (wordLists[wordListIdx]) {
                    const words = ans.split(',').map(w => w.trim()).filter(Boolean);
                    for (const word of words) {
                        checkStop();
                        const target = [...wordLists[wordListIdx].querySelectorAll('li')]
                            .find(li => li.textContent.trim() === word);
                        if (target) {
                            target.click();
                            await wait(150);
                        }
                    }
                    console.log(`[Q${i + 1}] Clicked words: ${ans}`);
                    wordListIdx++;
                } else if (textInputs[textInputIdx]) {
                    const parts = ans.split(',').map(s => s.trim()).filter(Boolean);
                    for (const part of parts) {
                        checkStop();
                        if (textInputs[textInputIdx]) {
                            fillInput(textInputs[textInputIdx], part);
                            console.log(`[Q${i + 1}] Input[${textInputIdx}]: ${part}`);
                            textInputIdx++;
                            await wait(100);
                        }
                    }
                } else {
                    console.warn(`[Q${i + 1}] Target UI not found for: ${ans}`);
                }

                await wait(200);
            }

            await wait(300);
            checkStop();

            // 3. Click enabled Continue/Next button; if disabled/absent, click enabled Grade button
            const nextLabel = ['続ける', '次へ'].find(label => findEnabledButton(label));
            if (nextLabel) {
                tapButton(nextLabel);
                console.log(`Clicked "${nextLabel}". Waiting for next page...`);
                await wait(1000);
            } else if (findEnabledButton('採点')) {
                tapButton('採点');
                console.log('Clicked "採点". Finished!');
                break;
            } else {
                console.warn('No enabled navigation or Grade button found. Stopping.');
                break;
            }

        } catch (err) {
            if (err.message === "Stopped by user") {
                console.log('Auto-answer stopped by user.');
                return "Stopped";
            }
            console.error('Auto-answer error:', err);
            break;
        }
    }
}
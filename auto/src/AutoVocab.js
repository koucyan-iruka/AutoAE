/**
 * @title Auto AE Vocabulary Player
 * @author K
 * @version 1.2.0
 * @capabilities auto
 */

// Question JSON captured by src/hook.js when the player loaded it (no extra request).
async function fetchQuestions() {
    const json = window.__ae3Hook && window.__ae3Hook.getJson();
    if (!json) {
        throw new Error('Question JSON not captured. Reload the page.');
    }
    return json;
}

async function forceFetchQuestions() {
    const tangoConfig = window.playerModel.tangoConfig || {};
    const params = new URLSearchParams({
        method: tangoConfig.method_start || 'get_question',
        returnformat: 'json',
        au_token: window.playerModel.au_token,
        ran: Date.now()
    });

    const res = await fetch(
        window.playerModel.get_xml_url + '?' + params,  // /as/flash/tango_data_manipulate.cfc
        { credentials: 'include' });

    const json = await res.json();
    if (!json.success) {
        throw new Error('Failed to load questions: ' + (json.err_msg || ''));
    }
    return json;
}

// Stage 1 (wd_type 7): 4-choice question.
// The word on screen is either keyword.ja or keyword.en; the answer is the other one.
function answerForChoice(json, el) {
    const shown = el.textContent.trim();
    for (const q of json.questions) {
        if (q.keyword.ja === shown) {
            return q.keyword.en;
        }
        if (q.keyword.en === shown) {
            return q.keyword.ja;
        }
    }
    throw new Error('No match: ' + shown);
}

// Stage 2 (wd_type 2), word typing: the Japanese meaning is shown, type keyword.en.
// The letter boxes already hold every letter (hidden by CSS), so read them directly;
// fall back to the JSON when the boxes are empty.
function answerForWordTyping(json, box) {
    const letters = [...box.querySelectorAll('[class*="FontBox__label_txt___"]')];
    const word = letters.map(el => el.textContent).join('').trim();
    if (word) {
        return word;
    }
    const span = box.querySelector('[class*="TypingQuestionBuilder__question___"] > span');
    const shown = span ? span.textContent.trim() : '';
    const q = json.questions.find(item => item.keyword.ja === shown);
    if (!q) {
        throw new Error('No match: ' + shown);
    }
    return q.keyword.en;
}

// Stage 2 (wd_type 2), sentence typing: the Japanese sentence is shown,
// type only the [ ] part of sentence.en (it can differ from keyword.en: copy -> copies).
function answerForSentenceTyping(json, el) {
    const shown = el.textContent.trim();
    const q = json.questions.find(item => item.sentence && item.sentence.ja.trim() === shown);
    if (!q) {
        throw new Error('No match: ' + shown);
    }
    const blanks = [];
    q.sentence.en.replace(/\[(.+?)\]/g, (m, inner) => {
        blanks.push(inner);
        return m;
    });
    return blanks.join('');
}

// Answer button: picks the handler from what is on screen.
async function showAns() {
    const json = await fetchQuestions();

    const choice = document.querySelector('[class*="MultipleChoiceQuestionBuilder__question___"]');
    if (choice) {
        return answerForChoice(json, choice);
    }

    const sentence = document.querySelector('[class*="TangoSentenceTypingQuestionBuilder__sentenceJa___"]');
    if (sentence) {
        return answerForSentenceTyping(json, sentence);
    }

    const typing = document.querySelector('[class*="TangoTypingQuestionBuilder__questionBox___"]');
    if (typing) {
        return answerForWordTyping(json, typing);
    }

    throw new Error('Question not found on screen');
}

function getButtonLabels() {
    const selector = '[class*="MultipleChoiceQuestionBuilder__choice___"] button';
    return [...document.querySelectorAll(selector)].map(button => ({
        label: button.textContent.trim(),
        button: button
    }));
}

function normalizeText(str) {
    return String(str ?? '')
        .replace(/\s+/g, ' ')
        .trim();
}

async function findButton() {
    const choiceEl = document.querySelector('[class*="MultipleChoiceQuestionBuilder__question___"]');
    if (!choiceEl) {
        return null;
    }

    const ans = await showAns();
    const normalizedAns = normalizeText(ans);
    const choices = getButtonLabels();

    const matched = choices.find(item => normalizeText(item.label) === normalizedAns);

    if (!matched) {
        console.warn('No matching button found:', {
            expected: normalizedAns,
            actualLabels: choices.map(c => c.label)
        });
        return null;
    }

    return matched.button;
}

// Auto click a button element directly
function tapButton(target) {
    if (!target) {
        throw new Error('Target button is null or undefined');
    }
    for (const type of ['mousedown', 'mouseup']) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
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

async function sendAnswer(text, delayMs = 75) {
    for (const char of text) {
        const code = char.toUpperCase().charCodeAt(0);
        
        // exclude not allowed keyCode
        if (code >= 65 && code <= 90) {
        sendKey(code);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        }
    }
    await new Promise(resolve => setTimeout(resolve, 500));     // wait for a while then send Enter
}

async function main() {
    delete document.documentElement.dataset.aaeStop;

    const isStopped = () => document.documentElement.dataset.aaeStop === "1";
    const checkStop = () => {
        if (isStopped()) throw new Error("Stopped by user");
    };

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

    const findEnabledContinueButton = () => {
        return [...document.querySelectorAll('button')].find(b => {
            if (b.textContent.trim() !== '続ける') return false;
            if (b.disabled) return false;
            if (b.getAttribute('aria-disabled') === 'true') return false;
            return true;
        });
    };

    while (true) {
        try {
            checkStop();

            // Check Continue button before answering; if present, tap and finish
            const continueBtn = findEnabledContinueButton();
            if (continueBtn) {
                tapButton(continueBtn);
                setStatus("Done!");
                return "Done!";
            }

            const choice = document.querySelector('[class*="MultipleChoiceQuestionBuilder__question___"]');
            const sentence = document.querySelector('[class*="TangoSentenceTypingQuestionBuilder__sentenceJa___"]');
            const typing = document.querySelector('[class*="TangoTypingQuestionBuilder__questionBox___"]');

            if (!choice && !sentence && !typing) {
                break;
            }

            setStatus("Running...");

            if (choice) {
                const button = await findButton();
                if (!button) {
                    throw new Error('Matching choice button not found');
                }
                tapButton(button);
            } else {
                const json = await fetchQuestions();

                if (sentence) {
                    const answer = answerForSentenceTyping(json, sentence);
                    await sendAnswer(answer);
                } else if (typing) {
                    const answer = answerForWordTyping(json, typing);
                    await sendAnswer(answer);
                    await sendKey(13);
                }
            }

            // Wait briefly for next question to render before looping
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
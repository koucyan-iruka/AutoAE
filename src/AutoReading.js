/**
 * @title Auto AE Reading Player
 * @author K
 * @version 1.0.0
 * @capabilities showAns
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

function main(){

}
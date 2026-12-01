/**
 * @title Auto AE Listan Player
 * @author Anonymous K
 * @version 1.0.0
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

async function main(){
    const xml = await fetchQuestions();
    const ans = prepareAns(xml);
    inputAns(ans);
    return("Done!")
}
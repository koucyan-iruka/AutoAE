/**
 * @title Auto AE Grammar Player
 * @author Anonymous K
 * @version 1.1.0
 * @capabilities Auto
 */

// Question XML captured by src/hook.js when the player loaded it (no extra request).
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

const norm = s => (s || '').replace(/\s+/g, '');    // remove spaces and returns

function currentQuestion(xml) {

    // whole question sentence
    const domText = norm(document.querySelector('[class*="__question___"]').textContent);

    for (const q of xml.querySelectorAll('questions > question')) {
        const qt = q.querySelector('questionText').textContent;

        // search with Japanese sentence
        const jp = norm((qt.split('\n').find(l => l.trim() && !l.includes('[')) || ''));
        if (jp && domText.includes(jp)) {
            return q;
        }
    }
    return null;   // no matches
}

function extractAnswer(q) {
    const qt = q.querySelector('questionText').textContent;
    const m = qt.match(/\[([\s\S]+)\]/);
    return m && m[1].split('/');
}

async function showAns() {
    const xml = await fetchQuestions();     // question sheet
    const q = currentQuestion(xml);
    const text = q.querySelector('questionText').textContent;
    const m = text.match(/\[([\s\S]+)\]/);
    const answer = m && m[1].split('/').map(w => w.trim()).join(' ');
    
    return(answer);
};

 // Auto click for Word Buttons
function clickWord(text) {      
    const words = [...document.querySelectorAll('[class*="sortStringList"] li')];
    const target = words.find(li => li.textContent.trim() === text);
    if (!target) throw new Error('Not Found: ' + text);
    target.click();
}

 // Auto click for Kanryo, idk, Reset Buttons
function tapButton(label) {    
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find(button => button.textContent.trim() === label);
    if (!target) throw new Error('Button not found: ' + label);
    for (const type of ['mousedown', 'mouseup']) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }
}

// main process
async function main(){

    setStatus("Composing...");
    const xml = await fetchQuestions();     // question sheet
    const q = currentQuestion(xml); // get current question
    const ans = extractAnswer(q);   // get corresponding answer

    setStatus("Running...");

    for (const word of ans) {
        clickWord(word);
        await new Promise(r => setTimeout(r, 250)); // wait 250ms
    }
    tapButton("完了");      

    return("Done!");    //DONE!!!!!
}
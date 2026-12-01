/**
 * @title Auto AE Dictan Player
 * @author Anonymous K
 * @version 1.0.0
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

async function sendAnswer(text, delayMs = 150) {
    for (const char of text) {
        const code = char.toUpperCase().charCodeAt(0);
        
        // exclude not allowed keyCode
        if (code >= 65 && code <= 90) {
        sendKey(code);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        }
    }
}

async function sendAnswerWithMiss(text, delayMs = 150) {
    // 有効な英字(A-Z)のキーコード配列を先に作る
    const codes = [];
    for (const char of text) {
        const code = char.toUpperCase().charCodeAt(0);
        if (code >= 65 && code <= 90) {
            codes.push(code);
        }
    }

    if (codes.length === 0) return;

    // 単語全体での合計ミス回数（0〜4回）を1回だけ決める
    const totalMissCount = Math.floor(Math.random() * 7);

    // 各文字の前に何回ミスを入れるかの配列（初期値すべて0）
    const missPerChar = new Array(codes.length).fill(0);
    for (let m = 0; m < totalMissCount; m++) {
        // どの文字の位置でミスするかをランダムに選ぶ
        const randomIndex = Math.floor(Math.random() * codes.length);
        missPerChar[randomIndex]++;
    }

    // 1文字ずつ送信
    for (let i = 0; i < codes.length; i++) {
        const correctCode = codes[i];
        const missCount = missPerChar[i];

        // 割り当てられた回数だけ誤入力を送信
        for (let m = 0; m < missCount; m++) {
            const wrongCode = genWrongKeyCode(correctCode);
            sendKey(wrongCode);
            await new Promise(resolve => setTimeout(resolve, delayMs));
        }

        // 正解のキーを送信
        sendKey(correctCode);
        await new Promise(resolve => setTimeout(resolve, delayMs));
    }
    setStatus("Done!");
}

async function main(){
    setStatus("Composing...");
    const xml = await fetchQuestions();
    const ans = extractAnswer(xml);

    setStatus("Running...");
    sendAnswerWithMiss(ans);
}

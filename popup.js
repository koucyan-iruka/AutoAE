// popup.js

const toggle = document.getElementById("toggleAutoShow");

// 保存されている設定を読み込み（デフォルトは true）
chrome.storage.local.get({ autoShow: true }, (data) => {
    toggle.checked = data.autoShow;
});

// スイッチ切り替え時に保存
toggle.addEventListener("change", () => {
    chrome.storage.local.set({ autoShow: toggle.checked });
});
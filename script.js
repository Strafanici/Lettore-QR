const STORAGE_KEY = "qr_scanner_history";
const MAX_HISTORY = 10;
const PREVIEW_LIMIT = 2;
const DOWNLOAD_SIZE = 400; // Cambia in 300 se preferisci 300x300

let html5QrCode = null;
let isScanning = false;
let currentFacingMode = "environment";
let lastDecodedText = "";
let lastDecodedTime = 0;
let isResultModalOpen = false;

let qrStyledInstance = null;
let generatorMode = "text"; // "text" | "vcard"
let currentLogoDataUrl = "";
let lastQrOptions = null;

// Elementi del DOM
const toggleBtn = document.getElementById("toggleBtn");
const switchBtn = document.getElementById("switchBtn");
const openGeneratorBtn = document.getElementById("openGeneratorBtn");
const placeholder = document.getElementById("placeholder");
const resultText = document.getElementById("resultText");
const copyBtn = document.getElementById("copyBtn");
const openLinkBtn = document.getElementById("openLinkBtn");

const historyPreviewList = document.getElementById("historyPreviewList");
const historyFullList = document.getElementById("historyFullList");
const historyCountBadge = document.getElementById("historyCountBadge");

// Modale Risultato
const resultModal = document.getElementById("resultModal");
const closeResultModalBtn = document.getElementById("closeResultModalBtn");
const closeResultFooterBtn = document.getElementById("closeResultFooterBtn");

// Modale Cronologia
const historyModal = document.getElementById("historyModal");
const openHistoryModalBtn = document.getElementById("openHistoryModalBtn");
const closeHistoryModalBtn = document.getElementById("closeHistoryModalBtn");
const closeHistoryFooterBtn = document.getElementById("closeHistoryFooterBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

// Modale Generatore QR
const generatorModal = document.getElementById("generatorModal");
const closeGeneratorModalBtn = document.getElementById("closeGeneratorModalBtn");
const closeGeneratorFooterBtn = document.getElementById("closeGeneratorFooterBtn");
const modeTextBtn = document.getElementById("modeTextBtn");
const modeVcardBtn = document.getElementById("modeVcardBtn");
const textModeFields = document.getElementById("textModeFields");
const vcardModeFields = document.getElementById("vcardModeFields");
const qrTextInput = document.getElementById("qrTextInput");
const vcardName = document.getElementById("vcardName");
const vcardSurname = document.getElementById("vcardSurname");
const vcardPhone = document.getElementById("vcardPhone");
const vcardEmail = document.getElementById("vcardEmail");
const vcardOrg = document.getElementById("vcardOrg");
const vcardUrl = document.getElementById("vcardUrl");

// Controlli personalizzazione QR (opzionali: se assenti nell'HTML usano valori predefiniti)
const qrDotsStyle = document.getElementById("qrDotsStyle");
const qrCornerStyle = document.getElementById("qrCornerStyle");
const qrColorStart = document.getElementById("qrColorStart");
const qrColorEnd = document.getElementById("qrColorEnd");
const qrLogoInput = document.getElementById("qrLogoInput");
const clearLogoBtn = document.getElementById("clearLogoBtn");
const generateQrBtn = document.getElementById("generateQrBtn");
const qrPreviewWrapper = document.getElementById("qrPreviewWrapper");
const qrCodeCanvas = document.getElementById("qrCodeCanvas");
const downloadQrBtn = document.getElementById("downloadQrBtn");

function isValidUrl(text) {
    try {
        const url = new URL(text);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

// --- Gestione Cronologia in localStorage ---
function loadHistory() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function saveToHistory(text) {
    let history = loadHistory();

    // Evita duplicati: rimuove eventuali voci identiche e rimette la scansione in cima
    history = history.filter((item) => item.text !== text);

    const entry = {
        text,
        date: new Date().toLocaleString("it-IT", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        })
    };

    history.unshift(entry);
    if (history.length > MAX_HISTORY) {
        history.length = MAX_HISTORY;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    renderHistory();
}

function createHistoryItemElement(item) {
    const li = document.createElement("li");
    li.className = "history-item";

    const valueDiv = document.createElement("div");
    valueDiv.className = "history-item-value";
    valueDiv.textContent = item.text;

    const metaDiv = document.createElement("div");
    metaDiv.className = "history-item-meta";

    const dateSpan = document.createElement("span");
    dateSpan.textContent = item.date;

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "history-item-actions";

    const itemCopyBtn = document.createElement("button");
    itemCopyBtn.textContent = "Copia";
    itemCopyBtn.addEventListener("click", () => copyToClipboard(item.text, itemCopyBtn));
    actionsDiv.appendChild(itemCopyBtn);

    if (isValidUrl(item.text)) {
        const itemLink = document.createElement("a");
        itemLink.href = item.text;
        itemLink.target = "_blank";
        itemLink.rel = "noopener noreferrer";
        itemLink.textContent = "Apri";
        actionsDiv.appendChild(itemLink);
    }

    metaDiv.appendChild(dateSpan);
    metaDiv.appendChild(actionsDiv);
    li.appendChild(valueDiv);
    li.appendChild(metaDiv);
    return li;
}

function renderHistory() {
    const history = loadHistory();
    historyCountBadge.textContent = history.length;

    historyPreviewList.innerHTML = "";
    if (history.length === 0) {
        historyPreviewList.innerHTML = '<li class="empty-msg">Nessuna scansione salvata.</li>';
    } else {
        history.slice(0, PREVIEW_LIMIT).forEach((item) => {
            historyPreviewList.appendChild(createHistoryItemElement(item));
        });
    }

    historyFullList.innerHTML = "";
    if (history.length === 0) {
        historyFullList.innerHTML = '<li class="empty-msg">Nessuna scansione salvata.</li>';
        clearHistoryBtn.disabled = true;
    } else {
        clearHistoryBtn.disabled = false;
        history.forEach((item) => {
            historyFullList.appendChild(createHistoryItemElement(item));
        });
    }
}

function copyToClipboard(text, buttonEl) {
    navigator.clipboard.writeText(text).then(() => {
        const originalText = buttonEl.textContent;
        buttonEl.textContent = "Copiato!";
        setTimeout(() => {
            buttonEl.textContent = originalText;
        }, 1500);
    }).catch(() => {
        alert("Impossibile copiare automaticamente.");
    });
}

// --- Modale Risultato ---
function openResultModal() {
    if (!resultModal) return;
    isResultModalOpen = true;
    resultModal.classList.remove("hidden");
}

function closeResultModal() {
    isResultModalOpen = false;
    if (resultModal) resultModal.classList.add("hidden");
    lastDecodedText = "";
}

if (closeResultModalBtn) closeResultModalBtn.addEventListener("click", closeResultModal);
if (closeResultFooterBtn) closeResultFooterBtn.addEventListener("click", closeResultModal);
if (resultModal) {
    resultModal.addEventListener("click", (e) => {
        if (e.target === resultModal) closeResultModal();
    });
}

// --- Modale Cronologia ---
function openHistoryModal() {
    renderHistory();
    historyModal.classList.remove("hidden");
}

function closeHistoryModal() {
    historyModal.classList.add("hidden");
}

openHistoryModalBtn.addEventListener("click", openHistoryModal);
openHistoryModalBtn.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openHistoryModal();
    }
});
closeHistoryModalBtn.addEventListener("click", closeHistoryModal);
closeHistoryFooterBtn.addEventListener("click", closeHistoryModal);
historyModal.addEventListener("click", (e) => {
    if (e.target === historyModal) closeHistoryModal();
});

// --- Modale Generatore QR ---
function openGeneratorModal() {
    generatorModal.classList.remove("hidden");
}

function updateLogoClearButton() {
    if (!clearLogoBtn) return;
    clearLogoBtn.classList.toggle("hidden", !currentLogoDataUrl);
}

if (qrLogoInput) {
    qrLogoInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) {
            currentLogoDataUrl = "";
            updateLogoClearButton();
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            currentLogoDataUrl = String(reader.result || "");
            updateLogoClearButton();
        };
        reader.readAsDataURL(file);
    });
}

if (clearLogoBtn) {
    clearLogoBtn.addEventListener("click", () => {
        currentLogoDataUrl = "";
        if (qrLogoInput) qrLogoInput.value = "";
        updateLogoClearButton();

        if (qrStyledInstance && lastQrOptions) {
            const updatedOptions = {
                ...lastQrOptions,
                image: undefined
            };
            lastQrOptions = updatedOptions;
            qrCodeCanvas.innerHTML = "";
            qrStyledInstance = new QRCodeStyling(updatedOptions);
            qrStyledInstance.append(qrCodeCanvas);
        }
    });
}

function closeGeneratorModal() {
    generatorModal.classList.add("hidden");
}

openGeneratorBtn.addEventListener("click", openGeneratorModal);
closeGeneratorModalBtn.addEventListener("click", closeGeneratorModal);
closeGeneratorFooterBtn.addEventListener("click", closeGeneratorModal);
generatorModal.addEventListener("click", (e) => {
    if (e.target === generatorModal) closeGeneratorModal();
});

function setGeneratorMode(mode) {
    generatorMode = mode;
    if (mode === "text") {
        modeTextBtn.classList.add("active");
        modeVcardBtn.classList.remove("active");
        textModeFields.classList.remove("hidden");
        vcardModeFields.classList.add("hidden");
    } else {
        modeVcardBtn.classList.add("active");
        modeTextBtn.classList.remove("active");
        vcardModeFields.classList.remove("hidden");
        textModeFields.classList.add("hidden");
    }
}

modeTextBtn.addEventListener("click", () => setGeneratorMode("text"));
modeVcardBtn.addEventListener("click", () => setGeneratorMode("vcard"));

if (qrLogoInput) {
    qrLogoInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) {
            currentLogoDataUrl = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            currentLogoDataUrl = String(reader.result || "");
        };
        reader.readAsDataURL(file);
    });
}

function buildVCardPayload() {
    const name = vcardName.value.trim();
    const surname = vcardSurname.value.trim();
    const fullName = `${name} ${surname}`.trim();
    const phone = vcardPhone.value.trim();
    const email = vcardEmail.value.trim();
    const org = vcardOrg.value.trim();
    const url = vcardUrl.value.trim();

    const parts = [];

    if (fullName) parts.push(fullName);
    if (org) parts.push(org);
    if (phone) parts.push(`Tel. ${phone}`);
    if (email) parts.push(`Email ${email}`);
    if (url) parts.push(`Sito Web ${url}`);

    return parts.join("\n");
}

generateQrBtn.addEventListener("click", () => {
    if (typeof QRCodeStyling === "undefined") {
        alert("Libreria qr-code-styling non caricata. Controlla il tag script in index.html.");
        return;
    }

    const payload = generatorMode === "vcard"
        ? buildVCardPayload()
        : qrTextInput.value.trim();

    if (!payload) {
        alert("Inserisci un link, un testo o almeno un dato del biglietto da visita.");
        return;
    }

    const dotsType = qrDotsStyle ? qrDotsStyle.value : "rounded";
    const cornerType = qrCornerStyle ? qrCornerStyle.value : "extra-rounded";
    const c1 = qrColorStart ? qrColorStart.value : "#0f172a";
    const c2 = qrColorEnd ? qrColorEnd.value : "#2563eb";
    const useGradient = c1.toLowerCase() !== c2.toLowerCase();

    const options = {
        width: 240,
        height: 240,
        data: payload,
        image: currentLogoDataUrl || undefined,
        margin: 8,
        qrOptions: { errorCorrectionLevel: "H" },
        dotsOptions: {
            type: dotsType,
            color: c1,
            gradient: useGradient
                ? {
                    type: "linear",
                    rotation: 0.78,
                    colorStops: [
                        { offset: 0, color: c1 },
                        { offset: 1, color: c2 }
                    ]
                }
                : undefined
        },
        cornersSquareOptions: {
            type: cornerType,
            color: c1
        },
        cornersDotOptions: {
            type: cornerType === "square" ? "square" : "dot",
            color: c2
        },
        backgroundOptions: {
            color: "#ffffff"
        },
        imageOptions: {
            crossOrigin: "anonymous",
            margin: 6,
            imageSize: 0.25
        }
    };

    lastQrOptions = options;

    qrCodeCanvas.innerHTML = "";
    qrStyledInstance = new QRCodeStyling(options);
    qrStyledInstance.append(qrCodeCanvas);
    qrPreviewWrapper.classList.remove("hidden");
});

downloadQrBtn.addEventListener("click", () => {
    if (!qrStyledInstance || !lastQrOptions) {
        alert("Genera prima un codice QR.");
        return;
    }

    const downloadQr = new QRCodeStyling({
        ...lastQrOptions,
        width: DOWNLOAD_SIZE,
        height: DOWNLOAD_SIZE,
        margin: Math.round(DOWNLOAD_SIZE * 0.04)
    });

    downloadQr.download({
        name: generatorMode === "vcard" ? "biglietto-qr" : "codice-qr",
        extension: "png"
    });
});

// --- Gestione Scanner QR ---
function onScanSuccess(decodedText) {
    if (isResultModalOpen) return;

    const text = typeof decodedText === "string"
        ? decodedText
        : (decodedText && decodedText.decodedText) || "";
    if (!text) return;

    const now = Date.now();
    if (text === lastDecodedText && now - lastDecodedTime < 3000) {
        return;
    }

    lastDecodedText = text;
    lastDecodedTime = now;

    try {
        if (navigator.vibrate) navigator.vibrate(100);
    } catch { /* ignora su browser che bloccano la vibrazione */ }

    if (resultText) {
        resultText.textContent = text;
    }

    if (openLinkBtn) {
        if (isValidUrl(text)) {
            openLinkBtn.href = text;
            openLinkBtn.classList.remove("hidden");
        } else {
            openLinkBtn.classList.add("hidden");
        }
    }

    try {
        saveToHistory(text);
    } catch (err) {
        console.error("Errore salvataggio cronologia:", err);
    }

    if (resultModal) {
        openResultModal();
    } else {
        alert("QR letto:\n" + text);
        lastDecodedText = "";
    }
}

async function startScanner() {
    if (typeof Html5Qrcode === "undefined") {
        alert("Libreria html5-qrcode non caricata. Controlla la connessione o il CDN.");
        return;
    }

    if (!html5QrCode) {
        html5QrCode = new Html5Qrcode("reader");
    }

    try {
        await html5QrCode.start(
            { facingMode: currentFacingMode },
            { fps: 15, qrbox: { width: 220, height: 220 } },
            onScanSuccess,
            () => { }
        );

        isScanning = true;
        placeholder.classList.add("hidden");
        toggleBtn.textContent = "Ferma Fotocamera";
        toggleBtn.classList.add("stop");
        switchBtn.disabled = false;
    } catch (err) {
        console.error("Dettaglio startScanner:", err);
        const name = err && err.name ? err.name : "Errore";
        const msg = err && err.message ? err.message : String(err);
        alert(`Errore fotocamera (${name}): ${msg}`);
    }
}

async function stopScanner() {
    if (html5QrCode && isScanning) {
        await html5QrCode.stop();
        isScanning = false;
        placeholder.classList.remove("hidden");
        toggleBtn.textContent = "Avvia Fotocamera";
        toggleBtn.classList.remove("stop");
        switchBtn.disabled = true;
    }
}

// --- Eventi pulsanti ---
toggleBtn.addEventListener("click", () => {
    if (isScanning) {
        stopScanner();
    } else {
        startScanner();
    }
});

switchBtn.addEventListener("click", async () => {
    if (!isScanning) return;
    currentFacingMode = currentFacingMode === "environment" ? "user" : "environment";
    await stopScanner();
    await startScanner();
});

copyBtn.addEventListener("click", () => {
    if (lastDecodedText) {
        copyToClipboard(lastDecodedText, copyBtn);
    }
});

clearHistoryBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    renderHistory();
});

renderHistory();

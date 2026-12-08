
const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");

const paperSize = document.getElementById("paperSize");
const pageSelection = document.getElementById("pageSelection");
const customPageContainer = document.getElementById("customPageContainer");

const printColor = document.getElementById("printColor");
const printSide = document.getElementById("printSide");
const pageFit = document.getElementById("pageFit");

const previewInfo = document.getElementById("previewInfo");
const previewMessage = document.getElementById("previewMessage");
const previewNavigation = document.getElementById("previewNavigation");

const pageFrame = document.getElementById("pageFrame");
const pdfCanvas = document.getElementById("pdfCanvas");

const previousPage = document.getElementById("previousPage");
const nextPage = document.getElementById("nextPage");
const pageCounter = document.getElementById("pageCounter");

let selectedFile = null;
let pdfDocument = null;

let selectedPages = [];
let currentPageIndex = 0;
let renderVersion = 0;


// ======================================
// 1. PDF.JS CONFIGURATION
// ======================================

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";


// ======================================
// 2. FILE SELECTION
// ======================================

fileInput.addEventListener("change", async function () {

    const file = fileInput.files[0];

    if (!file) {
        return;
    }

    selectedFile = file;

    fileName.innerText = file.name;

    document.getElementById("summaryFile").innerText =
        "Document: " + file.name;

    pdfDocument = null;
    selectedPages = [];
    currentPageIndex = 0;

    previewNavigation.hidden = true;
    pageFrame.hidden = true;
    previewMessage.hidden = false;

    if (file.type !== "application/pdf") {

        previewInfo.innerText = "PDF preview is required for this file.";

        previewMessage.innerHTML =
            "<p>DOC/DOCX preview will be added later.</p>";

        updateSummary();

        return;
    }

    await loadPDF(file);

});


// ======================================
// 3. LOAD PDF
// ======================================

async function loadPDF(file) {

    previewInfo.innerText = "Loading PDF...";

    previewMessage.innerHTML = "<p>Loading document...</p>";

    try {

        const fileData = await file.arrayBuffer();

        pdfDocument = await pdfjsLib.getDocument({
            data: new Uint8Array(fileData)
        }).promise;

        previewMessage.hidden = true;

        previewInfo.innerText =
            "Total Pages: " + pdfDocument.numPages;

        updatePreview();

    } catch (error) {

        pdfDocument = null;

        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>Unable to open this PDF. Please select a valid file.</p>";

        previewInfo.innerText = "PDF loading failed.";

        console.error(error);

    }

}


// ======================================
// 4. GET SELECTED PAGES
// ======================================

function getSelectedPages() {

    if (!pdfDocument) {
        return [];
    }

    const totalPages = pdfDocument.numPages;

    const pages = [];

    if (pageSelection.value === "All") {

        for (let i = 1; i <= totalPages; i++) {
            pages.push(i);
        }

    }

    else if (pageSelection.value === "Odd") {

        for (let i = 1; i <= totalPages; i += 2) {
            pages.push(i);
        }

    }

    else if (pageSelection.value === "Even") {

        for (let i = 2; i <= totalPages; i += 2) {
            pages.push(i);
        }

    }

    else if (pageSelection.value === "Custom") {

        const input = document.getElementById("customPages");

        if (!input || input.value.trim() === "") {
            return [];
        }

        const parts = input.value.split(",");

        for (let i = 0; i < parts.length; i++) {

            const part = parts[i].trim();

            if (/^\d+$/.test(part)) {

                const number = Number(part);

                if (number < 1 || number > totalPages) {
                    return null;
                }

                pages.push(number);

            }

            else if (/^\d+\s*-\s*\d+$/.test(part)) {

                const range = part.split("-");

                const start = Number(range[0].trim());
                const end = Number(range[1].trim());

                if (
                    start < 1 ||
                    end > totalPages ||
                    start > end
                ) {
                    return null;
                }

                for (let j = start; j <= end; j++) {
                    pages.push(j);
                }

            }

            else {

                return null;

            }

        }

    }

    return [...new Set(pages)].sort(function (a, b) {
        return a - b;
    });

}


// ======================================
// 5. CUSTOM PAGE INPUT USING DOM
// ======================================

pageSelection.addEventListener("change", function () {

    customPageContainer.innerHTML = "";

    if (pageSelection.value === "Custom") {

        const box = document.createElement("div");
        box.className = "custom-page-box";

        const label = document.createElement("label");
        label.innerText = "Enter Page Numbers";

        const input = document.createElement("input");

        input.type = "text";
        input.id = "customPages";
        input.className = "custom-page-input";
        input.placeholder = "Example: 1-5, 8, 10-12";

        const help = document.createElement("p");

        help.innerText =
            "Separate page numbers with commas. Use hyphens for ranges.";

        const error = document.createElement("p");
        error.id = "customPageError";
        error.className = "custom-error";

        box.appendChild(label);
        box.appendChild(input);
        box.appendChild(help);
        box.appendChild(error);

        customPageContainer.appendChild(box);

        input.addEventListener("input", function () {

            currentPageIndex = 0;
            updatePreview();

        });

    }

    currentPageIndex = 0;

    updatePreview();

});


// ======================================
// 6. PAPER DIMENSIONS
// ======================================

function getPaperDimensions(page) {

    const size = paperSize.value;

    if (size === "A4") {
        return { width: 210, height: 297 };
    }

    if (size === "A3") {
        return { width: 297, height: 420 };
    }

    if (size === "Letter") {
        return { width: 216, height: 279 };
    }

    const viewport = page.getViewport({ scale: 1 });

    return {
        width: viewport.width,
        height: viewport.height
    };

}


// ======================================
// 7. RENDER ONE PAGE ONLY
// ======================================

async function renderCurrentPage() {

    if (!pdfDocument || selectedPages.length === 0) {
        return;
    }

    const version = ++renderVersion;

    const pageNumber = selectedPages[currentPageIndex];

    previewMessage.hidden = true;
    pageFrame.hidden = false;
    previewNavigation.hidden = false;

    previewInfo.innerText =
        "Showing selected page " + (currentPageIndex + 1) +
        " of " + selectedPages.length;

    pageCounter.innerText =
        "Page " + pageNumber + " of " + pdfDocument.numPages;

    previousPage.disabled = currentPageIndex === 0;

    nextPage.disabled =
        currentPageIndex === selectedPages.length - 1;

    const page = await pdfDocument.getPage(pageNumber);

    if (version !== renderVersion) {
        return;
    }

    const originalViewport = page.getViewport({
        scale: 1
    });

    const paper = getPaperDimensions(page);

    // Preview stage available dimensions
    const stageWidth = document.getElementById("previewStage").clientWidth - 30;
    const stageHeight = document.getElementById("previewStage").clientHeight - 30;

    // Calculate paper frame ratio
    const paperRatio = paper.width / paper.height;

    let frameWidth = stageWidth;
    let frameHeight = frameWidth / paperRatio;

    if (frameHeight > stageHeight) {

        frameHeight = stageHeight;
        frameWidth = frameHeight * paperRatio;

    }

    pageFrame.style.width = frameWidth + "px";
    pageFrame.style.height = frameHeight + "px";

    // Calculate PDF content scale
    const fitMode = pageFit.value;

    const fitPageScale = Math.min(
        frameWidth / originalViewport.width,
        frameHeight / originalViewport.height
    );

    let scale = fitPageScale;

    if (fitMode === "width") {

        // Fit width, but never exceed available height
        scale = Math.min(
            frameWidth / originalViewport.width,
            frameHeight / originalViewport.height
        );

    }

    else if (fitMode === "actual") {

        // Actual-size preference, bounded to the preview frame
        scale = Math.min(1, fitPageScale);

    }

    const viewport = page.getViewport({
        scale: scale
    });

    const pixelRatio = window.devicePixelRatio || 1;

    pdfCanvas.width = Math.ceil(viewport.width * pixelRatio);
    pdfCanvas.height = Math.ceil(viewport.height * pixelRatio);

    pdfCanvas.style.width = viewport.width + "px";
    pdfCanvas.style.height = viewport.height + "px";

    // Center content inside the paper
    pdfCanvas.style.maxWidth = "100%";
    pdfCanvas.style.maxHeight = "100%";

    const context = pdfCanvas.getContext("2d");

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    // Black & White preview
    if (printColor.value === "BW") {
        pdfCanvas.classList.add("grayscale");
    } else {
        pdfCanvas.classList.remove("grayscale");
    }

    try {

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;

    } catch (error) {

        if (version !== renderVersion) {
            return;
        }

        console.error(error);

    }

}


// ======================================
// 8. UPDATE PREVIEW
// ======================================

function updatePreview() {

    updateSummary();

    if (!pdfDocument) {
        return;
    }

    const pages = getSelectedPages();

    selectedPages = pages || [];

    if (pages === null) {

        renderVersion++;

        pageFrame.hidden = true;
        previewNavigation.hidden = true;
        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>Invalid page numbers. Check your page range.</p>";

        previewInfo.innerText = "Invalid page selection.";

        return;

    }

    if (selectedPages.length === 0) {

        renderVersion++;

        pageFrame.hidden = true;
        previewNavigation.hidden = true;
        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>No page selected. Enter page numbers.</p>";

        previewInfo.innerText = "Selected Pages: 0";

        return;

    }

    if (currentPageIndex >= selectedPages.length) {
        currentPageIndex = selectedPages.length - 1;
    }

    if (currentPageIndex < 0) {
        currentPageIndex = 0;
    }

    const error = document.getElementById("customPageError");

    if (error) {
        error.innerText = "";
    }

    renderCurrentPage();

}


// ======================================
// 9. PREVIOUS PAGE
// ======================================

previousPage.addEventListener("click", function () {

    if (currentPageIndex > 0) {

        currentPageIndex--;

        renderCurrentPage();

    }

});


// ======================================
// 10. NEXT PAGE
// ======================================

nextPage.addEventListener("click", function () {

    if (currentPageIndex < selectedPages.length - 1) {

        currentPageIndex++;

        renderCurrentPage();

    }

});


// ======================================
// 11. PAPER SIZE CHANGE
// ======================================

paperSize.addEventListener("change", function () {

    currentPageIndex = 0;

    updatePreview();

});


// ======================================
// 12. PAGE FIT CHANGE
// ======================================

pageFit.addEventListener("change", function () {

    renderCurrentPage();

});


// ======================================
// 13. COLOR CHANGE
// ======================================

printColor.addEventListener("change", function () {

    renderCurrentPage();

    updateSummary();

});


// ======================================
// 14. ORDER SUMMARY
// ======================================

function getPageDescription() {

    if (pageSelection.value === "All") {
        return "All Pages";
    }

    if (pageSelection.value === "Odd") {
        return "Odd Pages";
    }

    if (pageSelection.value === "Even") {
        return "Even Pages";
    }

    const input = document.getElementById("customPages");

    return input ? input.value : "Custom Pages";

}


function updateSummary() {

    document.getElementById("summaryPaper").innerText =
        "Paper Size: " + paperSize.value;

    document.getElementById("summaryPages").innerText =
        "Pages: " + getPageDescription();

    document.getElementById("summaryColor").innerText =
        "Print Color: " +
        (printColor.value === "BW" ? "Black & White" : "Color");

    document.getElementById("summarySide").innerText =
        "Print Side: " +
        (printSide.value === "Single" ? "Single Side" : "Double Side");

    const pages = getSelectedPages();

    document.getElementById("summaryTotalPages").innerText =
        "Selected Pages: " +
        (pages === null ? "Invalid" : pages.length);

}


printColor.addEventListener("change", updateSummary);
printSide.addEventListener("change", updateSummary);


// ======================================
// 15. CONTINUE BUTTON
// ======================================

document.getElementById("submitButton").addEventListener("click", function () {

    if (!selectedFile) {
        alert("Please upload a document first!");
        return;
    }

    if (!pdfDocument) {
        alert("Currently, only PDF orders are supported.");
        return;
    }

    const pages = getSelectedPages();

    if (pages === null || pages.length === 0) {
        alert("Please enter valid page numbers.");
        return;
    }

    alert(
        "Document: " + selectedFile.name +
        "\nSelected Pages: " + pages.join(", ") +
        "\nPaper: " + paperSize.value +
        "\nColor: " + printColor.value +
        "\nPrint Side: " + printSide.value
    );

});


// ======================================
// 16. WINDOW RESIZE
// ======================================

window.addEventListener("resize", function () {

    if (pdfDocument) {
        renderCurrentPage();
    }

});


// Initial summary
updateSummary();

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
const previewPages = document.getElementById("previewPages");
const previewStage = document.getElementById("previewStage");

let selectedFile = null;
let pdfDocument = null;
let selectedPages = [];
let renderVersion = 0;

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";


// ======================================
// 1. FILE SELECTION
// ======================================

fileInput.addEventListener("change", async function () {

    const file = fileInput.files[0];

    if (!file) return;

    selectedFile = file;

    fileName.innerText = file.name;

    document.getElementById("summaryFile").innerText =
        "Document: " + file.name;

    pdfDocument = null;
    selectedPages = [];

    renderVersion++;
    previewPages.innerHTML = "";

    previewMessage.hidden = false;
    previewMessage.innerHTML = "<p>Loading document...</p>";

    if (!file.name.toLowerCase().endsWith(".pdf")) {

        previewInfo.innerText = "PDF preview is required for this file.";

        previewMessage.innerHTML =
            "<p>DOC/DOCX preview will be added later.</p>";

        updateSummary();
        return;
    }

    await loadPDF(file);

});


// ======================================
// 2. LOAD PDF
// ======================================

async function loadPDF(file) {

    previewInfo.innerText = "Loading PDF...";

    try {

        const fileData = await file.arrayBuffer();

        pdfDocument = await pdfjsLib.getDocument({
            data: new Uint8Array(fileData)
        }).promise;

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
// 3. GET SELECTED PAGES
// ======================================

function getSelectedPages() {

    if (!pdfDocument) return [];

    const totalPages = pdfDocument.numPages;
    const pages = [];

    if (pageSelection.value === "All") {

        for (let i = 1; i <= totalPages; i++) {
            pages.push(i);
        }

    } else if (pageSelection.value === "Odd") {

        for (let i = 1; i <= totalPages; i += 2) {
            pages.push(i);
        }

    } else if (pageSelection.value === "Even") {

        for (let i = 2; i <= totalPages; i += 2) {
            pages.push(i);
        }

    } else if (pageSelection.value === "Custom") {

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

            } else if (/^\d+\s*-\s*\d+$/.test(part)) {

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

            } else {
                return null;
            }

        }

    }

    return [...new Set(pages)].sort(function (a, b) {
        return a - b;
    });

}


// ======================================
// 4. CUSTOM PAGE INPUT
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

        // BACK TO PAGE SELECTION BUTTON
        const backButton = document.createElement("button");

        backButton.type = "button";
        backButton.className = "custom-back-button";
        backButton.innerText = "← Back to Page Selection";

        backButton.addEventListener("click", function () {

            pageSelection.value = "All";

            customPageContainer.innerHTML = "";

            updatePreview();

        });

        box.appendChild(label);
        box.appendChild(input);
        box.appendChild(help);
        box.appendChild(error);
        box.appendChild(backButton);

        customPageContainer.appendChild(box);

        input.addEventListener("input", function () {
            updatePreview();
        });

    }

    updatePreview();

});


// ======================================
// 5. PAPER DIMENSIONS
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
// 6. RENDER ALL SELECTED PAGES
// ======================================

async function renderAllPages() {

    if (!pdfDocument || selectedPages.length === 0) {
        return;
    }

    const version = ++renderVersion;

    previewPages.innerHTML = "";
    previewMessage.hidden = true;

    previewInfo.innerText =
        "Showing " + selectedPages.length + " selected page(s)";

    const availableWidth = Math.max(
        100,
        previewStage.clientWidth - 42
    );

    const availableHeight = Math.max(
        100,
        previewStage.clientHeight - 42
    );

    for (let i = 0; i < selectedPages.length; i++) {

        if (version !== renderVersion) return;

        const pageNumber = selectedPages[i];

        try {

            const page = await pdfDocument.getPage(pageNumber);

            if (version !== renderVersion) return;

            const originalViewport = page.getViewport({
                scale: 1
            });

            const paper = getPaperDimensions(page);

            const paperRatio = paper.width / paper.height;

            // Paper preview dimensions
            let frameWidth = availableWidth;
            let frameHeight = frameWidth / paperRatio;

            // Fit the complete paper frame inside the preview height
            if (frameHeight > availableHeight) {

                frameHeight = availableHeight;
                frameWidth = frameHeight * paperRatio;

            }

            const widthScale =
                frameWidth / originalViewport.width;

            const heightScale =
                frameHeight / originalViewport.height;

            let scale;

            // FIT TO PAGE
            if (pageFit.value === "page") {

                scale = Math.min(widthScale, heightScale);

            }

            // FIT WIDTH
            else if (pageFit.value === "width") {

                scale = widthScale;

            }

            // ACTUAL SIZE (BOUNDED)
            else {

                scale = Math.min(
                    1,
                    widthScale,
                    heightScale
                );

            }

            const viewport = page.getViewport({
                scale: scale
            });

            // Create page container
            const pageBox = document.createElement("div");
            pageBox.className = "preview-page";

            if (printColor.value === "BW") {
                pageBox.classList.add("grayscale");
            }

            pageBox.style.width = frameWidth + "px";

            if (pageFit.value === "width") {

                pageBox.style.height =
                    Math.max(frameHeight, viewport.height) + "px";

            } else {

                pageBox.style.height = frameHeight + "px";

            }

            // Page label
            const pageLabel = document.createElement("span");
            pageLabel.className = "preview-page-label";
            pageLabel.innerText = "Page " + pageNumber;

            // Canvas
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");

            const pixelRatio = window.devicePixelRatio || 1;

            canvas.width = Math.ceil(
                viewport.width * pixelRatio
            );

            canvas.height = Math.ceil(
                viewport.height * pixelRatio
            );

            canvas.style.width = viewport.width + "px";
            canvas.style.height = viewport.height + "px";

            // Add elements
            pageBox.appendChild(pageLabel);
            pageBox.appendChild(canvas);

            previewPages.appendChild(pageBox);

            // Render page
            await page.render({
                canvasContext: context,
                viewport: viewport,
                transform: [
                    pixelRatio, 0,
                    0, pixelRatio,
                    0, 0
                ]
            }).promise;

        } catch (error) {

            if (version !== renderVersion) return;

            console.error(
                "Error rendering page " + pageNumber,
                error
            );

        }

    }

}


// ======================================
// 7. UPDATE PREVIEW
// ======================================

function updatePreview() {

    updateSummary();

    if (!pdfDocument) return;

    const pages = getSelectedPages();

    selectedPages = pages || [];

    if (pages === null) {

        renderVersion++;

        previewPages.innerHTML = "";
        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>Invalid page numbers. Check your page range.</p>";

        previewInfo.innerText = "Invalid page selection.";

        const error = document.getElementById("customPageError");

        if (error) {
            error.innerText =
                "Enter valid page numbers between 1 and " +
                pdfDocument.numPages + ".";
        }

        return;

    }

    if (selectedPages.length === 0) {

        renderVersion++;

        previewPages.innerHTML = "";
        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>No page selected. Enter page numbers.</p>";

        previewInfo.innerText = "Selected Pages: 0";

        return;

    }

    const error = document.getElementById("customPageError");

    if (error) {
        error.innerText = "";
    }

    renderAllPages();

}


// ======================================
// 8. SETTINGS CHANGE
// ======================================

paperSize.addEventListener("change", updatePreview);
pageFit.addEventListener("change", updatePreview);
printColor.addEventListener("change", updatePreview);
printSide.addEventListener("change", updateSummary);


// ======================================
// 9. ORDER SUMMARY
// ======================================

function getPageDescription() {

    if (pageSelection.value === "All") return "All Pages";
    if (pageSelection.value === "Odd") return "Odd Pages";
    if (pageSelection.value === "Even") return "Even Pages";

    const input = document.getElementById("customPages");

    return input ? input.value : "Custom Pages";

}


function updateSummary() {

    document.getElementById("summaryPaper").innerText =
        "Paper Size: " +
        (paperSize.value === "All" ? "Original Size" : paperSize.value);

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


// ======================================
// 10. CONTINUE BUTTON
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
// 11. WINDOW RESIZE
// ======================================

let resizeTimer;

window.addEventListener("resize", function () {

    if (pdfDocument) {

        clearTimeout(resizeTimer);

        resizeTimer = setTimeout(function () {
            updatePreview();
        }, 300);

    }

});


// INITIAL SUMMARY
updateSummary();

const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");

const paperSize = document.getElementById("paperSize");
const pageSelection = document.getElementById("pageSelection");
const customPageContainer = document.getElementById("customPageContainer");

const printColor = document.getElementById("printColor");
const printSide = document.getElementById("printSide");
const pageFit = document.getElementById("pageFit");

const previewContainer = document.getElementById("previewContainer");
const previewInfo = document.getElementById("previewInfo");
const previewMessage = document.getElementById("previewMessage");

let selectedFile = null;
let pdfDocument = null;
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

    if (file.type !== "application/pdf") {

        pdfDocument = null;

        previewContainer.innerHTML = "";

        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>DOC/DOCX preview will be available in a later update.</p>";

        previewInfo.innerText = "PDF preview is not available for this file.";

        updateSummary();

        return;
    }

    await loadPDF(file);

});


// ======================================
// 3. LOAD PDF
// ======================================

async function loadPDF(file) {

    previewContainer.innerHTML = "";

    previewMessage.hidden = false;

    previewMessage.innerHTML = "<p>Loading PDF...</p>";

    previewInfo.innerText = "Loading document...";

    try {

        const fileData = await file.arrayBuffer();

        pdfDocument = await pdfjsLib.getDocument({
            data: new Uint8Array(fileData)
        }).promise;

        previewMessage.hidden = true;

        previewInfo.innerText =
            "Total Pages: " + pdfDocument.numPages;

        updateSummary();

        await createPDFPreview();

    } catch (error) {

        pdfDocument = null;

        previewContainer.innerHTML = "";

        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>Unable to open this PDF. Please select a valid PDF.</p>";

        previewInfo.innerText = "PDF loading failed.";

        console.error(error);

    }

}


// ======================================
// 4. GET SELECTED PAGE NUMBERS
// ======================================

function getSelectedPages() {

    if (!pdfDocument) {
        return [];
    }

    const totalPages = pdfDocument.numPages;

    const selectedPages = [];

    // All pages
    if (pageSelection.value === "All") {

        for (let i = 1; i <= totalPages; i++) {
            selectedPages.push(i);
        }

    }

    // Odd pages
    else if (pageSelection.value === "Odd") {

        for (let i = 1; i <= totalPages; i += 2) {
            selectedPages.push(i);
        }

    }

    // Even pages
    else if (pageSelection.value === "Even") {

        for (let i = 2; i <= totalPages; i += 2) {
            selectedPages.push(i);
        }

    }

    // Custom pages
    else if (pageSelection.value === "Custom") {

        const input = document.getElementById("customPages");

        if (!input || input.value.trim() === "") {
            return [];
        }

        const value = input.value.trim();

        const parts = value.split(",");

        for (let i = 0; i < parts.length; i++) {

            const part = parts[i].trim();

            if (/^\d+$/.test(part)) {

                const pageNumber = Number(part);

                if (
                    pageNumber < 1 ||
                    pageNumber > totalPages
                ) {
                    return null;
                }

                selectedPages.push(pageNumber);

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
                    selectedPages.push(j);
                }

            }

            else {

                return null;

            }

        }

    }

    // Remove duplicate page numbers and sort
    const uniquePages = [...new Set(selectedPages)];

    uniquePages.sort(function (a, b) {
        return a - b;
    });

    return uniquePages;

}


// ======================================
// 5. CREATE CUSTOM PAGE INPUT USING DOM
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

            updatePreview();

        });

    }

    updatePreview();

});


// ======================================
// 6. PAPER SIZE DIMENSIONS
// ======================================

function getPaperDimensions(page) {

    const size = paperSize.value;

    // A4 ratio
    if (size === "A4") {

        return {
            width: 210,
            height: 297
        };

    }

    // A3 ratio
    if (size === "A3") {

        return {
            width: 297,
            height: 420
        };

    }

    // Letter ratio
    if (size === "Letter") {

        return {
            width: 216,
            height: 279
        };

    }

    // Original PDF page ratio
    const originalViewport = page.getViewport({
        scale: 1
    });

    return {
        width: originalViewport.width,
        height: originalViewport.height
    };

}


// ======================================
// 7. CREATE PDF PREVIEW USING DOM
// ======================================

async function createPDFPreview() {

    if (!pdfDocument) {
        return;
    }

    const currentVersion = ++renderVersion;

    previewContainer.innerHTML = "";

    const pages = getSelectedPages();

    if (pages === null) {

        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>Please enter valid page numbers within the document range.</p>";

        previewInfo.innerText = "Invalid page selection.";

        return;

    }

    if (pages.length === 0) {

        previewMessage.hidden = false;

        previewMessage.innerHTML =
            "<p>No pages selected. Enter page numbers to see the preview.</p>";

        previewInfo.innerText = "Selected Pages: 0";

        return;

    }

    previewMessage.hidden = true;

    previewInfo.innerText =
        "Showing " + pages.length + " of " +
        pdfDocument.numPages + " pages";

    for (let i = 0; i < pages.length; i++) {

        if (currentVersion !== renderVersion) {
            return;
        }

        const pageNumber = pages[i];

        const page = await pdfDocument.getPage(pageNumber);

        const originalViewport = page.getViewport({
            scale: 1
        });

        // Create preview card
        const card = document.createElement("div");

        card.className = "preview-card";

        const pageBox = document.createElement("div");

        pageBox.className = "preview-page";

        const canvas = document.createElement("canvas");

        const label = document.createElement("p");

        label.innerText = "Page " + pageNumber;

        const paper = getPaperDimensions(page);

        // Preview frame size
        const frameWidth = 190;

        const frameHeight =
            frameWidth * (paper.height / paper.width);

        pageBox.style.width = frameWidth + "px";
        pageBox.style.height = frameHeight + "px";

        // Calculate PDF rendering scale
        const fitMode = pageFit.value;

        let scale = 1;

        if (fitMode === "page") {

            const scaleWidth = frameWidth / originalViewport.width;

            const scaleHeight = frameHeight / originalViewport.height;

            scale = Math.min(scaleWidth, scaleHeight);

        }

        else if (fitMode === "width") {

            scale = frameWidth / originalViewport.width;

        }

        else if (fitMode === "actual") {

            scale = 1;

        }

        const viewport = page.getViewport({
            scale: scale
        });

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        canvas.style.width = viewport.width + "px";
        canvas.style.height = viewport.height + "px";

        const context = canvas.getContext("2d");

        pageBox.appendChild(canvas);

        card.appendChild(pageBox);

        card.appendChild(label);

        previewContainer.appendChild(card);

        // Render PDF page
        try {

            await page.render({
                canvasContext: context,
                viewport: viewport
            }).promise;

        } catch (error) {

            if (currentVersion !== renderVersion) {
                return;
            }

            console.error(error);

        }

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

    const error = document.getElementById("customPageError");

    if (pageSelection.value === "Custom" && error) {

        if (pages === null) {

            error.innerText =
                "Invalid page numbers. Check the page range.";

        }

        else {

            error.innerText = "";

        }

    }

    createPDFPreview();

}


// ======================================
// 9. PAPER SIZE CHANGE
// ======================================

paperSize.addEventListener("change", function () {

    updatePreview();

});


// ======================================
// 10. PAGE FIT CHANGE
// ======================================

pageFit.addEventListener("change", function () {

    updatePreview();

});


// ======================================
// 11. UPDATE ORDER SUMMARY
// ======================================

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

    if (input && input.value.trim() !== "") {
        return input.value;
    }

    return "Custom Pages";

}


// ======================================
// 12. OTHER SETTINGS
// ======================================

printColor.addEventListener("change", updateSummary);

printSide.addEventListener("change", updateSummary);


// ======================================
// 13. CONTINUE BUTTON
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


// Initial summary
updateSummary();

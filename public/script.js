
const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");

const pageSelection = document.getElementById("pageSelection");
const customPageContainer = document.getElementById("customPageContainer");

const paperSize = document.getElementById("paperSize");
const printColor = document.getElementById("printColor");
const printSide = document.getElementById("printSide");

const previewSection = document.getElementById("previewSection");
const previewContainer = document.getElementById("previewContainer");
const previewInfo = document.getElementById("previewInfo");

let selectedFile = null;
let pdfDocument = null;


// ======================================
// 1. PDF.JS CONFIGURATION
// ======================================

if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}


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

    previewSection.hidden = false;

    previewContainer.innerHTML = "";

    if (file.type === "application/pdf") {

        if (!window.pdfjsLib) {
            previewInfo.innerText = "PDF preview library could not load.";
            return;
        }

        await loadPDF(file);

    } else {

        pdfDocument = null;

        previewInfo.innerText =
            "Preview is currently available for PDF files only. DOC/DOCX preview will be added later.";

    }

    updateSummary();

});


// ======================================
// 3. LOAD PDF DOCUMENT
// ======================================

async function loadPDF(file) {

    previewInfo.innerText = "Loading PDF preview...";

    try {

        const fileData = await file.arrayBuffer();

        pdfDocument = await pdfjsLib.getDocument({
            data: new Uint8Array(fileData)
        }).promise;

        previewInfo.innerText =
            "Total Pages: " + pdfDocument.numPages;

        createPDFPreview();

    } catch (error) {

        previewInfo.innerText =
            "Unable to load this PDF. Please select a valid PDF file.";

        console.error(error);

    }

}


// ======================================
// 4. CREATE PDF PREVIEW USING DOM
// ======================================

async function createPDFPreview() {

    previewContainer.innerHTML = "";

    if (!pdfDocument) {
        return;
    }

    for (let i = 1; i <= pdfDocument.numPages; i++) {

        const page = await pdfDocument.getPage(i);

        const viewport = page.getViewport({
            scale: 0.7
        });

        const card = document.createElement("div");
        card.className = "preview-card";

        const pageBox = document.createElement("div");
        pageBox.className = "preview-page";

        const canvas = document.createElement("canvas");

        const context = canvas.getContext("2d");

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        const pageLabel = document.createElement("p");
        pageLabel.innerText = "Page " + i;

        // Paper dimensions
        const dimensions = getPaperDimensions();

        pageBox.style.width = dimensions.width + "px";
        pageBox.style.height = dimensions.height + "px";

        pageBox.appendChild(canvas);

        card.appendChild(pageBox);
        card.appendChild(pageLabel);

        previewContainer.appendChild(card);

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;

    }

}


// ======================================
// 5. PAPER SIZE DIMENSIONS
// ======================================

function getPaperDimensions() {

    const size = paperSize.value;

    if (size === "A4") {
        return {
            width: 150,
            height: 212
        };
    }

    if (size === "A3") {
        return {
            width: 150,
            height: 212 * 1.414
        };
    }

    if (size === "Letter") {
        return {
            width: 150,
            height: 194
        };
    }

    // All means original PDF page ratio
    return {
        width: 150,
        height: 212
    };

}


// ======================================
// 6. CHANGE PAPER SIZE
// ======================================

paperSize.addEventListener("change", function () {

    document.getElementById("summaryPaper").innerText =
        "Paper Size: " + paperSize.value;

    if (pdfDocument) {
        createPDFPreview();
    }

    updateSummary();

});


// ======================================
// 7. CUSTOM PAGE INPUT USING DOM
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
            "Use commas to separate pages and hyphens for page ranges.";

        box.appendChild(label);
        box.appendChild(input);
        box.appendChild(help);

        customPageContainer.appendChild(box);

        input.addEventListener("input", updateSummary);

    }

    updateSummary();

});


// ======================================
// 8. UPDATE ORDER SUMMARY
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

    const customInput = document.getElementById("customPages");

    if (customInput && customInput.value.trim() !== "") {
        return customInput.value;
    }

    return "Custom Pages (Not Entered)";

}


// ======================================
// 9. OTHER SETTINGS EVENTS
// ======================================

printColor.addEventListener("change", updateSummary);

printSide.addEventListener("change", updateSummary);


// ======================================
// 10. CONTINUE BUTTON
// ======================================

document.getElementById("submitButton").addEventListener("click", function () {

    if (!selectedFile) {

        alert("Please upload a document first!");

        return;

    }

    if (pageSelection.value === "Custom") {

        const customInput = document.getElementById("customPages");

        if (!customInput || customInput.value.trim() === "") {

            alert("Please enter your custom page numbers!");

            return;

        }

    }

    alert("Document selected! Next step: Print order processing.");

});


// Initial summary
updateSummary();

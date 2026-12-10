
require("dotenv").config();

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { PDFDocument } = require("pdf-lib");
const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

const uploadDirectory = path.join(__dirname, "temp_uploads");

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const storage = multer.diskStorage({
    destination: function (req, file, callback) {
        callback(null, uploadDirectory);
    },

    filename: function (req, file, callback) {
        callback(null, crypto.randomUUID() + ".pdf");
    }
});

const upload = multer({
    storage: storage,

    limits: {
        fileSize: 20 * 1024 * 1024
    },

    fileFilter: function (req, file, callback) {
        if (file.mimetype !== "application/pdf") {
            return callback(new Error("Only PDF files are supported."));
        }

        callback(null, true);
    }
});


// ======================================
// 1. PDF UPLOAD
// ======================================

app.post("/api/upload", upload.single("document"), async function (req, res) {

    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF file."
            });
        }

        const fileBuffer = fs.readFileSync(req.file.path);

        const pdf = await PDFDocument.load(fileBuffer);

        const totalPages = pdf.getPageCount();

        if (totalPages <= 0) {
            throw new Error("PDF has no pages.");
        }

        res.json({
            success: true,
            message: "PDF uploaded successfully.",

            file: {
                name: req.file.originalname,
                size: req.file.size,
                totalPages: totalPages,
                storageKey: req.file.filename
            }
        });

    } catch (error) {

        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        console.log("PDF Upload Error:", error.message);

        res.status(400).json({
            success: false,
            message: "Invalid or corrupted PDF file."
        });

    }

});


// ======================================
// 2. SAVE CUSTOMER ORDER
// ======================================

app.post("/api/orders", async function (req, res) {

    try {

        const {
            documentName,
            fileSize,
            totalPages,
            selectedPages,
            paperSize,
            printColor,
            printSide,
            storageKey
        } = req.body;

        if (
            !documentName ||
            !Number.isInteger(fileSize) ||
            !Number.isInteger(totalPages) ||
            !Array.isArray(selectedPages) ||
            !paperSize ||
            !printColor ||
            !printSide ||
            !storageKey
        ) {

            return res.status(400).json({
                success: false,
                message: "Missing or invalid order information."
            });

        }

        if (!/^[0-9a-f-]{36}\.pdf$/i.test(storageKey)) {

            return res.status(400).json({
                success: false,
                message: "Invalid PDF storage reference."
            });

        }

        const filePath = path.join(uploadDirectory, storageKey);

        if (!fs.existsSync(filePath)) {

            return res.status(400).json({
                success: false,
                message: "Uploaded PDF is no longer available. Please upload again."
            });

        }

        if (
            !documentName.toLowerCase().endsWith(".pdf") ||
            fileSize <= 0 ||
            fileSize > 20 * 1024 * 1024 ||
            totalPages <= 0 ||
            selectedPages.length === 0
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid document or page information."
            });

        }

        const validPaperSizes = [
            "All",
            "A4",
            "A3",
            "Letter"
        ];

        if (!validPaperSizes.includes(paperSize)) {

            return res.status(400).json({
                success: false,
                message: "Invalid paper size."
            });

        }

        if (!["BW", "Color"].includes(printColor)) {

            return res.status(400).json({
                success: false,
                message: "Invalid print color."
            });

        }

        if (!["Single", "Double"].includes(printSide)) {

            return res.status(400).json({
                success: false,
                message: "Invalid print side."
            });

        }

        const uniquePages = [...new Set(selectedPages)];

        const validPages = uniquePages.every(function (page) {

            return (
                Number.isInteger(page) &&
                page >= 1 &&
                page <= totalPages
            );

        });

        if (
            !validPages ||
            uniquePages.length !== selectedPages.length
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid selected pages."
            });

        }

        const pricePerPage = printColor === "Color" ? 10 : 5;

        const estimatedPrice = uniquePages.length * pricePerPage;

        const expiresAt = new Date(
            Date.now() + 24 * 60 * 60 * 1000
        );

        const query = `
            INSERT INTO orders (
                document_name,
                file_size,
                total_pages,
                selected_pages,
                paper_size,
                print_color,
                print_side,
                estimated_price,
                status,
                file_storage_key,
                expires_at
            )
            VALUES (
                $1, $2, $3, $4::jsonb, $5,
                $6, $7, $8, 'pending', $9, $10
            )
            RETURNING
                order_id,
                status,
                estimated_price,
                created_at,
                expires_at
        `;

        const values = [
            documentName,
            fileSize,
            totalPages,
            JSON.stringify(uniquePages),
            paperSize,
            printColor,
            printSide,
            estimatedPrice,
            storageKey,
            expiresAt
        ];

        const result = await pool.query(query, values);

        res.status(201).json({
            success: true,
            message: "Order saved successfully!",
            order: result.rows[0]
        });

    } catch (error) {

        console.log("Order Save Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to save order. Please try again."
        });

    }

});


// ======================================
// 3. ADMIN - GET ALL ORDERS
// ======================================

app.get("/api/orders", async function (req, res) {

    try {

        const result = await pool.query(`
            SELECT
                order_id,
                document_name,
                file_size,
                total_pages,
                selected_pages,
                paper_size,
                print_color,
                print_side,
                estimated_price,
                status,
                created_at,
                expires_at,
                file_storage_key
            FROM orders
            ORDER BY created_at DESC
        `);

        res.json({
            success: true,
            orders: result.rows
        });

    } catch (error) {

        console.log("Fetch Orders Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch orders."
        });

    }

});


// ======================================
// 4. ADMIN - VIEW SELECTED PDF PAGES
// ======================================

app.get("/api/orders/:orderId/pdf", async function (req, res) {

    try {

        const result = await pool.query(
            `SELECT
                document_name,
                file_storage_key,
                expires_at,
                total_pages,
                selected_pages
             FROM orders
             WHERE order_id = $1`,
            [req.params.orderId]
        );

        if (result.rows.length === 0) {

            return res.status(404).send("Order not found.");

        }

        const order = result.rows[0];

        if (!order.file_storage_key) {

            return res.status(404).send("PDF is no longer available.");

        }

        if (
            order.expires_at &&
            new Date(order.expires_at) <= new Date()
        ) {

            return res.status(404).send("PDF has expired.");

        }

        if (!/^[0-9a-f-]{36}\.pdf$/i.test(order.file_storage_key)) {

            return res.status(400).send("Invalid PDF reference.");

        }

        const filePath = path.join(
            uploadDirectory,
            order.file_storage_key
        );

        if (!fs.existsSync(filePath)) {

            return res.status(404).send("PDF file not found.");

        }

        const selectedPages = order.selected_pages;

        if (
            !Array.isArray(selectedPages) ||
            selectedPages.length === 0
        ) {

            return res.status(400).send("No selected pages found.");

        }

        const originalPDF = await PDFDocument.load(
            fs.readFileSync(filePath)
        );

        const actualTotalPages = originalPDF.getPageCount();

        if (actualTotalPages !== order.total_pages) {

            return res.status(400).send("PDF page information does not match.");

        }

        const validPages = selectedPages.every(function (page) {

            return (
                Number.isInteger(page) &&
                page >= 1 &&
                page <= actualTotalPages
            );

        });

        if (!validPages) {

            return res.status(400).send("Invalid selected page numbers.");

        }

        const printPDF = await PDFDocument.create();

        const sortedPages = [...new Set(selectedPages)].sort(
            function (a, b) {
                return a - b;
            }
        );

        const pageIndexes = sortedPages.map(function (page) {
            return page - 1;
        });

        const copiedPages = await printPDF.copyPages(
            originalPDF,
            pageIndexes
        );

        for (let i = 0; i < copiedPages.length; i++) {

            printPDF.addPage(copiedPages[i]);

        }

        const pdfBytes = await printPDF.save();

        const pdfBuffer = Buffer.from(pdfBytes);

        res.setHeader("Content-Type", "application/pdf");

        res.setHeader(
            "Content-Disposition",
            'inline; filename="print-document.pdf"'
        );

        res.setHeader("Content-Length", pdfBuffer.length);

        res.setHeader("Cache-Control", "no-store");

        res.send(pdfBuffer);

    } catch (error) {

        console.log("PDF View Error:", error.message);

        res.status(500).send("Unable to create selected-pages PDF.");

    }

});


// ======================================
// 5. ADMIN - UPDATE ORDER STATUS
// ======================================

app.patch("/api/orders/:orderId/status", async function (req, res) {

    try {

        const newStatus = req.body.status;

        const allowedStatuses = [
            "pending",
            "processing",
            "completed",
            "cancelled"
        ];

        if (!allowedStatuses.includes(newStatus)) {

            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });

        }

        const result = await pool.query(
            `UPDATE orders
             SET status = $1
             WHERE order_id = $2
             RETURNING order_id, status`,
            [newStatus, req.params.orderId]
        );

        if (result.rows.length === 0) {

            return res.status(404).json({
                success: false,
                message: "Order not found."
            });

        }

        res.json({
            success: true,
            message: "Order status updated successfully.",
            order: result.rows[0]
        });

    } catch (error) {

        console.log("Update Status Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update order status."
        });

    }

});


// ======================================
// 6. CLEAN EXPIRED PDF FILES
// ======================================

async function cleanExpiredPDFs() {

    try {

        const result = await pool.query(`
            UPDATE orders
            SET file_storage_key = NULL
            WHERE expires_at <= NOW()
              AND file_storage_key IS NOT NULL
            RETURNING file_storage_key
        `);

        for (let i = 0; i < result.rows.length; i++) {

            const filePath = path.join(
                uploadDirectory,
                result.rows[i].file_storage_key
            );

            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

        }

        if (result.rows.length > 0) {

            console.log(
                result.rows.length + " expired PDF file(s) deleted."
            );

        }

    } catch (error) {

        console.log("PDF Cleanup Error:", error.message);

    }

}


// ======================================
// 7. DATABASE TEST
// ======================================

app.get("/api/db-test", async function (req, res) {

    try {

        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "PostgreSQL Connected Successfully!",
            databaseTime: result.rows[0].now
        });

    } catch (error) {

        console.log("Database Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Database connection failed."
        });

    }

});


// ======================================
// 8. ERROR HANDLER
// ======================================

app.use(function (error, req, res, next) {

    console.log("Server Error:", error.message);

    res.status(400).json({
        success: false,
        message: error.message || "File upload failed."
    });

});


// ======================================
// 9. START SERVER
// ======================================

app.listen(PORT, async function () {

    console.log(
        `Server is running on http://localhost:${PORT}`
    );

    try {

        const result = await pool.query("SELECT NOW()");

        console.log("PostgreSQL Connected Successfully!");

        console.log("Database Time:", result.rows[0].now);

        await cleanExpiredPDFs();

    } catch (error) {

        console.log(
            "Database Connection Failed:",
            error.message
        );

    }

    setInterval(cleanExpiredPDFs, 60 * 60 * 1000);

});

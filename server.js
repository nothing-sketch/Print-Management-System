
require("dotenv").config();

const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");
const bcrypt = require("bcryptjs");
const { PDFDocument } = require("pdf-lib");
const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

const uploadDirectory = path.join(__dirname, "temp_uploads");
const publicDirectory = path.join(__dirname, "public");

if (!process.env.SESSION_SECRET) {
    console.error("SESSION_SECRET is missing in .env");
    process.exit(1);
}

if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, { recursive: true });
}

if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

app.use(express.json());


// ======================================
// 1. SESSION CONFIGURATION
// ======================================

const PgSession = connectPgSimple(session);

const sessionStore = new PgSession({
    pool: pool,
    tableName: "user_sessions",
    createTableIfMissing: true
});

app.use(session({
    store: sessionStore,
    name: "printora.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));


// ======================================
// 2. OWNER AUTHENTICATION MIDDLEWARE
// ======================================

function requireOwner(req, res, next) {

    if (!req.session || !req.session.ownerId) {
        return res.status(401).json({
            success: false,
            message: "Please login as Owner."
        });
    }

    next();
}

async function createOrderPrintPDF(order) {

    if (!order.file_storage_key) {
        throw new Error("PDF is no longer available.");
    }

    if (
        order.expires_at &&
        new Date(order.expires_at) <= new Date()
    ) {
        throw new Error("PDF has expired.");
    }

    if (!/^[0-9a-f-]{36}\.pdf$/i.test(order.file_storage_key)) {
        throw new Error("Invalid PDF reference.");
    }

    const filePath = path.join(
        uploadDirectory,
        order.file_storage_key
    );

    if (!fs.existsSync(filePath)) {
        throw new Error("PDF file not found.");
    }

    const originalPDF = await PDFDocument.load(
        fs.readFileSync(filePath)
    );

    const actualTotalPages = originalPDF.getPageCount();

    if (actualTotalPages !== order.total_pages) {
        throw new Error("PDF page information does not match.");
    }

    const selectedPages = order.selected_pages;

    if (
        !Array.isArray(selectedPages) ||
        selectedPages.length === 0
    ) {
        throw new Error("No selected pages found.");
    }

    const validPages = selectedPages.every(function (page) {
        return (
            Number.isInteger(page) &&
            page >= 1 &&
            page <= actualTotalPages
        );
    });

    if (!validPages) {
        throw new Error("Invalid selected page numbers.");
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

    return Buffer.from(pdfBytes);
}

// ======================================
// LOCAL PRINTER DETECTION
// ======================================
console.log("LOCAL PRINTER ROUTE LOADED");
app.get("/api/local-printers", requireOwner, async function (req, res) {

    try {

        const serviceURL =
            process.env.LOCAL_PRINT_SERVICE_URL ||
            "http://127.0.0.1:4000";

        const token = process.env.LOCAL_PRINT_TOKEN;

        if (!token) {

            return res.status(500).json({
                success: false,
                message: "Local Print Service token is missing."
            });

        }

        const response = await fetch(
            serviceURL + "/api/printers",
            {
                method: "GET",

                headers: {
                    "x-local-print-token": token
                },

                signal: AbortSignal.timeout(5000)
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {

            return res.status(502).json({
                success: false,
                message: result.message ||
                    "Unable to detect printers."
            });

        }

        res.json({
            success: true,
            printers: result.printers
        });

    } catch (error) {

        console.log("Printer Detection Error:", error.message);

        res.status(503).json({
            success: false,
            message: "Local Print Service is unavailable. Please start the service."
        });

    }

});


// ======================================
// OWNER - SEND ORDER TO PRINTER
// ======================================

app.post(
    "/api/orders/:orderId/print",
    requireOwner,
    async function (req, res) {

        let orderId = req.params.orderId;
        let printStarted = false;

        try {

            const printerName = req.body.printerName;

            if (
                typeof printerName !== "string" ||
                !printerName.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a printer."
                });
            }

            const result = await pool.query(
                `SELECT
                    order_id,
                    document_name,
                    file_storage_key,
                    expires_at,
                    total_pages,
                    selected_pages,
                    paper_size,
                    print_color,
                    print_side,
                    status
                 FROM orders
                 WHERE order_id = $1`,
                [orderId]
            );

            if (result.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Order not found."
                });
            }

            const order = result.rows[0];

            if (order.status !== "pending") {
                return res.status(409).json({
                    success: false,
                    message: "Only pending orders can be printed.",
                    currentStatus: order.status
                });
            }

            const pdfBuffer = await createOrderPrintPDF(order);

            // Claim the order to prevent duplicate print requests.

            const claimResult = await pool.query(
                `UPDATE orders
                 SET status = 'processing'
                 WHERE order_id = $1
                   AND status = 'pending'
                 RETURNING order_id`,
                [orderId]
            );

            if (claimResult.rows.length === 0) {
                return res.status(409).json({
                    success: false,
                    message: "This order is already being processed."
                });
            }

            printStarted = true;

            const serviceURL =
                process.env.LOCAL_PRINT_SERVICE_URL ||
                "http://127.0.0.1:4000";

            const token = process.env.LOCAL_PRINT_TOKEN;

            if (!token) {
                throw new Error("Local Print Service token is missing.");
            }

            const response = await fetch(
                serviceURL + "/api/print",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/pdf",
                        "x-local-print-token": token,
                        "x-printer-name": printerName.trim()
                    },

                    body: pdfBuffer,

                    signal: AbortSignal.timeout(60000)
                }
            );

            const responseText = await response.text();

            let serviceResult;

            try {
                serviceResult = JSON.parse(responseText);
            } catch (error) {
                serviceResult = {
                    success: false,
                    message: "Invalid response from Local Print Service."
                };
            }

            if (!response.ok || !serviceResult.success) {
                throw new Error(
                    serviceResult.message ||
                    "Unable to submit print job."
                );
            }

            res.json({
                success: true,
                message: "Print job submitted successfully.",
                printer: printerName,
                order: {
                    orderId: orderId,
                    status: "processing"
                }
            });

        } catch (error) {

            console.log("Print Order Error:", error.message);

            // Restore pending status if the print request failed.

            if (printStarted) {

                try {

                    await pool.query(
                        `UPDATE orders
                         SET status = 'pending'
                         WHERE order_id = $1
                           AND status = 'processing'`,
                        [orderId]
                    );

                } catch (statusError) {

                    console.log(
                        "Print Status Recovery Error:",
                        statusError.message
                    );

                }

            }

            res.status(502).json({
                success: false,
                message: error.message ||
                    "Unable to send order to printer."
            });

        }

    }
);

// ======================================
// 3. OWNER LOGIN
// ======================================

app.post("/api/auth/login", async function (req, res) {

    try {

        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        const password = req.body.password;

        if (
            !email ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const result = await pool.query(
            `SELECT owner_id, email, password_hash
             FROM owners
             WHERE email = $1`,
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const owner = result.rows[0];

        const passwordMatch = await bcrypt.compare(
            password,
            owner.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        req.session.regenerate(function (error) {

            if (error) {
                console.log("Session Error:", error.message);

                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }

            req.session.ownerId = owner.owner_id;
            req.session.ownerEmail = owner.email;

            req.session.save(function (saveError) {

                if (saveError) {
                    console.log("Session Save Error:", saveError.message);

                    return res.status(500).json({
                        success: false,
                        message: "Unable to save login session."
                    });
                }

                res.json({
                    success: true,
                    message: "Owner login successful.",
                    owner: {
                        email: owner.email
                    }
                });

            });

        });

    } catch (error) {

        console.log("Owner Login Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Login failed. Please try again."
        });

    }

});


// ======================================
// 4. CHECK LOGIN SESSION
// ======================================

app.get("/api/auth/me", requireOwner, function (req, res) {

    res.json({
        success: true,
        owner: {
            email: req.session.ownerEmail
        }
    });

});


// ======================================
// 5. OWNER LOGOUT
// ======================================

app.post("/api/auth/logout", requireOwner, function (req, res) {

    req.session.destroy(function (error) {

        if (error) {
            return res.status(500).json({
                success: false,
                message: "Unable to logout."
            });
        }

        res.clearCookie("printora.sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production"
        });

        res.json({
            success: true,
            message: "Logged out successfully."
        });

    });

});


// ======================================
// 6. PROTECT ADMIN HTML PAGE
// ======================================

app.get("/admin.html", function (req, res) {

    res.sendFile(
        path.join(publicDirectory, "admin.html")
    );

});


// ======================================
// 7. PDF UPLOAD
// ======================================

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
// 8. SAVE CUSTOMER ORDER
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
// 9. ADMIN - GET ALL ORDERS
// ======================================

app.get("/api/orders", requireOwner, async function (req, res) {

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
// 10. ADMIN - VIEW SELECTED PDF PAGES
// ======================================

app.get("/api/orders/:orderId/pdf", requireOwner, async function (req, res) {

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
// 11. ADMIN - SEND ORDER TO PRINTER
// ======================================

app.post("/api/orders/:orderId/print", requireOwner, async function (req, res) {

    let printJobStarted = false;

    try {

        const printerName = req.body.printerName;

        if (
            typeof printerName !== "string" ||
            !printerName.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please select a printer."
            });
        }

        const orderResult = await pool.query(
            `SELECT
                order_id,
                file_storage_key,
                expires_at,
                total_pages,
                selected_pages,
                paper_size,
                print_color,
                print_side,
                status
             FROM orders
             WHERE order_id = $1`,
            [req.params.orderId]
        );

        if (orderResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        const order = orderResult.rows[0];

        if (order.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "Only pending orders can be printed."
            });
        }

        if (!order.file_storage_key) {
            return res.status(404).json({
                success: false,
                message: "PDF is no longer available."
            });
        }

        if (
            order.expires_at &&
            new Date(order.expires_at) <= new Date()
        ) {
            return res.status(404).json({
                success: false,
                message: "PDF has expired."
            });
        }

        if (!/^[0-9a-f-]{36}\.pdf$/i.test(order.file_storage_key)) {
            return res.status(400).json({
                success: false,
                message: "Invalid PDF reference."
            });
        }

        const filePath = path.join(
            uploadDirectory,
            order.file_storage_key
        );

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "PDF file not found."
            });
        }

        const originalPDF = await PDFDocument.load(
            fs.readFileSync(filePath)
        );

        const actualTotalPages = originalPDF.getPageCount();

        if (actualTotalPages !== order.total_pages) {
            return res.status(400).json({
                success: false,
                message: "PDF page information does not match."
            });
        }

        const selectedPages = order.selected_pages;

        if (
            !Array.isArray(selectedPages) ||
            selectedPages.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "No selected pages found."
            });
        }

        const validPages = selectedPages.every(function (page) {
            return (
                Number.isInteger(page) &&
                page >= 1 &&
                page <= actualTotalPages
            );
        });

        if (!validPages) {
            return res.status(400).json({
                success: false,
                message: "Invalid selected pages."
            });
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

        const serviceURL =
            process.env.LOCAL_PRINT_SERVICE_URL ||
            "http://127.0.0.1:4000";

        const token = process.env.LOCAL_PRINT_TOKEN;

        if (!token) {
            return res.status(500).json({
                success: false,
                message: "Local Print Service token is missing."
            });
        }

        // Reserve the order to prevent duplicate print requests.
        const lockResult = await pool.query(
            `UPDATE orders
             SET status = 'processing'
             WHERE order_id = $1
               AND status = 'pending'
             RETURNING order_id`,
            [order.order_id]
        );

        if (lockResult.rows.length === 0) {
            return res.status(409).json({
                success: false,
                message: "This order is no longer available for printing."
            });
        }

        printJobStarted = true;

        const response = await fetch(
            serviceURL + "/api/print",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/pdf",
                    "x-local-print-token": token,
                    "x-printer-name": printerName.trim(),
                    "x-paper-size": order.paper_size,
                    "x-print-color": order.print_color,
                    "x-print-side": order.print_side
                },

                body: pdfBuffer,

                signal: AbortSignal.timeout(120000)
            }
        );

        let result;

        try {
            result = await response.json();
        } catch (error) {
            throw new Error("Invalid response from Local Print Service.");
        }

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Print job submission failed."
            );
        }

        res.json({
            success: true,
            message: "Print job submitted successfully.",
            printer: printerName,
            order: {
                order_id: order.order_id,
                status: "processing"
            }
        });

    } catch (error) {

        console.log("Print Order Error:", error.message);

        if (printJobStarted) {
            try {
                await pool.query(
                    `UPDATE orders
                     SET status = 'pending'
                     WHERE order_id = $1
                       AND status = 'processing'`,
                    [req.params.orderId]
                );
            } catch (updateError) {
                console.log(
                    "Print Status Recovery Error:",
                    updateError.message
                );
            }
        }

        res.status(502).json({
            success: false,
            message: error.message || "Unable to submit print job."
        });

    }

});


// ======================================
// 11. ADMIN - UPDATE ORDER STATUS
// ======================================

app.patch("/api/orders/:orderId/status", requireOwner, async function (req, res) {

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
// 12. CLEAN EXPIRED PDF FILES
// ======================================

async function cleanExpiredPDFs() {

    try {

        const result = await pool.query(`
            WITH expired_files AS (
                SELECT order_id, file_storage_key
                FROM orders
                WHERE expires_at <= NOW()
                  AND file_storage_key IS NOT NULL
            ),

            updated_orders AS (
                UPDATE orders AS o
                SET file_storage_key = NULL
                FROM expired_files AS e
                WHERE o.order_id = e.order_id
                RETURNING e.file_storage_key
            )

            SELECT file_storage_key
            FROM updated_orders
        `);

        for (let i = 0; i < result.rows.length; i++) {

            const fileName = result.rows[i].file_storage_key;

            if (!fileName || typeof fileName !== "string") {
                continue;
            }

            const filePath = path.join(
                uploadDirectory,
                fileName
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
// 13. DATABASE TEST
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
// 14. STATIC FILES
// ======================================

app.use(express.static(publicDirectory));


// ======================================
// 15. ERROR HANDLER
// ======================================

app.use(function (error, req, res, next) {

    console.log("Server Error:", error.message);

    res.status(400).json({
        success: false,
        message: error.message || "File upload failed."
    });

});


// ======================================
// 16. START SERVER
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


require("dotenv").config();

const express = require("express");
const multer = require("multer");
const path = require("path");
const { PDFDocument } = require("pdf-lib");
const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Store uploaded file in RAM
const storage = multer.memoryStorage();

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

// PDF Upload API
app.post("/api/upload", upload.single("document"), async function (req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF file."
            });
        }

        const pdf = await PDFDocument.load(req.file.buffer);
        const totalPages = pdf.getPageCount();

        res.json({
            success: true,
            message: "PDF uploaded successfully.",
            file: {
                name: req.file.originalname,
                size: req.file.size,
                totalPages: totalPages
            }
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Invalid or corrupted PDF file."
        });
    }
});

// Save Customer Order API
app.post("/api/orders", async function (req, res) {
    try {
        const {
            documentName,
            fileSize,
            totalPages,
            selectedPages,
            paperSize,
            printColor,
            printSide
        } = req.body;

        // Check required information
        if (
            !documentName ||
            !Number.isInteger(fileSize) ||
            !Number.isInteger(totalPages) ||
            !Array.isArray(selectedPages) ||
            !paperSize ||
            !printColor ||
            !printSide
        ) {
            return res.status(400).json({
                success: false,
                message: "Missing or invalid order information."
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

        const validPaperSizes = ["All", "A4", "A3", "Letter"];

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

        // Validate selected pages
        const uniquePages = [...new Set(selectedPages)];

        const validPages = uniquePages.every(function (page) {
            return (
                Number.isInteger(page) &&
                page >= 1 &&
                page <= totalPages
            );
        });

        if (!validPages || uniquePages.length !== selectedPages.length) {
            return res.status(400).json({
                success: false,
                message: "Invalid selected pages."
            });
        }

        // Calculate price on the server
        const pricePerPage = printColor === "Color" ? 10 : 5;
        const estimatedPrice = uniquePages.length * pricePerPage;

        // Save order in PostgreSQL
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
                status
            )
            VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, 'pending')
            RETURNING order_id, status, estimated_price, created_at
        `;

        const values = [
            documentName,
            fileSize,
            totalPages,
            JSON.stringify(uniquePages),
            paperSize,
            printColor,
            printSide,
            estimatedPrice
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
 // ADMIN - GET ALL ORDERS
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
                created_at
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
// ADMIN - UPDATE ORDER STATUS
// ======================================

app.patch("/api/orders/:orderId/status", async function (req, res) {
    try {
        const orderId = req.params.orderId;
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
            [newStatus, orderId]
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

// PostgreSQL Connection Test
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

// Error handler
app.use(function (error, req, res, next) {
    res.status(400).json({
        success: false,
        message: error.message || "File upload failed."
    });
});

// Start server
app.listen(PORT, async function () {
    console.log(`Server is running on http://localhost:${PORT}`);

    try {
        const result = await pool.query("SELECT NOW()");

        console.log("PostgreSQL Connected Successfully!");
        console.log("Database Time:", result.rows[0].now);

    } catch (error) {
        console.log("Database Connection Failed:", error.message);
    }
});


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
            return callback(
                new Error("Only PDF files are supported.")
            );
        }

        callback(null, true);
    }
});

// PDF Upload API
app.post(
    "/api/upload",
    upload.single("document"),
    async function (req, res) {

        try {

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please upload a PDF file."
                });
            }

            // Validate PDF
            const pdf = await PDFDocument.load(
                req.file.buffer
            );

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

    }
);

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

    console.log(
        `Server is running on http://localhost:${PORT}`
    );

    try {

        const result = await pool.query("SELECT NOW()");

        console.log("PostgreSQL Connected Successfully!");
        console.log("Database Time:", result.rows[0].now);

    } catch (error) {

        console.log("Database Connection Failed:", error.message);

    }

});


require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { execFile } = require("child_process");
const { print } = require("pdf-to-printer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();

const PORT = process.env.LOCAL_PRINT_PORT || 4000;

const LOCAL_PRINT_TOKEN = process.env.LOCAL_PRINT_TOKEN;

const OWNER_DASHBOARD_ORIGIN =
    process.env.OWNER_DASHBOARD_ORIGIN || "http://localhost:3000";

const printDirectory = path.join(__dirname, "print_jobs");

if (!LOCAL_PRINT_TOKEN) {
    console.error("LOCAL_PRINT_TOKEN is missing in .env file.");
    process.exit(1);
}

if (!fs.existsSync(printDirectory)) {
    fs.mkdirSync(printDirectory, { recursive: true });
}

app.use(cors({
    origin: OWNER_DASHBOARD_ORIGIN
}));

app.use(express.json());

function verifyToken(req, res, next) {
    const token = req.headers["x-local-print-token"];

    if (token !== LOCAL_PRINT_TOKEN) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized request."
        });
    }

    next();
}

function getInstalledPrinters(callback) {
    const command = `
    Get-CimInstance Win32_Printer |
    Select-Object Name, Default, PrinterStatus, WorkOffline |
    ConvertTo-Json -Compress
    `;

    execFile(
        "powershell.exe",
        ["-NoProfile", "-Command", command],
        function (error, stdout, stderr) {
            if (error) {
                return callback(
                    new Error(stderr || error.message)
                );
            }

            if (!stdout.trim()) {
                return callback(null, []);
            }

            try {
                let printers = JSON.parse(stdout);

                if (!Array.isArray(printers)) {
                    printers = [printers];
                }

                callback(null, printers);
            } catch (error) {
                callback(
                    new Error("Could not read printer information.")
                );
            }
        }
    );
}

app.get("/", function (req, res) {
    res.json({
        success: true,
        message: "Printora Local Print Service is running"
    });
});

app.get("/api/printers", verifyToken, function (req, res) {
    getInstalledPrinters(function (error, printers) {
        if (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }

        res.json({
            success: true,
            printers: printers.map(function (printer) {
                return {
                    name: printer.Name,
                    isDefault: printer.Default,
                    status: printer.PrinterStatus,
                    offline: printer.WorkOffline
                };
            })
        });
    });
});

app.post(
    "/api/print",
    verifyToken,
    express.raw({
        type: "application/pdf",
        limit: "20mb"
    }),
    async function (req, res) {
        const printerName = req.headers["x-printer-name"];

        if (!printerName || typeof printerName !== "string") {
            return res.status(400).json({
                success: false,
                message: "Printer name is required."
            });
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
            return res.status(400).json({
                success: false,
                message: "PDF file is required."
            });
        }

        if (req.body.subarray(0, 5).toString() !== "%PDF-") {
            return res.status(400).json({
                success: false,
                message: "Invalid PDF file."
            });
        }

        getInstalledPrinters(async function (error, printers) {
            if (error) {
                return res.status(500).json({
                    success: false,
                    message: "Could not detect installed printers."
                });
            }

            const selectedPrinter = printers.find(function (printer) {
                return printer.Name === printerName;
            });

            if (!selectedPrinter) {
                return res.status(404).json({
                    success: false,
                    message: "Selected printer was not found."
                });
            }

            if (selectedPrinter.WorkOffline === true) {
                return res.status(400).json({
                    success: false,
                    message: "Selected printer is offline."
                });
            }

            const fileName = crypto.randomUUID() + ".pdf";
            const filePath = path.join(printDirectory, fileName);

            try {
                fs.writeFileSync(filePath, req.body);

                await print(filePath, {
                    printer: printerName
                });

                return res.json({
                    success: true,
                    message: "Print job submitted successfully.",
                    printer: printerName
                });

            } catch (printError) {
                return res.status(500).json({
                    success: false,
                    message: "Could not submit print job.",
                    error: printError.message
                });

            } finally {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            }
        });
    }
);

app.listen(PORT, "127.0.0.1", function () {
    console.log("Printora Local Print Service running");
    console.log("Address: http://127.0.0.1:" + PORT);
});

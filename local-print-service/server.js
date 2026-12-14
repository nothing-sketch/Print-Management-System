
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

function getInstalledPrinters() {
    return new Promise(function (resolve, reject) {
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
                    return reject(
                        new Error(stderr || error.message)
                    );
                }

                if (!stdout.trim()) {
                    return resolve([]);
                }

                try {
                    let printers = JSON.parse(stdout);

                    if (!Array.isArray(printers)) {
                        printers = [printers];
                    }

                    resolve(printers);
                } catch (parseError) {
                    reject(
                        new Error("Could not read printer information.")
                    );
                }
            }
        );
    });
}

function getHeader(req, names, defaultValue) {
    for (let i = 0; i < names.length; i++) {
        const value = req.headers[names[i]];

        if (value !== undefined && value !== null) {
            return String(value).trim();
        }
    }

    return defaultValue;
}

function getPrintSettings(req) {
    const paperValue = getHeader(
        req,
        ["x-paper-size", "x-print-paper-size"],
        "Original Size"
    ).toLowerCase();

    const colorValue = getHeader(
        req,
        ["x-print-color", "x-color-mode"],
        "Color"
    ).toLowerCase();

    const sideValue = getHeader(
        req,
        ["x-print-side", "x-side-mode"],
        "Single"
    ).toLowerCase();

    const options = {};

    if (
        paperValue === "a4" ||
        paperValue === "a3" ||
        paperValue === "letter"
    ) {
        options.paperSize =
            paperValue === "letter" ? "letter" : paperValue.toUpperCase();
    } else if (
        paperValue !== "" &&
        paperValue !== "original" &&
        paperValue !== "original size" &&
        paperValue !== "all"
    ) {
        throw new Error("Unsupported paper size: " + paperValue);
    }

    if (
        colorValue === "bw" ||
        colorValue === "b&w" ||
        colorValue === "black & white" ||
        colorValue === "black and white" ||
        colorValue === "black"
    ) {
        options.monochrome = true;
    } else if (
        colorValue === "color" ||
        colorValue === "colour"
    ) {
        options.monochrome = false;
    } else {
        throw new Error("Unsupported print color: " + colorValue);
    }

    if (
        sideValue === "single" ||
        sideValue === "single-sided" ||
        sideValue === "simplex"
    ) {
        options.side = "simplex";
    } else if (
        sideValue === "double" ||
        sideValue === "double-sided" ||
        sideValue === "duplex"
    ) {
        options.side = "duplex";
    } else {
        throw new Error("Unsupported print side: " + sideValue);
    }

    return options;
}

app.get("/", function (req, res) {
    res.json({
        success: true,
        message: "Printora Local Print Service is running"
    });
});

app.get("/api/printers", verifyToken, async function (req, res) {
    try {
        const printers = await getInstalledPrinters();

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

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Could not detect installed printers.",
            error: error.message
        });
    }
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

        let printOptions;

        try {
            printOptions = getPrintSettings(req);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        let printers;

        try {
            printers = await getInstalledPrinters();
        } catch (error) {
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

        const isOffline =
            selectedPrinter.WorkOffline === true ||
            String(selectedPrinter.WorkOffline).toLowerCase() === "true";

        if (isOffline) {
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
                printer: printerName,
                ...printOptions
            });

            return res.json({
                success: true,
                message: "Print job submitted successfully.",
                printer: printerName,
                settings: printOptions
            });

        } catch (printError) {
            return res.status(500).json({
                success: false,
                message: "Could not submit print job.",
                error: printError.message
            });

        } finally {
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (fileError) {
                console.error(
                    "Could not delete temporary PDF:",
                    fileError.message
                );
            }
        }
    }
);

app.listen(PORT, "127.0.0.1", function () {
    console.log("Printora Local Print Service running");
    console.log("Address: http://127.0.0.1:" + PORT);
});

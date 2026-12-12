
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { execFile } = require("child_process");

const app = express();

const PORT = process.env.LOCAL_PRINT_PORT || 4000;
const LOCAL_PRINT_TOKEN = process.env.LOCAL_PRINT_TOKEN;
const OWNER_DASHBOARD_ORIGIN =
    process.env.OWNER_DASHBOARD_ORIGIN || "http://localhost:3000";

if (!LOCAL_PRINT_TOKEN) {
    console.error("LOCAL_PRINT_TOKEN is missing in .env file.");
    process.exit(1);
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

app.get("/", function (req, res) {
    res.json({
        message: "Printora Local Print Service is running"
    });
});

app.get("/api/printers", verifyToken, function (req, res) {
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
                return res.status(500).json({
                    success: false,
                    message: stderr || error.message
                });
            }

            if (!stdout.trim()) {
                return res.json({
                    success: true,
                    printers: []
                });
            }

            try {
                let printers = JSON.parse(stdout);

                if (!Array.isArray(printers)) {
                    printers = [printers];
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
            } catch (parseError) {
                res.status(500).json({
                    success: false,
                    message: "Could not read printer information."
                });
            }
        }
    );
});

app.listen(PORT, "127.0.0.1", function () {
    console.log("Printora Local Print Service running");
    console.log("Address: http://127.0.0.1:" + PORT);
});

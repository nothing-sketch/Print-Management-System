
const { execFile } = require("child_process");

console.log("\nSearching installed printers...\n");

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
            console.log("Printer detection failed.");
            console.log(stderr || error.message);
            return;
        }

        if (!stdout.trim()) {
            console.log("No printers found.");
            return;
        }

        try {
            let printers = JSON.parse(stdout);

            if (!Array.isArray(printers)) {
                printers = [printers];
            }

            console.log("Installed Printers:\n");

            for (let i = 0; i < printers.length; i++) {
                console.log("Printer:", printers[i].Name);
                console.log("Default:", printers[i].Default);
                console.log("Status:", printers[i].PrinterStatus);
                console.log("Offline:", printers[i].WorkOffline);
                console.log("-----------------------------");
            }

        } catch (parseError) {
            console.log("Could not read printer information.");
            console.log(parseError.message);
            console.log(stdout);
        }
    }
);

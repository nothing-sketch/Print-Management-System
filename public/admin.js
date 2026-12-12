
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");

const logoutButton = document.getElementById("logoutButton");

const ordersTableBody = document.getElementById("ordersTableBody");
const message = document.getElementById("message");
const searchInput = document.getElementById("searchInput");
const refreshButton = document.getElementById("refreshButton");

const detectPrintersButton = document.getElementById("detectPrintersButton");
const printerMessage = document.getElementById("printerMessage");
const printerList = document.getElementById("printerList");
const selectedPrinter = document.getElementById("selectedPrinter");
const selectedPrinterMessage = document.getElementById("selectedPrinterMessage");

let allOrders = [];
let allPrinters = [];

const PRINTER_STORAGE_KEY = "printora_selected_printer";


// ======================================
// 1. SHOW LOGIN
// ======================================

function showLogin() {

    loginSection.hidden = false;
    dashboardSection.hidden = true;
    logoutButton.hidden = true;

}


// ======================================
// 2. SHOW DASHBOARD
// ======================================

function showDashboard() {

    loginSection.hidden = true;
    dashboardSection.hidden = false;
    logoutButton.hidden = false;

}


// ======================================
// 3. CHECK OWNER SESSION
// ======================================

async function checkSession() {

    try {

        const response = await fetch("/api/auth/me", {
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            showLogin();
            return;
        }

        showDashboard();

        loadOrders();
        loadPrinters();

    } catch (error) {

        showLogin();

        loginMessage.innerText =
            "Unable to connect to the server.";

        console.error(error);

    }

}


// ======================================
// 4. OWNER LOGIN
// ======================================

loginForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    loginButton.disabled = true;
    loginButton.innerText = "Logging in...";

    loginMessage.innerText = "";

    try {

        const response = await fetch("/api/auth/login", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            credentials: "same-origin",

            body: JSON.stringify({

                email: emailInput.value,
                password: passwordInput.value

            })

        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Login failed.");
        }

        passwordInput.value = "";

        showDashboard();

        loadOrders();
        loadPrinters();

    } catch (error) {

        loginMessage.innerText = error.message;

        console.error(error);

    } finally {

        loginButton.disabled = false;
        loginButton.innerText = "Login";

    }

});


// ======================================
// 5. OWNER LOGOUT
// ======================================

logoutButton.addEventListener("click", async function () {

    logoutButton.disabled = true;

    try {

        const response = await fetch("/api/auth/logout", {

            method: "POST",

            credentials: "same-origin"

        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Logout failed.");
        }

        allOrders = [];
        allPrinters = [];

        loginForm.reset();

        showLogin();

        loginMessage.innerText = "You have logged out successfully.";

    } catch (error) {

        alert("Logout failed: " + error.message);

        console.error(error);

    } finally {

        logoutButton.disabled = false;

    }

});


// ======================================
// 6. LOAD ORDERS
// ======================================

async function loadOrders() {

    message.innerText = "Loading orders...";

    try {

        const response = await fetch("/api/orders", {
            credentials: "same-origin"
        });

        const result = await response.json();

        if (response.status === 401) {

            showLogin();

            loginMessage.innerText = "Please login again.";

            return;

        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load orders.");
        }

        allOrders = result.orders;

        updateStatistics();

        displayOrders(allOrders);

        message.innerText =
            allOrders.length + " order(s) found.";

    } catch (error) {

        message.innerText =
            "Unable to load orders: " + error.message;

        console.error(error);

    }

}


// ======================================
// 7. UPDATE STATISTICS
// ======================================

function updateStatistics() {

    document.getElementById("totalOrders").innerText =
        allOrders.length;

    document.getElementById("pendingOrders").innerText =
        allOrders.filter(order => order.status === "pending").length;

    document.getElementById("processingOrders").innerText =
        allOrders.filter(order => order.status === "processing").length;

    document.getElementById("completedOrders").innerText =
        allOrders.filter(order => order.status === "completed").length;

}


// ======================================
// 8. DISPLAY ORDERS
// ======================================

function displayOrders(orders) {

    ordersTableBody.innerHTML = "";

    if (orders.length === 0) {

        ordersTableBody.innerHTML = `
            <tr>
                <td colspan="10">No orders found.</td>
            </tr>
        `;

        return;

    }

    for (let i = 0; i < orders.length; i++) {

        const order = orders[i];

        const row = document.createElement("tr");

        const orderId = document.createElement("td");
        orderId.className = "order-id";
        orderId.innerText = order.order_id;

        const documentName = document.createElement("td");
        documentName.innerText = order.document_name;

        const pages = document.createElement("td");
        pages.innerText = order.selected_pages.length;

        const paper = document.createElement("td");
        paper.innerText =
            order.paper_size === "All"
                ? "Original"
                : order.paper_size;

        const color = document.createElement("td");
        color.innerText = order.print_color;

        const side = document.createElement("td");
        side.innerText = order.print_side;

        const price = document.createElement("td");
        price.innerText = "৳" + order.estimated_price;

        const statusCell = document.createElement("td");
        const statusSelect = document.createElement("select");

        statusSelect.className = "status-select";

        const statuses = [
            "pending",
            "processing",
            "completed",
            "cancelled"
        ];

        for (let j = 0; j < statuses.length; j++) {

            const option = document.createElement("option");

            option.value = statuses[j];

            option.innerText =
                statuses[j].charAt(0).toUpperCase() +
                statuses[j].slice(1);

            statusSelect.appendChild(option);

        }

        statusSelect.value = order.status;

        statusSelect.addEventListener("change", function () {

            updateOrderStatus(
                order.order_id,
                statusSelect.value,
                statusSelect
            );

        });

        statusCell.appendChild(statusSelect);

        const date = document.createElement("td");

        date.innerText = new Date(
            order.created_at
        ).toLocaleString();

        const pdfCell = document.createElement("td");

        if (order.file_storage_key) {

            const viewButton = document.createElement("button");

            viewButton.innerText = "View PDF";
            viewButton.className = "refresh-button";

            viewButton.addEventListener("click", function () {

                const pdfUrl =
                    "/api/orders/" + order.order_id + "/pdf";

                window.open(pdfUrl, "_blank");

            });

            pdfCell.appendChild(viewButton);

            const printButton = document.createElement("button");

            printButton.innerText = "Print";
            printButton.className = "refresh-button";

            printButton.style.marginLeft = "6px";

            printButton.disabled = order.status !== "pending";

            printButton.addEventListener("click", function () {

                printOrder(order.order_id, printButton);

            });

            pdfCell.appendChild(printButton);

        } else {

            pdfCell.innerText = "PDF expired";

        }

        row.appendChild(orderId);
        row.appendChild(documentName);
        row.appendChild(pages);
        row.appendChild(paper);
        row.appendChild(color);
        row.appendChild(side);
        row.appendChild(price);
        row.appendChild(statusCell);
        row.appendChild(date);
        row.appendChild(pdfCell);

        ordersTableBody.appendChild(row);

    }

}


// ======================================
// 9. UPDATE ORDER STATUS
// ======================================

async function updateOrderStatus(orderId, newStatus, selectElement) {

    const currentOrder = allOrders.find(function (order) {

        return order.order_id === orderId;

    });

    if (!currentOrder) return;

    const previousStatus = currentOrder.status;

    selectElement.disabled = true;

    try {

        const response = await fetch(
            "/api/orders/" + orderId + "/status",
            {

                method: "PATCH",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    status: newStatus
                })

            }
        );

        const result = await response.json();

        if (response.status === 401) {

            showLogin();

            loginMessage.innerText = "Please login again.";

            return;

        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Status update failed.");
        }

        currentOrder.status = newStatus;

        updateStatistics();

        displayOrders(
            searchInput.value
                ? allOrders.filter(function (order) {
                    return (
                        order.order_id.toLowerCase().includes(searchInput.value.toLowerCase()) ||
                        order.document_name.toLowerCase().includes(searchInput.value.toLowerCase()) ||
                        order.status.toLowerCase().includes(searchInput.value.toLowerCase())
                    );
                })
                : allOrders
        );

        message.innerText =
            "Order status updated successfully!";

    } catch (error) {

        selectElement.value = previousStatus;

        alert("Status update failed: " + error.message);

        console.error(error);

    } finally {

        selectElement.disabled = false;

    }

}


// ======================================
// 10. SEARCH ORDERS
// ======================================

searchInput.addEventListener("input", function () {

    const searchValue = searchInput.value.toLowerCase();

    const filteredOrders = allOrders.filter(function (order) {

        return (

            order.order_id.toLowerCase().includes(searchValue) ||

            order.document_name.toLowerCase().includes(searchValue) ||

            order.status.toLowerCase().includes(searchValue)

        );

    });

    displayOrders(filteredOrders);

    message.innerText =
        filteredOrders.length + " matching order(s).";

});


// ======================================
// 11. REFRESH BUTTON
// ======================================

refreshButton.addEventListener("click", function () {

    loadOrders();
    loadPrinters();

});


// ======================================
// 12. LOAD PRINTERS
// ======================================

async function loadPrinters() {

    detectPrintersButton.disabled = true;
    detectPrintersButton.innerText = "Detecting...";

    printerMessage.innerText = "Searching for installed printers...";

    printerList.innerHTML = "";

    try {

        const response = await fetch("/api/local-printers", {
            credentials: "same-origin"
        });

        const result = await response.json();

        if (response.status === 401) {

            showLogin();

            loginMessage.innerText = "Please login again.";

            return;

        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to detect printers.");
        }

        allPrinters = result.printers || [];

        displayPrinters();

        if (allPrinters.length === 0) {

            printerMessage.innerText =
                "No installed printers were found.";

        } else {

            printerMessage.innerText =
                allPrinters.length + " printer(s) detected.";

        }

    } catch (error) {

        allPrinters = [];

        printerList.innerHTML = "";

        selectedPrinter.disabled = true;

        printerMessage.innerText =
            "Printer detection failed: " + error.message;

        selectedPrinterMessage.innerText =
            "Unable to load printers.";

        console.error(error);

    } finally {

        detectPrintersButton.disabled = false;
        detectPrintersButton.innerText = "Detect Printers";

    }

}


// ======================================
// 13. DISPLAY PRINTERS
// ======================================

function displayPrinters() {

    printerList.innerHTML = "";
    selectedPrinter.innerHTML = "";

    if (allPrinters.length === 0) {

        const option = document.createElement("option");

        option.value = "";
        option.innerText = "No printer available";

        selectedPrinter.appendChild(option);
        selectedPrinter.disabled = true;

        selectedPrinterMessage.innerText =
            "Please connect or install a printer.";

        return;

    }

    selectedPrinter.disabled = false;

    const savedPrinter = localStorage.getItem(PRINTER_STORAGE_KEY);

    let savedPrinterExists = false;

    const emptyOption = document.createElement("option");

    emptyOption.value = "";
    emptyOption.innerText = "Select a printer";

    selectedPrinter.appendChild(emptyOption);

    for (let i = 0; i < allPrinters.length; i++) {

        const printer = allPrinters[i];

        const printerCard = document.createElement("div");

        printerCard.className = "printer-card";

        const printerInfo = document.createElement("div");
        printerInfo.className = "printer-info";

        const printerName = document.createElement("h3");
        printerName.innerText = printer.name;

        const printerDetails = document.createElement("p");

        printerDetails.innerText =
            printer.isDefault
                ? "Default Printer"
                : "Installed Printer";

        const printerStatus = document.createElement("span");

        if (printer.offline === true) {

            printerStatus.innerText = "Offline";
            printerStatus.className = "printer-status offline";

        } else {

            printerStatus.innerText = "Unknown";
            printerStatus.className = "printer-status unknown";

        }

        printerInfo.appendChild(printerName);
        printerInfo.appendChild(printerDetails);

        const printerRight = document.createElement("div");
        printerRight.className = "printer-right";

        printerRight.appendChild(printerStatus);

        if (printer.isDefault) {

            const defaultBadge = document.createElement("span");

            defaultBadge.innerText = "Default";
            defaultBadge.className = "default-badge";

            printerRight.appendChild(defaultBadge);

        }

        printerCard.appendChild(printerInfo);
        printerCard.appendChild(printerRight);

        printerList.appendChild(printerCard);

        const option = document.createElement("option");

        option.value = printer.name;
        option.innerText = printer.name;

        selectedPrinter.appendChild(option);

        if (savedPrinter === printer.name) {
            savedPrinterExists = true;
        }

    }

    if (savedPrinterExists) {

        selectedPrinter.value = savedPrinter;

        selectedPrinterMessage.innerText =
            "Saved printer: " + savedPrinter;

    } else {

        selectedPrinter.value = "";

        selectedPrinterMessage.innerText =
            "Please select a printer.";

        if (savedPrinter) {
            localStorage.removeItem(PRINTER_STORAGE_KEY);
        }

    }

}


// ======================================
// 14. SAVE SELECTED PRINTER
// ======================================

selectedPrinter.addEventListener("change", function () {

    const printerName = selectedPrinter.value;

    if (printerName === "") {

        localStorage.removeItem(PRINTER_STORAGE_KEY);

        selectedPrinterMessage.innerText =
            "No printer selected.";

        return;

    }

    localStorage.setItem(PRINTER_STORAGE_KEY, printerName);

    selectedPrinterMessage.innerText =
        "Selected printer saved: " + printerName;

});


// ======================================
// 15. DETECT PRINTERS BUTTON
// ======================================

detectPrintersButton.addEventListener("click", function () {

    loadPrinters();

});


// ======================================
// 16. PRINT ORDER
// ======================================

async function printOrder(orderId, printButton) {

    const printerName = localStorage.getItem(PRINTER_STORAGE_KEY);

    if (!printerName) {

        alert("Please select a printer first.");

        return;

    }

    const confirmed = confirm(
        "Print this order using:\n" + printerName + "?"
    );

    if (!confirmed) {
        return;
    }

    printButton.disabled = true;
    printButton.innerText = "Sending...";

    try {

        const response = await fetch(
            "/api/orders/" + orderId + "/print",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",

                body: JSON.stringify({
                    printerName: printerName
                })
            }
        );

        const result = await response.json();

        if (response.status === 401) {

            showLogin();

            loginMessage.innerText = "Please login again.";

            return;

        }

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "Print request failed."
            );

        }

        alert(
            "Print job submitted successfully!\nPrinter: " +
            result.printer +
            "\nOrder status: Processing"
        );

        await loadOrders();

    } catch (error) {

        alert("Printing failed: " + error.message);

        console.error(error);

        await loadOrders();

    } finally {

        printButton.disabled = false;
        printButton.innerText = "Print";

    }

}


// ======================================
// 17. INITIAL CHECK
// ======================================

checkSession();

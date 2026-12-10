
const ordersTableBody = document.getElementById("ordersTableBody");
const message = document.getElementById("message");
const searchInput = document.getElementById("searchInput");
const refreshButton = document.getElementById("refreshButton");

let allOrders = [];


// ======================================
// 1. LOAD ORDERS FROM DATABASE
// ======================================

async function loadOrders() {

    message.innerText = "Loading orders...";

    try {

        const response = await fetch("/api/orders");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message);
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
// 2. UPDATE DASHBOARD STATISTICS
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
// 3. DISPLAY ORDERS
// ======================================

function displayOrders(orders) {

    ordersTableBody.innerHTML = "";

    if (orders.length === 0) {

        ordersTableBody.innerHTML = `
            <tr>
                <td colspan="9">No orders found.</td>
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
        paper.innerText = order.paper_size === "All"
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

        row.appendChild(orderId);
        row.appendChild(documentName);
        row.appendChild(pages);
        row.appendChild(paper);
        row.appendChild(color);
        row.appendChild(side);
        row.appendChild(price);
        row.appendChild(statusCell);
        row.appendChild(date);

        ordersTableBody.appendChild(row);

    }

}


// ======================================
// 4. UPDATE ORDER STATUS
// ======================================

async function updateOrderStatus(orderId, newStatus, selectElement) {

    const previousStatus = allOrders.find(function (order) {
        return order.order_id === orderId;
    }).status;

    selectElement.disabled = true;

    try {

        const response = await fetch(
            "/api/orders/" + orderId + "/status",
            {
                method: "PATCH",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message);
        }

        const order = allOrders.find(function (item) {
            return item.order_id === orderId;
        });

        order.status = newStatus;

        updateStatistics();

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
// 5. SEARCH ORDERS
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
// 6. REFRESH BUTTON
// ======================================

refreshButton.addEventListener("click", function () {
    loadOrders();
});


// ======================================
// 7. INITIAL LOAD
// ======================================

loadOrders();

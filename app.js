const API_URL = "https://script.google.com/macros/s/AKfycbyz56c1Memt_3OfyMJb24gPdKAlssMSYB9FyJm8ZgqTT1YuXS4yTY6tghp752EKpzBd/exec";

let allTickets = [];

const priorityOrder = {
    "Yuqori": 1,
    "O‘rta": 2,
    "O'rta": 2,
    "Past": 3
};

const ticketForm = document.getElementById("ticketForm");
const filterRoom = document.getElementById("filterRoom");
const filterDevice = document.getElementById("filterDevice");
const refreshBtn = document.getElementById("refreshBtn");
const loaderBar = document.getElementById("loaderBar");
const lastSyncLabel = document.getElementById("lastSyncLabel");

function setLoading(isLoading, text = "Google Sheets bilan sinxronlanmoqda...") {
    loaderBar.textContent = text;
    loaderBar.style.display = isLoading ? "block" : "none";
    refreshBtn.disabled = isLoading;
}

// GET: Barcha tiketlar ro'yxatini yuklash
async function fetchTickets() {
    setLoading(true, "Tiketlar Google Sheets dan yuklanmoqda...");
    try {
        const res = await fetch(API_URL);
        const json = await res.json();

        if (json.status === "success") {
            allTickets = Array.isArray(json.data) ? json.data : [];
            renderDashboard();
            lastSyncLabel.textContent = "Yangilandi: " + new Date().toLocaleTimeString("uz-UZ");
        } else {
            lastSyncLabel.textContent = "O‘qishda xatolik";
            alert("Ma'lumotlarni o‘qishda xatolik: " + (json.message || "Noma'lum xato"));
        }
    } catch (err) {
        console.error("GET xatosi:", err);
        lastSyncLabel.textContent = "Ulanishda xatolik!";
        alert("Google Sheets API bilan ulanib bo‘lmadi. Web App ruxsatlari 'Anyone' ekanligini tekshiring.");
    } finally {
        setLoading(false);
    }
}

// POST: Yangi tiket yaratish
ticketForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("submitTicketBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Yuborilmoqda...";

    const payload = {
        action: "CREATE",
        Bino_Xona: document.getElementById("roomInput").value.trim().toUpperCase(),
        Qurilma_turi: document.getElementById("deviceSelect").value,
        Muhimlik: document.getElementById("prioritySelect").value,
        Muallif: document.getElementById("authorInput").value.trim(),
        Tavsif: document.getElementById("descInput").value.trim()
    };

    try {
        const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        });
        const result = await res.json();

        if (result.status === "success") {
            ticketForm.reset();
            await fetchTickets();
        } else {
            alert("Saqlashda xatolik: " + (result.message || "Noma'lum xato"));
        }
    } catch (err) {
        console.error("POST xatosi:", err);
        alert("Tiket yuborishda tarmoq xatosi yuz berdi.");
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Tiket yuborish";
    }
});

// PUT: Tiket holatini o'zgartirish
async function updateTicketStatus(ticketId, newStatus) {
    setLoading(true, `${ticketId} holati "${newStatus}" ga o‘zgartirilmoqda...`);
    try {
        const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                action: "PUT",
                Ticket_ID: ticketId,
                Holat: newStatus
            })
        });
        const result = await res.json();

        if (result.status === "success") {
            await fetchTickets();
        } else {
            alert("Yangilash xatosi: " + (result.message || "Noma'lum xato"));
        }
    } catch (err) {
        console.error("PUT xatosi:", err);
        alert("Holatni yangilashda xatolik yuz berdi!");
    } finally {
        setLoading(false);
    }
}

// DELETE: Tiketni o'chirish
async function deleteTicket(ticketId) {
    if (!confirm(`${ticketId} raqamli tiketni rostdan ham o‘chirmoqchimisiz?`)) return;

    setLoading(true, `${ticketId} o‘chirilmoqda...`);
    try {
        const res = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({
                action: "DELETE",
                Ticket_ID: ticketId
            })
        });
        const result = await res.json();

        if (result.status === "success") {
            await fetchTickets();
        } else {
            alert("O‘chirish xatosi: " + (result.message || "Noma'lum xato"));
        }
    } catch (err) {
        console.error("DELETE xatosi:", err);
        alert("O‘chirishda xatolik yuz berdi!");
    } finally {
        setLoading(false);
    }
}

// KPI va Kanban taxtani chizish
function renderDashboard() {
    const roomQuery = filterRoom.value.trim().toLowerCase();
    const deviceQuery = filterDevice.value;
    const todayStr = new Date().toISOString().split("T")[0];

    const totalCount = allTickets.length;
    const openCount = allTickets.filter(t => t.Holat !== "Hal qilindi").length;
    const resolvedTodayCount = allTickets.filter(t => {
        const ticketDate = String(t.Sana || "").slice(0, 10);
        return t.Holat === "Hal qilindi" && ticketDate === todayStr;
    }).length;

    document.getElementById("kpiTotal").textContent = totalCount;
    document.getElementById("kpiOpen").textContent = openCount;
    document.getElementById("kpiResolvedToday").textContent = resolvedTodayCount;

    const filtered = allTickets
        .filter(t => {
            const matchRoom = String(t.Bino_Xona || "").toLowerCase().includes(roomQuery);
            const matchDevice = deviceQuery === "ALL" || String(t.Qurilma_turi || "") === deviceQuery;
            return matchRoom && matchDevice;
        })
        .sort((a, b) => (priorityOrder[a.Muhimlik] || 9) - (priorityOrder[b.Muhimlik] || 9));

    const columns = {
        "Yangi": document.getElementById("col-Yangi"),
        "Jarayonda": document.getElementById("col-Jarayonda"),
        "Hal qilindi": document.getElementById("col-Hal qilindi")
    };

    Object.values(columns).forEach(col => (col.innerHTML = ""));
    const counts = { "Yangi": 0, "Jarayonda": 0, "Hal qilindi": 0 };

    filtered.forEach(ticket => {
        const status = columns[ticket.Holat] ? ticket.Holat : "Yangi";
        counts[status]++;

        const prioClean = String(ticket.Muhimlik || "Orta").replace(/[‘']/g, "");
        const dateFormatted = String(ticket.Sana || "").slice(0, 10);

        const card = document.createElement("div");
        card.className = `ticket-card prio-${prioClean}`;
        card.innerHTML = `
            <div class="t-top">
                <span class="t-id">#${ticket.Ticket_ID}</span>
                <span class="badge badge-${prioClean}">${ticket.Muhimlik}</span>
            </div>
            <div class="t-room">${ticket.Bino_Xona}</div>
            <div class="t-device">${ticket.Qurilma_turi}</div>
            <p class="t-desc">${ticket.Tavsif}</p>
            <div class="t-meta">
                <span>👤 ${ticket.Muallif}</span>
                <span>📅 ${dateFormatted}</span>
            </div>
            <div class="t-actions">
                ${status !== "Jarayonda" ? `<button class="act-btn" onclick="updateTicketStatus('${ticket.Ticket_ID}', 'Jarayonda')">🟡 Jarayonda</button>` : ""}
                ${status !== "Hal qilindi" ? `<button class="act-btn" onclick="updateTicketStatus('${ticket.Ticket_ID}', 'Hal qilindi')">🟢 Hal qilindi</button>` : ""}
                <button class="act-btn act-del" title="O‘chirish" onclick="deleteTicket('${ticket.Ticket_ID}')">🗑</button>
            </div>
        `;
        columns[status].appendChild(card);
    });

    document.getElementById("count-Yangi").textContent = counts["Yangi"];
    document.getElementById("count-Jarayonda").textContent = counts["Jarayonda"];
    document.getElementById("count-Hal qilindi").textContent = counts["Hal qilindi"];
}

filterRoom.addEventListener("input", renderDashboard);
filterDevice.addEventListener("change", renderDashboard);
refreshBtn.addEventListener("click", fetchTickets);

window.addEventListener("DOMContentLoaded", fetchTickets);

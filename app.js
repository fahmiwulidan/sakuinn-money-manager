(() => {
    "use strict";

    const STORAGE_KEY = "sakuinn_app_state_v1";

    const DEFAULT_STATE = {
        user: {
            name: "User",
            handle: "@user123",
        },
        allowance: {
            balance: 250000,
            dailyLimit: 75000,
            todaySpent: 25000,
            period: "Per Bulan",
            planned: "",
        },
        unreadNotif: true,
        transactions: [
            {
                id: "tx-1",
                title: "Makan Siang",
                category: "Makan",
                amount: 15000,
                homeTime: "Hari ini, 11.45",
                historyTime: "12.30",
                month: "Oktober 2026",
            },
            {
                id: "tx-2",
                title: "Transportasi",
                category: "Transportasi",
                amount: 10000,
                homeTime: "Hari ini, 07.30",
                historyTime: "08.10",
                month: "Oktober 2026",
            },
            {
                id: "tx-3",
                title: "Jajan",
                category: "Jajan",
                amount: 8000,
                homeTime: "Kemarin, 16.20",
                historyTime: "16.20",
                month: "Oktober 2026",
            },
            {
                id: "tx-4",
                title: "Makan Siang",
                category: "Makan",
                amount: 10000,
                homeTime: "Sep 2026",
                historyTime: "12.30",
                month: "September 2026",
            },
            {
                id: "tx-5",
                title: "Jajan",
                category: "Jajan",
                amount: 20000,
                homeTime: "Sep 2026",
                historyTime: "15.37",
                month: "September 2026",
            },
        ],
    };

    const SCREENS_WITH_NAV = new Set(["beranda", "riwayat", "profil"]);

    let state = loadState();
    let currentScreen = "beranda";
    let historyStack = ["beranda"];
    let activeFilter = "Semua";
    let toastTimer = null;

    // ==================== STORAGE & FORMATTING ====================
    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return structuredClone(DEFAULT_STATE);
            const parsed = JSON.parse(raw);
            return {
                ...structuredClone(DEFAULT_STATE),
                ...parsed,
                user: { ...DEFAULT_STATE.user, ...(parsed.user || {}) },
                allowance: { ...DEFAULT_STATE.allowance, ...(parsed.allowance || {}) },
                transactions: Array.isArray(parsed.transactions)
                    ? parsed.transactions
                    : structuredClone(DEFAULT_STATE.transactions),
            };
        } catch {
            return structuredClone(DEFAULT_STATE);
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Ignore storage quota errors
        }
    }

    function formatDigits(num) {
        const clean = Math.max(0, Math.round(Number(num) || 0));
        return clean.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function formatRupiah(num) {
        return `Rp ${formatDigits(num)}`;
    }

    function parseFormattedNumber(str) {
        const digits = String(str || "").replace(/\D/g, "");
        return digits ? parseInt(digits, 10) : 0;
    }

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

    // ==================== CATEGORY ICONS ====================
    function getCategorySvg(category, strokeColor) {
        if (category === "Transportasi") {
            return `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M5 17h14v-7a3 3 0 0 0-3-3H8a3 3 0 0 0-3 3v7Z" />
                    <path d="M3 12h18" />
                    <circle cx="7.5" cy="17.5" r="1.5" />
                    <circle cx="16.5" cy="17.5" r="1.5" />
                    <path d="M8 7V5h8v2" />
                </svg>
            `;
        }
        if (category === "Jajan") {
            return `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 7h12l1 12H5L6 7Z" />
                    <path d="M9 10a3 3 0 0 0 6 0" />
                </svg>
            `;
        }
        return `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${strokeColor}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7 3v7a3 3 0 0 0 6 0V3" />
                <line x1="10" y1="3" x2="10" y2="21" />
                <path d="M17 3v18" />
                <path d="M17 3c2 2 2 7 0 9" />
            </svg>
        `;
    }

    function getHomeBadgeClass(category) {
        if (category === "Transportasi") return "cat-badge--blue";
        if (category === "Jajan") return "cat-badge--purple";
        return "cat-badge--green";
    }

    function getHomeIconColor(category) {
        if (category === "Transportasi") return "#2582C4";
        if (category === "Jajan") return "#7E3AF2";
        return "#429B35";
    }

    // ==================== NAVIGATION ====================
    function navigateTo(target, { pushHistory = true } = {}) {
        if (!target) return;
        const targetEl = document.getElementById(`screen-${target}`);
        if (!targetEl) return;

        document.querySelectorAll(".screen").forEach((el) => {
            el.hidden = true;
            el.classList.remove("screen--active");
        });

        targetEl.hidden = false;
        targetEl.classList.add("screen--active");
        targetEl.scrollTop = 0;

        if (pushHistory && historyStack[historyStack.length - 1] !== target) {
            historyStack.push(target);
        }
        currentScreen = target;

        const bottomNav = document.getElementById("bottom-nav");
        bottomNav.hidden = !SCREENS_WITH_NAV.has(target);

        document.querySelectorAll(".bottom-nav__item").forEach((btn) => {
            const isActive = btn.dataset.nav === target;
            btn.classList.toggle("bottom-nav__item--active", isActive);
            btn.setAttribute("aria-current", isActive ? "page" : "false");
        });

        if (target === "atur") {
            syncAturForm();
        }
    }

    function goBack() {
        if (historyStack.length > 1) {
            historyStack.pop();
            const prev = historyStack[historyStack.length - 1];
            navigateTo(prev, { pushHistory: false });
        } else {
            navigateTo("beranda", { pushHistory: false });
        }
    }

    // ==================== RENDERING ====================
    function renderAll() {
        renderBeranda();
        renderRiwayat();
        renderProfil();
    }

    function renderBeranda() {
        document.getElementById("home-user-name").textContent = state.user.name;
        document.getElementById("home-balance").textContent = formatRupiah(state.allowance.balance);
        document.getElementById("home-daily-limit").textContent = formatRupiah(state.allowance.dailyLimit);
        document.getElementById("home-today-spent").textContent = formatRupiah(state.allowance.todaySpent);

        const notifDot = document.getElementById("notif-dot");
        notifDot.classList.toggle("notif-dot--hidden", !state.unreadNotif);

        // Calculate Ringkasan Terbaru from latest month ("Oktober 2026")
        const latestMonth = state.transactions[0]?.month || "Oktober 2026";
        const monthTotals = { Makan: 0, Transportasi: 0, Jajan: 0 };
        state.transactions.forEach((tx) => {
            if (tx.month === latestMonth && Object.hasOwn(monthTotals, tx.category)) {
                monthTotals[tx.category] += tx.amount;
            }
        });

        document.getElementById("summary-makan").textContent = formatRupiah(monthTotals.Makan);
        document.getElementById("summary-transportasi").textContent = formatRupiah(monthTotals.Transportasi);
        document.getElementById("summary-jajan").textContent = formatRupiah(monthTotals.Jajan);

        // Render Transaksi Terakhir (top 2 recent items)
        const listEl = document.getElementById("recent-tx-list");
        const recent = state.transactions.slice(0, 2);

        if (recent.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Belum ada transaksi tercatat.</div>`;
            return;
        }

        listEl.innerHTML = recent
            .map((tx) => {
                const badgeClass = getHomeBadgeClass(tx.category);
                const iconColor = getHomeIconColor(tx.category);
                return `
                    <div class="recent-tx-row">
                        <div class="recent-tx-row__left">
                            <div class="cat-badge ${badgeClass}">
                                ${getCategorySvg(tx.category, iconColor)}
                            </div>
                            <div class="recent-tx-row__info">
                                <div class="recent-tx-row__title">${escapeHtml(tx.title)}</div>
                                <div class="recent-tx-row__time">${escapeHtml(tx.homeTime)}</div>
                            </div>
                        </div>
                        <div class="recent-tx-row__amount">- ${formatRupiah(tx.amount)}</div>
                    </div>
                `;
            })
            .join("");
    }

    function renderRiwayat() {
        const container = document.getElementById("history-groups");
        const filtered =
            activeFilter === "Semua"
                ? state.transactions
                : state.transactions.filter((tx) => tx.category === activeFilter);

        if (filtered.length === 0) {
            container.innerHTML = `<div class="empty-state">Tidak ada transaksi untuk kategori "${escapeHtml(activeFilter)}".</div>`;
            return;
        }

        const groups = new Map();
        filtered.forEach((tx) => {
            if (!groups.has(tx.month)) groups.set(tx.month, []);
            groups.get(tx.month).push(tx);
        });

        let html = "";
        groups.forEach((items, monthName) => {
            const rowsHtml = items
                .map(
                    (tx) => `
                        <div class="history-row">
                            <div class="history-row__left">
                                <div class="cat-badge cat-badge--lavender">
                                    ${getCategorySvg(tx.category, "#233862")}
                                </div>
                                <div>
                                    <div class="history-row__title">${escapeHtml(tx.title)}</div>
                                    <div class="history-row__time">${escapeHtml(tx.historyTime)}</div>
                                </div>
                            </div>
                            <div class="history-row__amount">${formatRupiah(tx.amount)}</div>
                        </div>
                    `
                )
                .join("");

            html += `
                <div class="history-group">
                    <h2 class="history-month-title">${escapeHtml(monthName)}</h2>
                    <div class="history-card">${rowsHtml}</div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    function renderProfil() {
        document.getElementById("profile-display-name").textContent = state.user.name;
        document.getElementById("profile-display-handle").textContent = state.user.handle;
    }

    // ==================== FORM LOGIC ====================
    function attachRupiahFormatter(inputEl) {
        inputEl.addEventListener("input", () => {
            const numeric = parseFormattedNumber(inputEl.value);
            inputEl.value = inputEl.value.trim() === "" ? "" : formatDigits(numeric);
        });
    }

    function syncAturForm() {
        document.getElementById("input-allowance").value = formatDigits(state.allowance.balance);
        document.getElementById("select-period").value = state.allowance.period;
        document.getElementById("input-planned").value = state.allowance.planned || "";
    }

    function updateTambahCategoryIcon() {
        const category = document.getElementById("select-category").value;
        document.getElementById("category-leading-icon").innerHTML = getCategorySvg(category, "#253E82");
    }

    function calcDailyLimit(amount, period) {
        if (period === "Per Hari") return amount;
        if (period === "Per Minggu") return Math.round(amount / 7);
        return Math.round(amount / 30);
    }

    function handleAturSubmit(e) {
        e.preventDefault();
        const amountInput = document.getElementById("input-allowance");
        const amount = parseFormattedNumber(amountInput.value);
        const period = document.getElementById("select-period").value;
        const planned = document.getElementById("input-planned").value.trim();

        if (amount <= 0) {
            showToast("Masukkan jumlah uang saku yang valid");
            amountInput.focus();
            return;
        }

        const isDefaultUnchanged =
            amount === state.allowance.balance && period === state.allowance.period;

        state.allowance.balance = amount;
        state.allowance.period = period;
        state.allowance.planned = planned;
        if (!isDefaultUnchanged) {
            state.allowance.dailyLimit = calcDailyLimit(amount, period);
        }

        saveState();
        renderAll();
        showToast("Uang saku berhasil disimpan");
        navigateTo("beranda");
    }

    function handleTambahSubmit(e) {
        e.preventDefault();
        const amountInput = document.getElementById("input-expense-amount");
        const amount = parseFormattedNumber(amountInput.value);
        const category = document.getElementById("select-category").value;
        const note = document.getElementById("input-expense-note").value.trim();

        if (amount <= 0) {
            showToast("Masukkan nominal pengeluaran");
            amountInput.focus();
            return;
        }

        const now = new Date();
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        const timeStr = `${hh}.${mm}`;

        const newTx = {
            id: `tx-${Date.now()}`,
            title: note || category,
            category,
            amount,
            homeTime: `Hari ini, ${timeStr}`,
            historyTime: timeStr,
            month: state.transactions[0]?.month || "Oktober 2026",
        };

        state.transactions.unshift(newTx);
        state.allowance.balance = Math.max(0, state.allowance.balance - amount);
        state.allowance.todaySpent += amount;

        saveState();
        renderAll();

        // Reset form
        amountInput.value = "";
        document.getElementById("input-expense-note").value = "";
        document.getElementById("select-category").value = "Makan";
        updateTambahCategoryIcon();

        showToast("Pengeluaran berhasil ditambahkan");
        navigateTo("beranda");
    }

    // ==================== MODALS & TOAST ====================
    function openModal(title, bodyHtml) {
        const modal = document.getElementById("app-modal");
        document.getElementById("modal-title").textContent = title;
        document.getElementById("modal-body").innerHTML = bodyHtml;
        modal.hidden = false;
    }

    function closeModal() {
        document.getElementById("app-modal").hidden = true;
    }

    function showToast(message) {
        const toast = document.getElementById("app-toast");
        toast.textContent = message;
        toast.classList.add("toast--visible");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.remove("toast--visible");
        }, 2400);
    }

    function handleModalAction(type) {
        if (type === "notifikasi") {
            state.unreadNotif = false;
            saveState();
            renderBeranda();
            const remaining = Math.max(0, state.allowance.dailyLimit - state.allowance.todaySpent);
            openModal(
                "Notifikasi",
                `
                    <p>Pengeluaran hari ini <strong>${formatRupiah(state.allowance.todaySpent)}</strong> dari batas harian <strong>${formatRupiah(state.allowance.dailyLimit)}</strong>.</p>
                    <p>Sisa batas harianmu hari ini: <strong>${formatRupiah(remaining)}</strong>.</p>
                `
            );
            return;
        }

        if (type === "bantuan") {
            openModal(
                "Bantuan & FAQ",
                `
                    <p><strong>Bagaimana cara mengubah uang saku?</strong><br />Buka menu <em>Profil &rsaquo; Atur Uang Saku</em> atau ketuk kartu biru di Beranda.</p>
                    <p><strong>Bagaimana cara mencatat pengeluaran?</strong><br />Tekan tombol <em>+ Tambah Pengeluaran</em> di halaman Beranda.</p>
                `
            );
            return;
        }

        if (type === "pengaturan") {
            openModal(
                "Pengaturan",
                `
                    <p>Data catatan uang saku dan pengeluaran disimpan otomatis di browser perangkat ini.</p>
                    <button type="button" class="btn btn-primary btn-full" id="btn-reset-demo">Reset Data Awal</button>
                `
            );
            document.getElementById("btn-reset-demo")?.addEventListener("click", () => {
                state = structuredClone(DEFAULT_STATE);
                saveState();
                renderAll();
                closeModal();
                showToast("Data berhasil dikembalikan ke awal");
            });
        }
    }

    function openEditProfileModal() {
        openModal(
            "Edit Profil",
            `
                <form id="form-edit-profile" class="app-form" style="gap: 12px;">
                    <div class="field-group">
                        <label class="field-label" for="edit-name">Nama</label>
                        <div class="input-box" style="height: 48px;">
                            <input id="edit-name" class="input-control" type="text" value="${escapeHtml(state.user.name)}" required />
                        </div>
                    </div>
                    <div class="field-group">
                        <label class="field-label" for="edit-handle">Username</label>
                        <div class="input-box" style="height: 48px;">
                            <input id="edit-handle" class="input-control" type="text" value="${escapeHtml(state.user.handle)}" required />
                        </div>
                    </div>
                    <button type="submit" class="btn btn-primary btn-full">Simpan Profil</button>
                </form>
            `
        );

        document.getElementById("form-edit-profile")?.addEventListener("submit", (e) => {
            e.preventDefault();
            const nameVal = document.getElementById("edit-name").value.trim() || "User";
            let handleVal = document.getElementById("edit-handle").value.trim() || "@user123";
            if (!handleVal.startsWith("@")) handleVal = `@${handleVal}`;

            state.user.name = nameVal;
            state.user.handle = handleVal;
            saveState();
            renderAll();
            closeModal();
            showToast("Profil diperbarui");
        });
    }

    // ==================== EVENT BINDINGS ====================
    function init() {
        renderAll();

        // Navigation buttons
        document.querySelectorAll("[data-nav]").forEach((el) => {
            el.addEventListener("click", () => navigateTo(el.dataset.nav));
        });

        // Back buttons
        document.querySelectorAll("[data-back]").forEach((el) => {
            el.addEventListener("click", goBack);
        });

        // Hero card opens Atur Uang Saku
        const heroCard = document.getElementById("hero-card-allowance");
        heroCard.addEventListener("click", () => navigateTo("atur"));
        heroCard.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigateTo("atur");
            }
        });

        // Filter pills on Riwayat
        document.querySelectorAll(".filter-pill").forEach((pill) => {
            pill.addEventListener("click", () => {
                activeFilter = pill.dataset.filter;
                document.querySelectorAll(".filter-pill").forEach((p) => {
                    const active = p === pill;
                    p.classList.toggle("filter-pill--active", active);
                    p.setAttribute("aria-selected", active ? "true" : "false");
                });
                renderRiwayat();
            });
        });

        // Forms
        attachRupiahFormatter(document.getElementById("input-allowance"));
        attachRupiahFormatter(document.getElementById("input-expense-amount"));
        document.getElementById("select-category").addEventListener("change", updateTambahCategoryIcon);
        document.getElementById("form-atur").addEventListener("submit", handleAturSubmit);
        document.getElementById("form-tambah").addEventListener("submit", handleTambahSubmit);

        // Notifications & Profile actions
        document.getElementById("btn-notif").addEventListener("click", () => handleModalAction("notifikasi"));
        document.getElementById("btn-edit-profile").addEventListener("click", openEditProfileModal);
        document.querySelectorAll("[data-modal]").forEach((btn) => {
            btn.addEventListener("click", () => handleModalAction(btn.dataset.modal));
        });

        document.getElementById("btn-logout").addEventListener("click", () => {
            openModal(
                "Keluar Akun",
                `
                    <p>Apakah kamu yakin ingin keluar dari akun <strong>${escapeHtml(state.user.name)}</strong>?</p>
                    <button type="button" class="btn btn-primary btn-full" id="confirm-logout">Ya, Keluar</button>
                `
            );
            document.getElementById("confirm-logout")?.addEventListener("click", () => {
                closeModal();
                navigateTo("beranda");
                showToast("Berhasil keluar dari sesi");
            });
        });

        // Modal close handlers
        document.getElementById("modal-close").addEventListener("click", closeModal);
        document.getElementById("app-modal").addEventListener("click", (e) => {
            if (e.target.id === "app-modal") closeModal();
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();


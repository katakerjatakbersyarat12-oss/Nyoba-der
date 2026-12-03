const STORAGE_KEY = "dompetku_data_v1";

const DEFAULT_DATA = {
  wallets: [
    { id: "w1", name: "Cash / Dompet", balance: 0 },
    { id: "w2", name: "Rekening Bank", balance: 0 },
    { id: "w3", name: "E-Wallet", balance: 0 }
  ],
  categories: {
    expense: ["Makan & Minum", "Rokok & Kopi", "Bensin & Servis", "Transportasi", "Kuliah & Kerja", "Tagihan & Kost", "Lainnya"],
    income: ["Gaji / Harian", "Kiriman", "Bonus / Freelance", "Lainnya"]
  },
  budgets: {
    "Makan & Minum": 600000,
    "Rokok & Kopi": 300000,
    "Bensin & Servis": 200000
  },
  transactions: []
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    return JSON.parse(raw);
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}

function formatRp(num) {
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getWalletName(id) {
  const w = state.wallets.find(item => item.id === id);
  return w ? w.name : "Dompet Terhapus";
}

// Navigasi Tab
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.tab;
    document.getElementById(`tab-${target}`).classList.add("active");
    document.getElementById("page-title").textContent = btn.textContent;
  });
});

// Modal Controls
function openModal(id) {
  document.getElementById(id).classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

document.querySelectorAll(".close-btn").forEach(btn => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

// Buka Modal Catat Transaksi
document.getElementById("btn-open-modal").addEventListener("click", () => {
  document.getElementById("tx-date").value = new Date().toISOString().split("T")[0];
  populateWalletSelects();
  setTxType("expense");
  openModal("modal-tx");
});

// Switch Jenis Transaksi (Pengeluaran / Pemasukan / Transfer)
document.querySelectorAll(".type-opt").forEach(btn => {
  btn.addEventListener("click", () => setTxType(btn.dataset.txtype));
});

function setTxType(type) {
  document.getElementById("tx-type").value = type;
  document.querySelectorAll(".type-opt").forEach(b => {
    b.classList.toggle("active", b.dataset.txtype === type);
  });

  const groupTo = document.getElementById("group-wallet-to");
  const groupCat = document.getElementById("group-category");
  const labelFrom = document.getElementById("label-wallet-from");

  if (type === "transfer") {
    groupTo.style.display = "block";
    groupCat.style.display = "none";
    labelFrom.textContent = "Dari Dompet";
  } else {
    groupTo.style.display = "none";
    groupCat.style.display = "block";
    labelFrom.textContent = "Dompet";
    const catSelect = document.getElementById("tx-category");
    catSelect.innerHTML = state.categories[type]
      .map(c => `<option value="${c}">${c}</option>`)
      .join("");
  }
}

function populateWalletSelects() {
  const options = state.wallets
    .map(w => `<option value="${w.id}">${w.name} (${formatRp(w.balance)})</option>`)
    .join("");
  document.getElementById("tx-wallet").innerHTML = options;
  document.getElementById("tx-wallet-to").innerHTML = options;
}

// Simpan Transaksi Baru
document.getElementById("form-tx").addEventListener("submit", e => {
  e.preventDefault();
  const type = document.getElementById("tx-type").value;
  const amount = Number(document.getElementById("tx-amount").value);
  const walletId = document.getElementById("tx-wallet").value;
  const walletToId = document.getElementById("tx-wallet-to").value;
  const category = document.getElementById("tx-category").value;
  const date = document.getElementById("tx-date").value;
  const note = document.getElementById("tx-note").value.trim();

  if (type === "transfer" && walletId === walletToId) {
    alert("Dompet asal dan tujuan tidak boleh sama.");
    return;
  }

  const wFrom = state.wallets.find(w => w.id === walletId);
  if (type === "expense") {
    wFrom.balance -= amount;
  } else if (type === "income") {
    wFrom.balance += amount;
  } else if (type === "transfer") {
    const wTo = state.wallets.find(w => w.id === walletToId);
    wFrom.balance -= amount;
    wTo.balance += amount;
  }

  state.transactions.unshift({
    id: "tx_" + Date.now(),
    type,
    amount,
    walletId,
    walletToId: type === "transfer" ? walletToId : null,
    category: type === "transfer" ? "Transfer Antar-Dompet" : category,
    date,
    note
  });

  e.target.reset();
  closeModal("modal-tx");
  saveState();
});

// Hapus Transaksi (Otomatis Mengembalikan Saldo Dompet)
function deleteTransaction(id) {
  if (!confirm("Hapus transaksi ini? Saldo dompet akan disesuaikan kembali.")) return;
  const idx = state.transactions.findIndex(t => t.id === id);
  if (idx === -1) return;

  const tx = state.transactions[idx];
  const wFrom = state.wallets.find(w => w.id === tx.walletId);

  if (wFrom) {
    if (tx.type === "expense") wFrom.balance += tx.amount;
    else if (tx.type === "income") wFrom.balance -= tx.amount;
    else if (tx.type === "transfer") {
      wFrom.balance += tx.amount;
      const wTo = state.wallets.find(w => w.id === tx.walletToId);
      if (wTo) wTo.balance -= tx.amount;
    }
  }

  state.transactions.splice(idx, 1);
  saveState();
}

// Tambah Dompet Baru
document.getElementById("btn-add-wallet").addEventListener("click", () => openModal("modal-wallet"));

document.getElementById("form-wallet").addEventListener("submit", e => {
  e.preventDefault();
  const name = document.getElementById("wallet-name").value.trim();
  const balance = Number(document.getElementById("wallet-balance").value);

  state.wallets.push({
    id: "w_" + Date.now(),
    name,
    balance
  });

  e.target.reset();
  closeModal("modal-wallet");
  saveState();
});

function deleteWallet(id) {
  if (state.wallets.length <= 1) {
    alert("Minimal harus ada 1 dompet aktif.");
    return;
  }
  if (!confirm("Hapus dompet ini?")) return;
  state.wallets = state.wallets.filter(w => w.id !== id);
  saveState();
}

// Atur Budget
document.getElementById("btn-set-budget").addEventListener("click", () => {
  const select = document.getElementById("budget-category");
  select.innerHTML = state.categories.expense
    .map(c => `<option value="${c}">${c}</option>`)
    .join("");
  openModal("modal-budget");
});

document.getElementById("form-budget").addEventListener("submit", e => {
  e.preventDefault();
  const cat = document.getElementById("budget-category").value;
  const limit = Number(document.getElementById("budget-limit").value);
  if (limit <= 0) delete state.budgets[cat];
  else state.budgets[cat] = limit;

  e.target.reset();
  closeModal("modal-budget");
  saveState();
});

// Render Tampilan
function renderDashboard() {
  const curMonth = getCurrentMonthStr();
  const dateObj = new Date();
  document.getElementById("current-month-label").textContent = dateObj.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric"
  });

  const totalBal = state.wallets.reduce((sum, w) => sum + w.balance, 0);
  let monthInc = 0;
  let monthExp = 0;

  state.transactions.forEach(tx => {
    if (tx.date.startsWith(curMonth)) {
      if (tx.type === "income") monthInc += tx.amount;
      if (tx.type === "expense") monthExp += tx.amount;
    }
  });

  document.getElementById("total-balance").textContent = formatRp(totalBal);
  document.getElementById("month-income").textContent = formatRp(monthInc);
  document.getElementById("month-expense").textContent = formatRp(monthExp);

  // Render Dompet
  const walletContainer = document.getElementById("wallet-list");
  walletContainer.innerHTML = state.wallets.map(w => `
    <div class="card wallet-card">
      <div class="wallet-top">
        <span class="wallet-name">${w.name}</span>
        <button class="del-btn" onclick="deleteWallet('${w.id}')" title="Hapus Dompet">&times;</button>
      </div>
      <div class="wallet-bal">${formatRp(w.balance)}</div>
    </div>
  `).join("");

  // Render 5 Transaksi Terakhir
  renderTxList(state.transactions.slice(0, 5), "recent-transactions");
}

function renderTxList(items, containerId) {
  const container = document.getElementById(containerId);
  if (!items.length) {
    container.innerHTML = `<div class="empty-state">Belum ada transaksi tercatat.</div>`;
    return;
  }

  container.innerHTML = items.map(tx => {
    const sign = tx.type === "income" ? "+" : tx.type === "expense" ? "-" : "⇄";
    const cls = tx.type === "income" ? "text-income" : tx.type === "expense" ? "text-expense" : "text-transfer";
    const walletInfo = tx.type === "transfer"
      ? `${getWalletName(tx.walletId)} → ${getWalletName(tx.walletToId)}`
      : getWalletName(tx.walletId);

    return `
      <div class="tx-item">
        <div class="tx-info">
          <span class="tx-title">${tx.category}${tx.note ? " — " + tx.note : ""}</span>
          <span class="tx-meta">${tx.date} • ${walletInfo}</span>
        </div>
        <div class="tx-right">
          <span class="tx-amount ${cls}">${sign} ${formatRp(tx.amount)}</span>
          <button class="del-btn" onclick="deleteTransaction('${tx.id}')" title="Hapus">&times;</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderTransactionsTab() {
  // Populate Bulan unik
  const monthSelect = document.getElementById("filter-month");
  const prevMonth = monthSelect.value || getCurrentMonthStr();
  const months = new Set([getCurrentMonthStr()]);
  state.transactions.forEach(t => months.add(t.date.slice(0, 7)));

  monthSelect.innerHTML = `<option value="all">Semua Bulan</option>` +
    Array.from(months).sort().reverse().map(m => `<option value="${m}">${m}</option>`).join("");
  monthSelect.value = prevMonth;

  // Populate Filter Dompet
  const walletSelect = document.getElementById("filter-wallet");
  const prevWallet = walletSelect.value || "all";
  walletSelect.innerHTML = `<option value="all">Semua Dompet</option>` +
    state.wallets.map(w => `<option value="${w.id}">${w.name}</option>`).join("");
  walletSelect.value = prevWallet;

  const fMonth = monthSelect.value;
  const fWallet = walletSelect.value;
  const fType = document.getElementById("filter-type").value;

  const filtered = state.transactions.filter(tx => {
    if (fMonth !== "all" && !tx.date.startsWith(fMonth)) return false;
    if (fWallet !== "all" && tx.walletId !== fWallet && tx.walletToId !== fWallet) return false;
    if (fType !== "all" && tx.type !== fType) return false;
    return true;
  });

  renderTxList(filtered, "all-transactions");
}

["filter-month", "filter-wallet", "filter-type"].forEach(id => {
  document.getElementById(id).addEventListener("change", renderTransactionsTab);
});

function renderBudgetTab() {
  const curMonth = getCurrentMonthStr();
  const container = document.getElementById("budget-list");
  const entries = Object.entries(state.budgets);

  if (!entries.length) {
    container.innerHTML = `<div class="card empty-state">Belum ada limit budget. Klik "Atur Limit" di atas.</div>`;
    return;
  }

  container.innerHTML = entries.map(([cat, limit]) => {
    const spent = state.transactions
      .filter(t => t.type === "expense" && t.category === cat && t.date.startsWith(curMonth))
      .reduce((sum, t) => sum + t.amount, 0);

    const pct = Math.min(100, Math.round((spent / limit) * 100));
    const statusClass = spent > limit ? "over" : pct >= 80 ? "warn" : "";

    return `
      <div class="card">
        <div class="budget-top">
          <strong>${cat}</strong>
          <span>${formatRp(spent)} / ${formatRp(limit)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${statusClass}" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

// Export JSON
document.getElementById("btn-export-json").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `backup-keuangan-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

// Import JSON
document.getElementById("input-import-json").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!parsed.wallets || !parsed.transactions) throw new Error("Format tidak valid");
      state = parsed;
      saveState();
      alert("Data berhasil dipulihkan!");
    } catch {
      alert("File JSON tidak valid.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

// Export CSV (Siap Buka di Excel)
document.getElementById("btn-export-csv").addEventListener("click", () => {
  const headers = ["Tanggal", "Jenis", "Kategori", "Dompet Asal", "Dompet Tujuan", "Nominal", "Catatan"];
  const rows = state.transactions.map(t => [
    t.date,
    t.type,
    `"${t.category}"`,
    `"${getWalletName(t.walletId)}"`,
    t.walletToId ? `"${getWalletName(t.walletToId)}"` : "-",
    t.amount,
    `"${(t.note || "").replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `laporan-keuangan-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// Reset Data
document.getElementById("btn-reset-data").addEventListener("click", () => {
  if (!confirm("Yakin hapus SEMUA data transaksi dan dompet?")) return;
  state = structuredClone(DEFAULT_DATA);
  saveState();
});

function renderAll() {
  renderDashboard();
  renderTransactionsTab();
  renderBudgetTab();
}

// Daftarkan Service Worker untuk Mode Offline PWA
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

renderAll();
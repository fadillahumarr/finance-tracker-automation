const SHEET_NAME = "Transactions";
const TRANSFERS_SHEET_NAME = "Transfers";
const ACCOUNTS_SHEET_NAME = "Accounts";
const ACCOUNTS_FIRST_ROW = 4; // baris pertama daftar akun di sheet Accounts

const TYPES = ["Income", "Expense"];
const HEADERS = [
  "ID", "Date", "Type", "Category", "Description",
  "Amount", "Payment Method", "Notes"
];
const TRANSFER_HEADERS = ["ID", "Date", "From Account", "To Account", "Amount", "Notes"];


/* ===================== 1. TRANSAKSI ===================== */

function add_transaction(data) {
  data = data || {};
  if (data.type === "Transfer") {
    throw new Error("Gunakan action add_transfer untuk transfer antar akun");
  }
  validateType_(data.type);

  const amount = parseAmount_(data.amount);
  const method = validateAccount_(data.payment_method);
  if (!data.category) throw new Error("Category wajib diisi");

  return withLock_(() => {
    const id = Utilities.getUuid();
    appendRow_({
      "ID": id,
      "Date": parseDate_(data.date),
      "Type": data.type,
      "Category": data.category,
      "Description": data.description || "",
      "Amount": amount,
      "Payment Method": method,
      "Notes": data.notes || ""
    });
    return { success: true, message: "Transaksi berhasil ditambahkan", id: id };
  });
}


/**
 * filters: { type, category, payment_method, month ("yyyy-MM"),
 *            start_date, end_date ("yyyy-MM-dd"), search, limit }
 * Hasil diurutkan dari tanggal terbaru.
 */
function get_transactions(filters) {
  filters = filters || {};
  let list = readTransactions_();

  if (filters.type) list = list.filter(t => t.Type === filters.type);
  if (filters.category) list = list.filter(t => t.Category === filters.category);
  if (filters.payment_method) list = list.filter(t => t["Payment Method"] === filters.payment_method);
  if (filters.month) list = list.filter(t => t.Date.startsWith(filters.month));
  if (filters.start_date) list = list.filter(t => t.Date >= filters.start_date);
  if (filters.end_date) list = list.filter(t => t.Date <= filters.end_date);
  if (filters.search) {
    const q = String(filters.search).toLowerCase();
    list = list.filter(t =>
      String(t.Description).toLowerCase().includes(q) ||
      String(t.Notes).toLowerCase().includes(q));
  }

  list.sort((a, b) => (a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : 0));

  if (filters.limit) list = list.slice(0, Number(filters.limit));
  return list;
}


function edit_transaction(id, updates) {
  if (!id) throw new Error("ID wajib diisi");
  updates = updates || {};

  return withLock_(() => {
    const sheet = getSheet_();
    const values = sheet.getDataRange().getValues();
    const col = columnMap_(values[0], HEADERS, SHEET_NAME);

    const rowIdx = findRowById_(values, col, id);
    if (rowIdx === -1) throw new Error("Transaksi tidak ditemukan");

    const clean = {};
    Object.keys(updates).forEach(key => {
      if (key !== "ID" && col[key] !== undefined) clean[key] = updates[key];
    });

    if ("Type" in clean) validateType_(clean.Type);
    if ("Amount" in clean) clean.Amount = parseAmount_(clean.Amount);
    if ("Payment Method" in clean) clean["Payment Method"] = validateAccount_(clean["Payment Method"]);
    if ("Date" in clean) clean.Date = parseDate_(clean.Date);

    Object.keys(clean).forEach(key => {
      sheet.getRange(rowIdx + 1, col[key] + 1).setValue(clean[key]);
    });

    return { success: true, message: "Transaksi berhasil diperbarui" };
  });
}


function delete_transaction(id) {
  if (!id) throw new Error("ID wajib diisi");

  return withLock_(() => {
    const sheet = getSheet_();
    const values = sheet.getDataRange().getValues();
    const col = columnMap_(values[0], HEADERS, SHEET_NAME);

    const rowIdx = findRowById_(values, col, id);
    if (rowIdx === -1) throw new Error("Transaksi tidak ditemukan");

    sheet.deleteRow(rowIdx + 1);
    return { success: true, message: "Transaksi berhasil dihapus" };
  });
}


/* ===================== 1b. TRANSFER ANTAR AKUN ===================== */

/**
 * data: { from, to, amount, date?, notes? }
 * Biaya admin (kalau ada) dicatat terpisah lewat add_transaction sebagai Expense.
 */
function add_transfer(data) {
  data = data || {};
  const from = validateAccount_(data.from);
  const to = validateAccount_(data.to);
  if (from === to) throw new Error("Akun asal dan tujuan tidak boleh sama");
  const amount = parseAmount_(data.amount);

  return withLock_(() => {
    const id = Utilities.getUuid();
    appendObjectRow_(getTransfersSheet_(), TRANSFER_HEADERS, {
      "ID": id,
      "Date": parseDate_(data.date),
      "From Account": from,
      "To Account": to,
      "Amount": amount,
      "Notes": data.notes || ""
    });
    return { success: true, message: "Transfer berhasil dicatat", id: id };
  });
}


/** filters: { account (asal atau tujuan), from, to, month, start_date, end_date, limit } */
function get_transfers(filters) {
  filters = filters || {};
  let list = readTransfers_();

  if (filters.account) {
    list = list.filter(t =>
      t["From Account"] === filters.account || t["To Account"] === filters.account);
  }
  if (filters.from) list = list.filter(t => t["From Account"] === filters.from);
  if (filters.to) list = list.filter(t => t["To Account"] === filters.to);
  if (filters.month) list = list.filter(t => t.Date.startsWith(filters.month));
  if (filters.start_date) list = list.filter(t => t.Date >= filters.start_date);
  if (filters.end_date) list = list.filter(t => t.Date <= filters.end_date);

  list.sort((a, b) => (a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : 0));
  if (filters.limit) list = list.slice(0, Number(filters.limit));
  return list;
}


/** updates boleh berisi: Date, From Account, To Account, Amount, Notes */
function edit_transfer(id, updates) {
  if (!id) throw new Error("ID wajib diisi");
  updates = updates || {};

  return withLock_(() => {
    const sheet = getTransfersSheet_();
    const values = sheet.getDataRange().getValues();
    const col = columnMap_(values[0], TRANSFER_HEADERS, TRANSFERS_SHEET_NAME);

    const rowIdx = findRowById_(values, col, id);
    if (rowIdx === -1) throw new Error("Transfer tidak ditemukan");

    const clean = {};
    Object.keys(updates).forEach(key => {
      if (key !== "ID" && col[key] !== undefined) clean[key] = updates[key];
    });

    if ("From Account" in clean) clean["From Account"] = validateAccount_(clean["From Account"]);
    if ("To Account" in clean) clean["To Account"] = validateAccount_(clean["To Account"]);
    if ("Amount" in clean) clean.Amount = parseAmount_(clean.Amount);
    if ("Date" in clean) clean.Date = parseDate_(clean.Date);

    const newFrom = clean["From Account"] || values[rowIdx][col["From Account"]];
    const newTo = clean["To Account"] || values[rowIdx][col["To Account"]];
    if (newFrom === newTo) throw new Error("Akun asal dan tujuan tidak boleh sama");

    Object.keys(clean).forEach(key => {
      sheet.getRange(rowIdx + 1, col[key] + 1).setValue(clean[key]);
    });

    return { success: true, message: "Transfer berhasil diperbarui" };
  });
}


function delete_transfer(id) {
  if (!id) throw new Error("ID wajib diisi");

  return withLock_(() => {
    const sheet = getTransfersSheet_();
    const values = sheet.getDataRange().getValues();
    const col = columnMap_(values[0], TRANSFER_HEADERS, TRANSFERS_SHEET_NAME);

    const rowIdx = findRowById_(values, col, id);
    if (rowIdx === -1) throw new Error("Transfer tidak ditemukan");

    sheet.deleteRow(rowIdx + 1);
    return { success: true, message: "Transfer berhasil dihapus" };
  });
}


/* ===================== 2. RINGKASAN ===================== */

// Transfer tidak dihitung sebagai income/expense.
function get_monthly_summary(month) {
  const selectedMonth = month || currentMonth_();
  let income = 0, expense = 0;

  readTransactions_().forEach(t => {
    if (!t.Date.startsWith(selectedMonth)) return;
    if (t.Type === "Income") income += t.Amount;
    if (t.Type === "Expense") expense += t.Amount;
  });

  return {
    month: selectedMonth,
    income: income,
    expense: expense,
    balance: income - expense
  };
}


function get_category_summary(month) {
  const selectedMonth = month || currentMonth_();
  const summary = {};

  readTransactions_().forEach(t => {
    if (t.Date.startsWith(selectedMonth) && t.Type === "Expense") {
      summary[t.Category] = (summary[t.Category] || 0) + t.Amount;
    }
  });

  return summary;
}


/* ===================== 3. AKUN & SALDO ===================== */

function get_accounts() {
  return readAccounts_();
}


/**
 * Saldo = saldo awal + Income - Expense + transfer masuk - transfer keluar
 * (sama dengan rumus di sheet Accounts).
 */
function get_account_balances() {
  const accounts = readAccounts_();
  const balances = {};
  accounts.forEach(a => { balances[a.name] = a.initial_balance; });

  const unknown = {};

  readTransactions_().forEach(t => {
    const name = t["Payment Method"];
    let delta = 0;
    if (t.Type === "Income") delta = t.Amount;
    if (t.Type === "Expense") delta = -t.Amount;

    if (name in balances) {
      balances[name] += delta;
    } else if (name) {
      unknown[name] = (unknown[name] || 0) + delta;
    }
  });

  readTransfers_().forEach(t => {
    [[t["From Account"], -t.Amount], [t["To Account"], t.Amount]].forEach(pair => {
      if (pair[0] in balances) balances[pair[0]] += pair[1];
      else if (pair[0]) unknown[pair[0]] = (unknown[pair[0]] || 0) + pair[1];
    });
  });

  const rows = accounts.map(a => ({
    account: a.name,
    type: a.type,
    balance: balances[a.name]
  }));

  const result = {
    accounts: rows,
    total: rows.reduce((s, r) => s + r.balance, 0)
  };
  // transaksi/transfer dengan nama akun yang tidak ada di sheet Accounts
  if (Object.keys(unknown).length) result.unmatched_accounts = unknown;
  return result;
}


/**
 * Isi / ubah saldo awal akun (kolom Initial Balance di sheet Accounts).
 * balances: { "Cash": 100000, "Jago": 1500000, ... }
 * Semua nama akun divalidasi dulu; kalau ada yang salah, tidak ada yang ditulis.
 */
function set_initial_balances(balances) {
  if (!balances || typeof balances !== "object" || !Object.keys(balances).length) {
    throw new Error("balances wajib diisi, contoh: {\"Cash\": 100000}");
  }

  // validasi semua dulu
  const updates = {};
  Object.keys(balances).forEach(name => {
    const account = validateAccount_(name);
    const n = Number(balances[name]);
    if (!isFinite(n)) throw new Error("Nominal untuk " + account + " tidak valid");
    updates[account] = n;
  });

  return withLock_(() => {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ACCOUNTS_SHEET_NAME);
    const accounts = readAccounts_();
    const changed = [];

    accounts.forEach((a, i) => {
      if (a.name in updates) {
        sheet.getRange(ACCOUNTS_FIRST_ROW + i, 3).setValue(updates[a.name]);
        changed.push({
          account: a.name,
          previous_initial_balance: a.initial_balance,
          initial_balance: updates[a.name]
        });
      }
    });

    SpreadsheetApp.flush();
    return {
      success: true,
      message: "Saldo awal berhasil diperbarui",
      changed: changed,
      balances: get_account_balances()
    };
  });
}


/* ===================== 4. FUNGSI BANTUAN ===================== */

function getSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("Sheet " + SHEET_NAME + " tidak ditemukan");
  return sheet;
}

function getTransfersSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TRANSFERS_SHEET_NAME);
  if (!sheet) throw new Error("Sheet " + TRANSFERS_SHEET_NAME + " tidak ditemukan");
  return sheet;
}

function columnMap_(headerRow, required, sheetName) {
  const map = {};
  headerRow.forEach((h, i) => { map[String(h).trim()] = i; });
  (required || HEADERS).forEach(h => {
    if (map[h] === undefined) throw new Error("Kolom " + h + " tidak ditemukan di sheet " + (sheetName || SHEET_NAME));
  });
  return map;
}

function appendObjectRow_(sheet, required, obj) {
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const col = columnMap_(header, required, sheet.getName());
  const row = new Array(header.length).fill("");
  Object.keys(obj).forEach(k => { row[col[k]] = obj[k]; });
  sheet.appendRow(row);
}

function appendRow_(obj) {
  appendObjectRow_(getSheet_(), HEADERS, obj);
}

// Baca semua transaksi (baris kosong dilewati), tanggal dinormalisasi ke yyyy-MM-dd
function readTransactions_() {
  const values = getSheet_().getDataRange().getValues();
  const col = columnMap_(values[0], HEADERS, SHEET_NAME);
  return rowsToObjects_(values, col);
}

function readTransfers_() {
  const values = getTransfersSheet_().getDataRange().getValues();
  const col = columnMap_(values[0], TRANSFER_HEADERS, TRANSFERS_SHEET_NAME);
  return rowsToObjects_(values, col);
}

function rowsToObjects_(values, col) {
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[col["ID"]]) continue;

    const obj = {};
    Object.keys(col).forEach(h => { obj[h] = row[col[h]]; });
    obj.Date = formatDate_(obj.Date);
    obj.Amount = Number(obj.Amount) || 0;
    out.push(obj);
  }
  return out;
}

// Daftar akun dari sheet Accounts (berhenti di baris kosong pertama)
function readAccounts_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ACCOUNTS_SHEET_NAME);
  if (!sheet) throw new Error("Sheet " + ACCOUNTS_SHEET_NAME + " tidak ditemukan");

  const last = sheet.getLastRow();
  if (last < ACCOUNTS_FIRST_ROW) return [];

  const values = sheet.getRange(ACCOUNTS_FIRST_ROW, 1, last - ACCOUNTS_FIRST_ROW + 1, 3).getValues();
  const accounts = [];

  for (let i = 0; i < values.length; i++) {
    const name = String(values[i][0]).trim();
    if (!name) break;
    accounts.push({
      name: name,
      type: values[i][1],
      initial_balance: Number(values[i][2]) || 0
    });
  }
  return accounts;
}

function validateAccount_(name) {
  const clean = String(name || "").trim();
  if (!clean) throw new Error("Payment Method / akun wajib diisi");

  const accounts = readAccounts_();
  // cocokkan tanpa peduli huruf besar/kecil, kembalikan nama persis dari sheet
  const found = accounts.find(a => a.name.toLowerCase() === clean.toLowerCase());
  if (!found) {
    throw new Error("Akun '" + clean + "' tidak ditemukan. Akun yang tersedia: " +
      accounts.map(a => a.name).join(", "));
  }
  return found.name;
}

function validateType_(type) {
  if (!TYPES.includes(type)) {
    throw new Error("Type harus salah satu dari: " + TYPES.join(", "));
  }
}

function parseAmount_(value) {
  const n = Number(value);
  if (!isFinite(n) || n <= 0) throw new Error("Amount harus berupa angka lebih dari 0");
  return n;
}

// Terima "yyyy-MM-dd", ISO string, atau Date. Kosong = hari ini.
function parseDate_(value) {
  if (!value) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (value instanceof Date) return value;

  const m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));

  const d = new Date(value);
  if (isNaN(d.getTime())) throw new Error("Format tanggal tidak valid, gunakan yyyy-MM-dd");
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatDate_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(value).substring(0, 10);
}

function currentMonth_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM");
}

function findRowById_(values, col, id) {
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][col["ID"]]) === String(id)) return i;
  }
  return -1;
}

// Cegah dua request menulis bersamaan
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}


/* ===================== 5. API (HERMES AGENT) ===================== */

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);

    const savedToken = PropertiesService.getScriptProperties().getProperty("API_TOKEN");
    if (!savedToken || payload.token !== savedToken) {
      return jsonResponse_({ success: false, error: "Unauthorized" });
    }

    let result;

    switch (payload.action) {
      case "add_transaction":
        result = add_transaction(payload.data);
        break;
      case "add_transfer":
        result = add_transfer(payload.data);
        break;
      case "get_transfers":
        result = get_transfers(payload.filters || {});
        break;
      case "edit_transfer":
        result = edit_transfer(payload.id, payload.updates);
        break;
      case "delete_transfer":
        result = delete_transfer(payload.id);
        break;
      case "get_transactions":
        result = get_transactions(payload.filters || {});
        break;
      case "edit_transaction":
        result = edit_transaction(payload.id, payload.updates);
        break;
      case "delete_transaction":
        result = delete_transaction(payload.id);
        break;
      case "get_monthly_summary":
        result = get_monthly_summary(payload.month);
        break;
      case "get_category_summary":
        result = get_category_summary(payload.month);
        break;
      case "get_accounts":
        result = get_accounts();
        break;
      case "set_initial_balances":
        result = set_initial_balances(payload.balances);
        break;
      case "get_account_balances":
        result = get_account_balances();
        break;
      default:
        throw new Error("Action tidak dikenal");
    }

    return jsonResponse_({ success: true, result: result });

  } catch (error) {
    return jsonResponse_({ success: false, error: error.message });
  }
}

// Tidak membuka data apa pun lewat GET
function doGet() {
  return jsonResponse_({ success: true, message: "Finance API aktif. Gunakan POST." });
}

function jsonResponse_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
import os
import sys
import json
import argparse
import subprocess

TYPES = ["Income", "Expense"]


def call_api(action, **kwargs):
    url = os.environ.get("GOOGLE_SHEETS_API_URL")
    token = os.environ.get("FINANCE_TRACKER_API_TOKEN")

    if not url or not token:
        sys.exit("Error: API URL atau token belum dikonfigurasi.")

    payload = {
        "token": token,
        "action": action,
        **kwargs
    }

    command = [
        "curl",
        "-sS",
        "-L",
        "--max-time", "60",
        "-H", "Content-Type: application/json",
        "--data-binary", "@-",
        url
    ]

    result = subprocess.run(
        command,
        input=json.dumps(payload),
        capture_output=True,
        text=True
    )

    if result.returncode != 0:
        sys.exit("Gagal menghubungi API: " + result.stderr)

    try:
        response = json.loads(result.stdout)
    except json.JSONDecodeError:
        sys.exit("Respons API bukan JSON yang valid: " + result.stdout[:500])

    if not response.get("success"):
        sys.exit("API Error: " + str(response.get("error")))

    print(json.dumps(
        response.get("result"),
        indent=2,
        ensure_ascii=False
    ))


def drop_none(d):
    return {k: v for k, v in d.items() if v is not None}


def build_updates(args, mapping):
    updates = {}
    for arg, column in mapping.items():
        value = getattr(args, arg)
        if value is not None:
            updates[column] = value
    if not updates:
        sys.exit("Tidak ada perubahan yang diberikan.")
    return updates


def build_parser():
    parser = argparse.ArgumentParser(
        description="Finance Tracker Google Sheets API"
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # ---------- Transaksi (Income / Expense) ----------
    add = sub.add_parser("add", help="Tambah Income/Expense")
    add.add_argument("--date", required=True, help="YYYY-MM-DD")
    add.add_argument("--type", required=True, choices=TYPES)
    add.add_argument("--category", required=True)
    add.add_argument("--description", default="")
    add.add_argument("--amount", required=True, type=float)
    add.add_argument("--payment-method", required=True,
                     help="Nama akun, mis. Cash, Mandiri, Jago, Bibit, OVO, ShopeePay, GoPay")
    add.add_argument("--notes", default="")

    listing = sub.add_parser("list", help="Lihat transaksi (terbaru dulu)")
    listing.add_argument("--type", choices=TYPES)
    listing.add_argument("--category")
    listing.add_argument("--payment-method")
    listing.add_argument("--month", help="YYYY-MM")
    listing.add_argument("--start-date", help="YYYY-MM-DD")
    listing.add_argument("--end-date", help="YYYY-MM-DD")
    listing.add_argument("--search", help="Cari di deskripsi/catatan")
    listing.add_argument("--limit", type=int)

    edit = sub.add_parser("edit", help="Edit transaksi berdasarkan ID")
    edit.add_argument("id")
    edit.add_argument("--date")
    edit.add_argument("--type", choices=TYPES)
    edit.add_argument("--category")
    edit.add_argument("--description")
    edit.add_argument("--amount", type=float)
    edit.add_argument("--payment-method")
    edit.add_argument("--notes")

    delete = sub.add_parser("delete", help="Hapus transaksi berdasarkan ID")
    delete.add_argument("id")
    delete.add_argument("--confirm", action="store_true")

    # ---------- Transfer antar akun ----------
    tr = sub.add_parser("transfer", help="Catat transfer antar akun")
    tr.add_argument("--date", required=True, help="YYYY-MM-DD")
    tr.add_argument("--from", dest="from_account", required=True, help="Akun asal")
    tr.add_argument("--to", dest="to_account", required=True, help="Akun tujuan")
    tr.add_argument("--amount", required=True, type=float)
    tr.add_argument("--notes", default="")

    trl = sub.add_parser("transfers", help="Lihat daftar transfer (terbaru dulu)")
    trl.add_argument("--account", help="Akun asal ATAU tujuan")
    trl.add_argument("--from", dest="from_account")
    trl.add_argument("--to", dest="to_account")
    trl.add_argument("--month", help="YYYY-MM")
    trl.add_argument("--start-date", help="YYYY-MM-DD")
    trl.add_argument("--end-date", help="YYYY-MM-DD")
    trl.add_argument("--limit", type=int)

    tre = sub.add_parser("transfer-edit", help="Edit transfer berdasarkan ID")
    tre.add_argument("id")
    tre.add_argument("--date")
    tre.add_argument("--from", dest="from_account")
    tre.add_argument("--to", dest="to_account")
    tre.add_argument("--amount", type=float)
    tre.add_argument("--notes")

    trd = sub.add_parser("transfer-delete", help="Hapus transfer berdasarkan ID")
    trd.add_argument("id")
    trd.add_argument("--confirm", action="store_true")

    # ---------- Akun & saldo ----------
    sub.add_parser("accounts", help="Daftar akun")
    sub.add_parser("balances", help="Saldo semua akun")

    sb = sub.add_parser("set-balance", help="Isi/ubah saldo awal akun")
    sb.add_argument("--set", dest="sets", action="append", required=True,
                    metavar="AKUN=NOMINAL",
                    help="Contoh: --set Jago=1500000 (boleh diulang untuk beberapa akun)")

    # ---------- Ringkasan ----------
    monthly = sub.add_parser("monthly", help="Ringkasan bulanan (Income/Expense)")
    monthly.add_argument("--month", help="YYYY-MM")

    category = sub.add_parser("category-summary", help="Pengeluaran per kategori")
    category.add_argument("--month", help="YYYY-MM")

    return parser


def main():
    args = build_parser().parse_args()
    cmd = args.command

    if cmd == "add":
        call_api("add_transaction", data={
            "date": args.date,
            "type": args.type,
            "category": args.category,
            "description": args.description,
            "amount": args.amount,
            "payment_method": args.payment_method,
            "notes": args.notes
        })

    elif cmd == "list":
        call_api("get_transactions", filters=drop_none({
            "type": args.type,
            "category": args.category,
            "payment_method": args.payment_method,
            "month": args.month,
            "start_date": args.start_date,
            "end_date": args.end_date,
            "search": args.search,
            "limit": args.limit
        }))

    elif cmd == "edit":
        updates = build_updates(args, {
            "date": "Date",
            "type": "Type",
            "category": "Category",
            "description": "Description",
            "amount": "Amount",
            "payment_method": "Payment Method",
            "notes": "Notes"
        })
        call_api("edit_transaction", id=args.id, updates=updates)

    elif cmd == "delete":
        if not args.confirm:
            sys.exit("Penghapusan membutuhkan --confirm setelah pengguna menyetujuinya.")
        call_api("delete_transaction", id=args.id)

    elif cmd == "transfer":
        call_api("add_transfer", data={
            "date": args.date,
            "from": args.from_account,
            "to": args.to_account,
            "amount": args.amount,
            "notes": args.notes
        })

    elif cmd == "transfers":
        call_api("get_transfers", filters=drop_none({
            "account": args.account,
            "from": args.from_account,
            "to": args.to_account,
            "month": args.month,
            "start_date": args.start_date,
            "end_date": args.end_date,
            "limit": args.limit
        }))

    elif cmd == "transfer-edit":
        updates = build_updates(args, {
            "date": "Date",
            "from_account": "From Account",
            "to_account": "To Account",
            "amount": "Amount",
            "notes": "Notes"
        })
        call_api("edit_transfer", id=args.id, updates=updates)

    elif cmd == "transfer-delete":
        if not args.confirm:
            sys.exit("Penghapusan membutuhkan --confirm setelah pengguna menyetujuinya.")
        call_api("delete_transfer", id=args.id)

    elif cmd == "accounts":
        call_api("get_accounts")

    elif cmd == "balances":
        call_api("get_account_balances")

    elif cmd == "set-balance":
        balances = {}
        for item in args.sets:
            if "=" not in item:
                sys.exit("Format salah: '" + item + "'. Gunakan AKUN=NOMINAL, misalnya Jago=1500000")
            name, _, value = item.partition("=")
            try:
                balances[name.strip()] = float(value)
            except ValueError:
                sys.exit("Nominal tidak valid untuk " + name.strip() + ": " + value)
        call_api("set_initial_balances", balances=balances)

    elif cmd == "monthly":
        call_api("get_monthly_summary", month=args.month)

    elif cmd == "category-summary":
        call_api("get_category_summary", month=args.month)


if __name__ == "__main__":
    main()
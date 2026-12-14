# Meme Calculator™ Premium

A working calculator behind a fake paywall. Press `=` and the answer is locked
until you "pay" with a **fake card number**. The answer does not appear without
it — but the checkout only accepts numbers that cannot be real cards.

## What the checkout accepts

| You type | What happens |
| -------- | ------------ |
| `4242 4242 4242 4242` (+ any future expiry, 3-digit CVV) | Accepted — the test number published by every payment provider |
| Any 15–19 digit number that **fails** the Luhn checksum | Accepted — it cannot be a real card |
| A number that **passes** the checksum but isn't `4242…` | **Refused** with "that could be a real card — clear it now if it is yours" |
| A real card's number | Passes the checksum, so it is refused. The app will not take it |

Because real cards are Luhn-valid, the gate is closed to them by construction.
`Use the test card` fills in a valid fake set in one click.

## Where the card number goes

**Nowhere.** All three fields live in React state inside
`FakeCardForm.jsx`. Nothing is sent to Flask, logged, or stored; there is no
API field for card data. The unlock request carries only the answer id — the
client calls it after the local gate passes. That means the gate is client-side
and a determined person could bypass it in devtools; it is a joke, not security.

The "Pay $0.00 & unlock" button stays disabled until the number is fake-valid,
the expiry is a real future `MM/YY`, and the CVV is 3–4 digits.

## How the gag works

1. Type `2+3*4` and hit `=`.
2. Flask computes the real answer but **withholds it** — the client receives a
   teaser and the digit count, so the answer isn't in the browser yet.
3. "Secure Checkout™" opens with live Card number / Expiry / CVV fields, a
   warning banner, and a checksum verdict under the card field.
4. Valid fake card → fake processing animation → *"Payment approved. $0.00
   charged to •••• 4242"* → **Get my answer**.
5. `/api/unlock` returns the answer, a joke, and a $0.00 receipt.
6. Answers expire after 10 minutes and unlock once. Editing the expression
   re-locks everything.

## Stack

- **Backend:** Flask (`backend/app.py`) — AST-based safe arithmetic (no `eval`),
  in-memory withheld answers, jokes/receipts, serves the built frontend.
- **Frontend:** React 19 + Vite (`frontend/`) — calculator keypad, locked-result
  teaser, checkout modal with the fake-card gate, receipt.

## Run it

### 1. Backend

```bash
cd backend
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python app.py          # http://127.0.0.1:5001
```

### 2A. Frontend dev server

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173  (proxies /api → :5001)
```

### 2B. Or single-server production build

```bash
cd frontend
npm install
npm run build                      # outputs frontend/dist
# restart backend, then open http://127.0.0.1:5001
```

## API

| Method | Path             | Body                                   | Returns |
| ------ | ---------------- | -------------------------------------- | ------- |
| POST   | `/api/calculate` | `{ "expression": "2+3*4" }`            | `answer_id`, teaser, digit count (not the value) |
| POST   | `/api/unlock`    | `{ "answer_id": "...", "method": "card" }` | `result`, `joke`, $0.00 receipt |
| GET    | `/api/health`    | —                                      | `{ ok: true, withheld: <n> }` |

No endpoint accepts or returns card data. `method: "skip"` still exists in the
API (returns the answer without a receipt) but the UI no longer offers it.

## Checks

The gate logic is pure functions exported from `FakeCardForm.jsx`
(`passesLuhn`, `classifyPan`), exercised with a small esbuild + node smoke test:

- `4242 4242 4242 4242` → accepted
- `4111 1111 1111 1111`, `5555 5555 5555 4444` (Luhn-valid, non-test) → refused as "could be real"
- `1234 5678 9012 3456` (fails Luhn) → accepted
- Paywall renders exactly 3 inputs, no "skip"; App's only input is the calculator field

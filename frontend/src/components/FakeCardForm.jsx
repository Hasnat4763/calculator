import { useMemo, useState } from "react";

const TEST_PAN = "4242424242424242";

/** Standard Luhn checksum. Real cards pass it; made-up numbers usually do not. */
export function passesLuhn(digits) {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let value = Number(digits[i]);
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

function formatPan(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 19);
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

export function classifyPan(pan) {
  const digits = pan.replace(/\D/g, "");

  if (digits.length === 0) {
    return { state: "empty", message: "16 digits. Fake ones. We will know." };
  }
  if (digits.length < 15) {
    return { state: "typing", message: `${digits.length} of 16 digits` };
  }
  if (digits === TEST_PAN) {
    return { state: "ok", message: "Public test card recognised. Belongs to nobody." };
  }
  if (passesLuhn(digits)) {
    return {
      state: "real",
      message: "That number passes the real-card checksum. We refuse to accept it — clear it now if it is yours.",
    };
  }
  return {
    state: "ok",
    message: "Checksum fails, so it cannot be a real card. Accepted.",
  };
}

export function classifyExpiry(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 4) return { ok: false, message: "" };

  const month = Number(digits.slice(0, 2));
  const year = Number(digits.slice(2, 4));
  const now = new Date();
  const currentYear = now.getFullYear() % 100;
  const currentMonth = now.getMonth() + 1;

  if (month < 1 || month > 12) {
    return { ok: false, message: "Months only go up to 12. This is a calculator, not a calendar." };
  }
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { ok: false, message: "That expiry is in the past. Bold, but no." };
  }
  return { ok: true, message: "" };
}

export function classifyCvv(raw) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) return { ok: false, message: "" };
  if (digits.length < 3) return { ok: false, message: "Three digits. The ones on the back. Not yours." };
  return { ok: true, message: "" };
}

export default function FakeCardForm({ onApproved, busy }) {
  const [pan, setPan] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");

  const panCheck = useMemo(() => classifyPan(pan), [pan]);
  const expiryCheck = useMemo(() => classifyExpiry(expiry), [expiry]);
  const cvvCheck = useMemo(() => classifyCvv(cvv), [cvv]);

  const canPay = panCheck.state === "ok" && expiryCheck.ok && cvvCheck.ok;

  const fillTestCard = () => {
    setPan("4242 4242 4242 4242");
    setExpiry("04/42");
    setCvv("424");
  };

  const submit = (event) => {
    event.preventDefault();
    if (!canPay) return;
    onApproved(pan.replace(/\D/g, ""));
  };

  return (
    <form className="card-form" onSubmit={submit} noValidate>
      <div className="warn-banner">
        <span aria-hidden="true">⚠️</span>
        <span>
          Fake card numbers only. Real cards are rejected by the checksum, and nothing you type here
          leaves this page — it is never sent to the server or stored.
        </span>
      </div>

      <label className="field">
        <span className="field-label">Card number</span>
        <input
          className={`field-input ${panCheck.state === "real" ? "is-bad" : ""}`}
          value={pan}
          onChange={(event) => setPan(formatPan(event.target.value))}
          inputMode="numeric"
          autoComplete="off"
          spellCheck="false"
          placeholder="4242 4242 4242 4242"
          aria-describedby="pan-status"
        />
        <span
          id="pan-status"
          className={`field-status ${panCheck.state}`}
          aria-live="polite"
        >
          {panCheck.message}
        </span>
      </label>

      <div className="field-row">
        <label className="field">
          <span className="field-label">Expiry</span>
          <input
            className={`field-input ${expiryCheck.message ? "is-bad" : ""}`}
            value={expiry}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
              setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="04/42"
            aria-describedby="expiry-status"
          />
          <span id="expiry-status" className="field-status bad">
            {expiryCheck.message}
          </span>
        </label>

        <label className="field">
          <span className="field-label">CVV</span>
          <input
            className={`field-input ${cvvCheck.message ? "is-bad" : ""}`}
            value={cvv}
            onChange={(event) => setCvv(event.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="424"
            aria-describedby="cvv-status"
          />
          <span id="cvv-status" className="field-status bad">
            {cvvCheck.message}
          </span>
        </label>
      </div>

      <p className="modal-note">
        The only card this checkout accepts is <strong>4242 4242 4242 4242</strong> — the test
        number published by every payment provider — or any number that fails the checksum and
        therefore cannot be real.
      </p>

      <div className="modal-actions">
        <button type="submit" className="btn primary" disabled={!canPay || busy} autoFocus>
          Pay $0.00 &amp; unlock
        </button>
        <button type="button" className="btn ghost" onClick={fillTestCard} disabled={busy}>
          Use the test card
        </button>
      </div>
    </form>
  );
}

import { useEffect, useState } from "react";
import FakeCardForm from "./FakeCardForm.jsx";

const PROCESSING_MESSAGES = [
  "Waking up the payment terminal…",
  "Confirming the checksum was actually fake…",
  "Charging $0.00 to a card that does not exist…",
  "Printing a receipt nobody asked for…",
];

export default function Paywall({ onClose, onReveal, busy }) {
  const [step, setStep] = useState("form"); // form | processing | approved
  const [messageIndex, setMessageIndex] = useState(0);
  const [last4, setLast4] = useState("");

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && step !== "processing") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, step]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (step !== "processing") return undefined;
    let index = 0;
    const timer = setInterval(() => {
      index += 1;
      if (index >= PROCESSING_MESSAGES.length) {
        clearInterval(timer);
        setStep("approved");
      } else {
        setMessageIndex(index);
      }
    }, 750);
    return () => clearInterval(timer);
  }, [step]);

  const handleApproved = (digits) => {
    // Only the last four digits are kept, and only for the receipt screen.
    setLast4(digits.slice(-4));
    setMessageIndex(0);
    setStep("processing");
  };

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && step !== "processing") onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-title"
      >
        <button
          type="button"
          className="modal-close"
          aria-label="Close checkout"
          onClick={onClose}
          disabled={step === "processing"}
        >
          ✕
        </button>

        {step === "form" ? (
          <>
            <div className="modal-head">
              <span className="modal-lock" aria-hidden="true">
                🔒
              </span>
              <div>
                <h2 id="paywall-title">Secure Checkout™</h2>
                <p className="modal-sub">
                  Enter a <strong>fake</strong> card to unlock your answer
                </p>
              </div>
            </div>

            <FakeCardForm onApproved={handleApproved} busy={busy} />
          </>
        ) : null}

        {step === "processing" ? (
          <div className="modal-body processing" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <h2 id="paywall-title">Processing fake payment</h2>
            <p className="modal-sub">{PROCESSING_MESSAGES[messageIndex]}</p>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${((messageIndex + 1) / PROCESSING_MESSAGES.length) * 100}%` }} />
            </div>
          </div>
        ) : null}

        {step === "approved" ? (
          <div className="modal-body" aria-live="polite">
            <span className="approved-mark" aria-hidden="true">
              ✓
            </span>
            <h2 id="paywall-title">Payment approved</h2>
            <p className="modal-sub">
              $0.00 charged to <span className="masked-pan">•••• {last4 || "4242"}</span>
            </p>
            <p className="modal-note">
              That card is not real, the amount is not real, and the number you typed never left
              this tab. Your answer, however, is very real.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn primary"
                onClick={() => onReveal("card")}
                disabled={busy}
                autoFocus
              >
                {busy ? "Unlocking…" : "Get my answer"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

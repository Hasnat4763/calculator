import { useCallback, useState } from "react";
import Calculator from "./components/Calculator.jsx";
import Paywall from "./components/Paywall.jsx";
import Receipt from "./components/Receipt.jsx";
import { calculate, unlock } from "./api.js";

const ALLOWED_INPUT = /^[0-9+\-*/().% ]*$/;

export default function App() {
  const [expression, setExpression] = useState("");
  const [status, setStatus] = useState("idle"); // idle | submitting | locked | revealing | revealed
  const [answer, setAnswer] = useState(null);
  const [reveal, setReveal] = useState(null);
  const [error, setError] = useState(null);
  const [paywallOpen, setPaywallOpen] = useState(false);

  const resetAnswer = useCallback(() => {
    setAnswer(null);
    setReveal(null);
    setError(null);
    setStatus("idle");
  }, []);

  const updateExpression = useCallback(
    (next) => {
      if (status === "submitting" || status === "revealing") return;
      if (!ALLOWED_INPUT.test(next)) return;
      setExpression(next);
      if (status === "locked" || status === "revealed") {
        resetAnswer();
      } else if (error) {
        setError(null);
      }
    },
    [status, error, resetAnswer]
  );

  const handleKey = useCallback(
    (key) => {
      if (key === "clear") {
        setExpression("");
        resetAnswer();
        return;
      }
      if (key === "back") {
        updateExpression(expression.slice(0, -1));
        return;
      }
      updateExpression(expression + key);
    },
    [expression, updateExpression, resetAnswer]
  );

  const handleEquals = useCallback(async () => {
    if (status === "submitting" || status === "revealing") return;
    if (!expression.trim()) {
      setError("Type something first. Even a paywall needs a number.");
      return;
    }

    setStatus("submitting");
    setError(null);
    setReveal(null);

    try {
      const data = await calculate(expression);
      setAnswer(data);
      setStatus("locked");
      setPaywallOpen(true);
    } catch (err) {
      setError(err.message);
      setStatus("idle");
    }
  }, [expression, status]);

  const handleReveal = useCallback(
    async (method) => {
      if (!answer) return;
      setStatus("revealing");
      try {
        const data = await unlock(answer.answer_id, method);
        setReveal(data);
        setStatus("revealed");
        setPaywallOpen(false);
      } catch (err) {
        setError(err.message);
        setStatus("locked");
        setPaywallOpen(false);
      }
    },
    [answer]
  );

  const dismissPaywall = useCallback(() => {
    setPaywallOpen(false);
  }, []);

  const startOver = useCallback(() => {
    setExpression("");
    resetAnswer();
  }, [resetAnswer]);

  return (
    <main className="shell">
      <header className="masthead">
        <div className="brand">
          Meme Calculator<span className="tm">™</span>
          <span className="brand-sub">Premium</span>
        </div>
        <span className="badge">0% useful</span>
      </header>

      <section className="calculator" aria-label="Calculator">
        <div className="screen">
          <label className="screen-label" htmlFor="expression">
            Expression
          </label>
          <input
            id="expression"
            className="expression"
            value={expression}
            inputMode="text"
            autoComplete="off"
            spellCheck="false"
            placeholder="0"
            readOnly={status === "submitting" || status === "revealing"}
            onChange={(event) => updateExpression(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleEquals();
              }
              if (event.key === "Escape") resetAnswer();
            }}
          />

          <div className="result-row">
            {status === "locked" ? (
              <span className="result-blurred" aria-hidden="true">
                {"8".repeat(Math.min(answer?.digits ?? 3, 9))}
              </span>
            ) : null}
            {status === "revealed" ? (
              <span className="result-value">{reveal.result}</span>
            ) : null}
            {status === "idle" ? <span className="result-ghost">= ?</span> : null}
            {status === "submitting" ? <span className="result-ghost">computing…</span> : null}
            {status === "revealing" ? <span className="result-ghost">unlocking…</span> : null}
            {status === "locked" ? (
              <span className="result-lock" role="status">
                🔒 Locked
              </span>
            ) : null}
          </div>
        </div>

        {status === "locked" ? (
          <div className="panel">
            <p className="panel-kicker">Answer is ready</p>
            <p className="panel-text">{answer?.teaser}</p>
            <button className="btn primary" onClick={() => setPaywallOpen(true)}>
              Enter a fake card to view
            </button>
            <p className="panel-fineprint">
              Only fake numbers get in: 4242 4242 4242 4242, or anything that fails the card
              checksum. Real cards are refused on principle.
            </p>
          </div>
        ) : null}

        {status === "revealed" ? (
          <div className="panel">
            <p className="panel-kicker">Unlocked with fake money</p>
            <p className="panel-joke">{reveal.joke}</p>
            {reveal.receipt ? <Receipt receipt={reveal.receipt} /> : null}
            <button className="btn ghost" onClick={startOver}>
              New calculation
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="panel panel-error" role="alert">
            <p className="panel-text">{error}</p>
          </div>
        ) : null}

        <Calculator
          onKey={handleKey}
          onEquals={handleEquals}
          disabled={status === "submitting" || status === "revealing"}
        />
      </section>

      <footer className="footer">
        <p>
          This calculator accepts fake card numbers only, checks them in the browser, and never
          sends or stores them. If a site that looks like this asks for a real card number, close
          the tab.
        </p>
      </footer>

      {paywallOpen && answer ? (
        <Paywall
          onClose={dismissPaywall}
          onReveal={handleReveal}
          busy={status === "revealing"}
        />
      ) : null}
    </main>
  );
}

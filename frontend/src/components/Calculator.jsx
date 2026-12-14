const KEYS = [
  { label: "C", value: "clear", kind: "fn", aria: "Clear" },
  { label: "(", value: "(", kind: "fn", aria: "Open bracket" },
  { label: ")", value: ")", kind: "fn", aria: "Close bracket" },
  { label: "⌫", value: "back", kind: "fn", aria: "Backspace" },
  { label: "7", value: "7" },
  { label: "8", value: "8" },
  { label: "9", value: "9" },
  { label: "÷", value: "/", kind: "op", aria: "Divide" },
  { label: "4", value: "4" },
  { label: "5", value: "5" },
  { label: "6", value: "6" },
  { label: "×", value: "*", kind: "op", aria: "Multiply" },
  { label: "1", value: "1" },
  { label: "2", value: "2" },
  { label: "3", value: "3" },
  { label: "−", value: "-", kind: "op", aria: "Subtract" },
  { label: "0", value: "0" },
  { label: ".", value: "." },
  { label: "+", value: "+", kind: "op", aria: "Add" },
  { label: "=", value: "equals", kind: "eq", aria: "Equals" },
];

export default function Calculator({ onKey, onEquals, disabled }) {
  return (
    <div className="keypad" role="group" aria-label="Keypad">
      {KEYS.map((key) => {
        const isEquals = key.value === "equals";
        return (
          <button
            key={key.value}
            type="button"
            className={`key ${key.kind ?? "num"}`}
            aria-label={key.aria ?? key.label}
            disabled={disabled}
            onClick={() => (isEquals ? onEquals() : onKey(key.value))}
          >
            {key.label}
          </button>
        );
      })}
    </div>
  );
}

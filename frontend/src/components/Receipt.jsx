export default function Receipt({ receipt }) {
  return (
    <div className="receipt">
      <div className="receipt-head">
        <span>Receipt</span>
        <span className="receipt-code">#GAG-4021</span>
      </div>
      <ul className="receipt-lines">
        {receipt.lines.map((line) => (
          <li key={line.label}>
            <span>{line.label}</span>
            <span className={line.amount.startsWith("−") ? "receipt-credit" : undefined}>
              {line.amount}
            </span>
          </li>
        ))}
      </ul>
      <div className="receipt-total">
        <span>Total charged</span>
        <span>{receipt.total}</span>
      </div>
      <p className="receipt-note">{receipt.note}</p>
    </div>
  );
}

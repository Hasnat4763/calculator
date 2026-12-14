"""Meme Calculator API.

The maths is real. The paywall is not.

The answer is evaluated here and then withheld from the client until the user
"pays" through a checkout flow that deliberately has no card fields. No payment
data is collected, transmitted, or stored anywhere in this app.
"""

from __future__ import annotations

import ast
import operator
import os
import random
import secrets
import time

from flask import Flask, jsonify, request, send_from_directory

app = Flask(__name__)

# ---------------------------------------------------------------------------
# Safe arithmetic evaluation
# ---------------------------------------------------------------------------

_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}
_UNARY_OPS = {ast.UAdd: operator.pos, ast.USub: operator.neg}

MAX_EXPRESSION_LENGTH = 120
MAX_ABS_RESULT = 10**100
MAX_EXPONENT = 64


class MathError(ValueError):
    """Raised when the expression is not something we are willing to compute."""


def _eval_node(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_node(node.body)

    if isinstance(node, ast.Constant):
        # bool is a subclass of int, so it has to be excluded explicitly.
        if isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
            return node.value
        raise MathError("Only plain numbers are allowed in here.")

    if isinstance(node, ast.BinOp):
        op = _BIN_OPS.get(type(node.op))
        if op is None:
            raise MathError("That operator is not invited to this calculator.")
        left = _eval_node(node.left)
        right = _eval_node(node.right)
        if op is operator.pow and abs(right) > MAX_EXPONENT:
            raise MathError("No. We are not computing that.")
        if op in (operator.truediv, operator.mod) and right == 0:
            raise MathError("Division by zero. Even the meme calculator has standards.")
        return op(left, right)

    if isinstance(node, ast.UnaryOp):
        op = _UNARY_OPS.get(type(node.op))
        if op is None:
            raise MathError("Unsupported unary operator.")
        return op(_eval_node(node.operand))

    raise MathError("Unsupported expression. Try numbers and + - * / ( ).")


def safe_eval(expression: str) -> float:
    if not expression or not expression.strip():
        raise MathError("An empty expression is technically correct. Try again.")
    if len(expression) > MAX_EXPRESSION_LENGTH:
        raise MathError("That expression is longer than my attention span.")

    normalised = (
        expression.replace("x", "*")
        .replace("X", "*")
        .replace("×", "*")
        .replace("÷", "/")
        .replace("−", "-")
        .replace(",", "")
    )

    try:
        tree = ast.parse(normalised, mode="eval")
    except SyntaxError as exc:
        raise MathError("That is not maths. That is a cry for help.") from exc

    value = _eval_node(tree)

    if isinstance(value, complex) or value != value:  # NaN check
        raise MathError("The answer is imaginary, much like your finances.")
    if abs(value) > MAX_ABS_RESULT:
        raise MathError("The answer is too big. Try smaller dreams.")
    return value


def format_number(value: float) -> str:
    if float(value).is_integer() and abs(value) < 1e16:
        return str(int(value))
    return f"{value:.10g}"


# ---------------------------------------------------------------------------
# Withheld answers
# ---------------------------------------------------------------------------

_PENDING_TTL_SECONDS = 10 * 60
_PENDING_MAX_ENTRIES = 500
_pending: dict[str, dict] = {}


def _prune_pending() -> None:
    now = time.time()
    expired = [key for key, item in _pending.items() if now - item["created"] > _PENDING_TTL_SECONDS]
    for key in expired:
        _pending.pop(key, None)
    while len(_pending) > _PENDING_MAX_ENTRIES:
        oldest = min(_pending, key=lambda key: _pending[key]["created"])
        _pending.pop(oldest, None)


# ---------------------------------------------------------------------------
# Comedy
# ---------------------------------------------------------------------------

TEASERS = [
    "Answer located. Access requires one card that does not exist.",
    "We have your answer right here. We are just choosing not to show you.",
    "Your result is ready and mildly disappointing. Unlock to confirm.",
    "One answer, freshly computed, currently behind a paywall for no reason.",
]

CARD_JOKES = [
    "Fake card approved. Real card refused. This is the only checkout on the internet that works that way.",
    "Charged $0.00 to a card that does not exist. Your bank is confused but supportive.",
    "Your card was accepted precisely because it failed the checksum. That is the entire point.",
    "Transaction complete. The number you typed stayed in your browser and is already forgotten.",
    "Payment processed by a calculator. The receipt is decorative, the ethics are intact.",
    "Receipt emailed to nobody. Confirmation code: NEVER-TYPE-A-REAL-CARD.",
]

SKIP_JOKES = [
    "Free tier activated. Answer unlocked anyway, because the paywall was never real.",
    "You saw through the scam. Correct response. Here is your answer.",
    "No card, no problem. That is how it should work everywhere.",
    "Skipped payment. The business model is in shambles. The answer is yours.",
    "You did not pay. You did not need to. Nobody ever did.",
]

RECEIPT_LINES = [
    ("Premium Answer™ (1 unit)", "$9.99"),
    ("Convenience fee", "$4.50"),
    ("Fake card processing", "$0.00"),
    ("Storing your card details", "$0.00"),
    ("Ethics surcharge", "−$14.49"),
]


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.post("/api/calculate")
def calculate():
    payload = request.get_json(silent=True) or {}
    expression = payload.get("expression", "")

    if not isinstance(expression, str):
        return jsonify(error="Expression must be text."), 400

    try:
        value = safe_eval(expression)
    except MathError as exc:
        return jsonify(error=str(exc)), 400
    except (OverflowError, ZeroDivisionError, ValueError):
        return jsonify(error="That broke the calculator. Impressive."), 400

    _prune_pending()
    answer_id = secrets.token_urlsafe(12)
    _pending[answer_id] = {
        "value": value,
        "expression": expression.strip(),
        "created": time.time(),
    }

    return jsonify(
        answer_id=answer_id,
        expression=expression.strip(),
        locked=True,
        teaser=random.choice(TEASERS),
        digits=len(format_number(value)),
    )


@app.post("/api/unlock")
def unlock():
    payload = request.get_json(silent=True) or {}
    answer_id = payload.get("answer_id", "")
    method = payload.get("method", "card")

    item = _pending.get(answer_id)
    if item is None or time.time() - item["created"] > _PENDING_TTL_SECONDS:
        _pending.pop(answer_id, None)
        return jsonify(error="That answer expired. Unlike your debt."), 404

    _pending.pop(answer_id, None)

    is_skip = method == "skip"
    joke = random.choice(SKIP_JOKES if is_skip else CARD_JOKES)

    return jsonify(
        result=format_number(item["value"]),
        expression=item["expression"],
        joke=joke,
        method="skip" if is_skip else "card",
        receipt=None
        if is_skip
        else {
            "total": "$0.00",
            "lines": [{"label": label, "amount": amount} for label, amount in RECEIPT_LINES],
            "note": "No card details were transmitted or stored. The number never left your browser.",
        },
    )


@app.get("/api/health")
def health():
    return jsonify(ok=True, withheld=len(_pending))


# ---------------------------------------------------------------------------
# Static frontend (production build)
# ---------------------------------------------------------------------------

_DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist")


@app.get("/")
@app.get("/<path:path>")
def serve_frontend(path: str = ""):
    if not os.path.isdir(_DIST):
        return (
            jsonify(
                hint="Frontend not built. Run `npm install && npm run build` in frontend/, "
                "or use `npm run dev` for the dev server on http://localhost:5173."
            ),
            200,
        )
    if path and os.path.isfile(os.path.join(_DIST, path)):
        return send_from_directory(_DIST, path)
    return send_from_directory(_DIST, "index.html")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5001"))
    app.run(host="127.0.0.1", port=port, debug=True)

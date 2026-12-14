const JSON_HEADERS = { "Content-Type": "application/json" };

async function request(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new Error(payload.error || "The calculator fainted. Try again.");
  }
  return payload;
}

export function calculate(expression) {
  return request("/api/calculate", { expression });
}

export function unlock(answerId, method) {
  return request("/api/unlock", { answer_id: answerId, method });
}

export async function apiRequest(path, { signal, headers, ...init } = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    signal,
    headers: {
      "Content-Type": "application/json",
      ...headers
    },
    ...init
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || `Request failed: ${response.status}`);
  }

  return payload;
}

export function apiGet(path, options) {
  return apiRequest(path, {
    method: "GET",
    ...options
  });
}

export function apiPost(path, body, options) {
  return apiRequest(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
    ...options
  });
}

export function apiPut(path, body, options) {
  return apiRequest(path, {
    method: "PUT",
    body: body === undefined ? undefined : JSON.stringify(body),
    ...options
  });
}

export async function getPrinters() {
  return apiGet("/api/printers");
}

export async function refreshPrinters() {
  return apiPost("/api/printers/refresh");
}

export async function sendTestMessage(wxid, content, accountWxid) {
  return apiPost("/api/test/send-text", { wxid, msg: content, accountWxid });
}

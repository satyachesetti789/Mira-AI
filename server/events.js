// Multi-tenant Server-Sent Events (SSE) broadcaster
// "agency" subscribers receive all events; "client:<id>" subscribers receive only their tenant's events.

const agencyClients = new Set();
const tenantClients = new Map(); // clientId -> Set<res>

export function subscribeEvents(res, { isAdmin, clientId }) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`);

  if (isAdmin && !clientId) {
    agencyClients.add(res);
  } else if (clientId) {
    const key = String(clientId);
    if (!tenantClients.has(key)) tenantClients.set(key, new Set());
    tenantClients.get(key).add(res);
  }

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  res.on("close", () => {
    clearInterval(heartbeat);
    agencyClients.delete(res);
    if (clientId) {
      const set = tenantClients.get(String(clientId));
      if (set) {
        set.delete(res);
        if (set.size === 0) tenantClients.delete(String(clientId));
      }
    }
  });
}

export function emitEvent(clientId, event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify({ clientId, ...data, ts: Date.now() })}\n\n`;
  for (const res of agencyClients) {
    try {
      res.write(payload);
    } catch {
      agencyClients.delete(res);
    }
  }
  if (clientId) {
    const set = tenantClients.get(String(clientId));
    if (set) {
      for (const res of set) {
        try {
          res.write(payload);
        } catch {
          set.delete(res);
        }
      }
    }
  }
}

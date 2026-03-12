import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

import { WebSocketServer } from "ws";

import { CloudRelayClient } from "../src/cloud/CloudRelayClient.js";

function createLogger() {
  const logger = {
    child() {
      return logger;
    },
    debug() {},
    info() {},
    warn() {},
    error() {}
  };

  return logger;
}

async function waitFor(predicate, { timeoutMs = 2000, intervalMs = 20, message = "condition not met" } = {}) {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    if (await predicate()) {
      return;
    }

    await delay(intervalMs);
  }

  throw new Error(message);
}

test("CloudRelayClient clears dedupe cache after reconnect so identical status snapshots can resend", async () => {
  const server = new WebSocketServer({ port: 0 });
  const port = server.address().port;
  const connections = [];

  server.on("connection", (socket) => {
    const entry = {
      socket,
      messages: []
    };
    connections.push(entry);

    socket.on("message", (buffer) => {
      entry.messages.push(JSON.parse(buffer.toString("utf8")));
    });
  });

  const client = new CloudRelayClient(
    {
      url: `ws://127.0.0.1:${port}`,
      authToken: "token-for-test",
      bridgeId: "bridge-test",
      reconnectBaseMs: 25,
      reconnectMaxMs: 50,
      queueLimit: 10,
      pingIntervalMs: 10_000,
      maxRequestsPerWindow: 100,
      rateLimitWindowMs: 1000,
      messageCacheTtlMs: 60_000,
      messageCacheMaxSize: 100
    },
    createLogger()
  );

  try {
    await client.start();

    await waitFor(
      () => connections.length === 1 && connections[0].messages.some((message) => message.op === "hello"),
      { message: "initial hello was not sent" }
    );

    client.sendStatus("group_directory_snapshot", { groups: 2, updatedAt: "2026-03-10T00:00:00.000Z" });

    await waitFor(
      () => connections[0].messages.some((message) => message.op === "status" && message.status === "group_directory_snapshot"),
      { message: "first status snapshot was not sent" }
    );

    connections[0].socket.close(4000, "test reconnect");

    await waitFor(
      () => connections.length >= 2 && connections[1].messages.some((message) => message.op === "hello"),
      { timeoutMs: 4000, message: "client did not reconnect" }
    );

    client.sendStatus("group_directory_snapshot", { groups: 2, updatedAt: "2026-03-10T00:00:00.000Z" });

    await waitFor(
      () => connections[1].messages.some((message) => message.op === "status" && message.status === "group_directory_snapshot"),
      { message: "dedupe cache prevented status resend after reconnect" }
    );

    assert.equal(
      connections[1].messages.filter((message) => message.op === "status" && message.status === "group_directory_snapshot").length,
      1
    );
  } finally {
    await client.stop();
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  }
});

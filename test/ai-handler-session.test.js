import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";

import { AIHandler } from "../src/message/ai-handler.js";
import SessionManager, { SessionState } from "../src/message/session-manager.js";

function createCommandRegistry() {
  const command = { id: "send-text", name: "send_text" };

  return {
    findByName(name) {
      return name === command.name ? command : null;
    },
    validateParams(targetCommand, params = {}) {
      assert.equal(targetCommand.id, command.id);

      const validated = {};
      if (typeof params.text === "string" && params.text.trim()) {
        validated.text = params.text.trim();
      }
      if (typeof params.receiver === "string" && params.receiver.trim()) {
        validated.receiver = params.receiver.trim();
      }

      const missing = [];
      if (!validated.text) missing.push({ name: "text" });
      if (!validated.receiver) missing.push({ name: "receiver" });

      return {
        valid: missing.length === 0,
        validated,
        missing
      };
    },
    getMissingParamPrompt(missing) {
      return `Missing: ${missing.map((item) => item.name).join(", ")}`;
    },
    generateSystemPrompt() {
      return "Command list";
    },
    async execute(name, params) {
      return {
        success: true,
        message: `Executed ${name} for ${params.receiver}`,
        data: params
      };
    }
  };
}

test("AI waiting_params sessions keep command state and can resume", async () => {
  const storagePath = await fs.mkdtemp(path.join(os.tmpdir(), "tj-ai-session-"));
  const sessionManager = new SessionManager({
    storagePath,
    logger: {
      debug() {},
      info() {},
      error() {}
    }
  });
  await sessionManager.initialize();

  const handler = new AIHandler({
    sessionManager,
    commandRegistry: createCommandRegistry(),
    logger: {
      debug() {},
      info() {},
      error() {}
    }
  });

  const chatResponses = [
    {
      success: true,
      content: JSON.stringify({
        command: "send_text",
        params: {
          text: "你好"
        }
      })
    },
    {
      success: true,
      content: JSON.stringify({
        receiver: "filehelper"
      })
    }
  ];

  handler.chat = async () => {
    const next = chatResponses.shift();
    assert.ok(next, "unexpected extra AI invocation");
    return next;
  };

  const first = await handler.processMessage("user-1", "personal_wechat", "帮我发一条你好");
  assert.equal(first.needMoreInfo, true);
  assert.equal(first.command, "send_text");
  assert.deepEqual(first.missingParams, ["receiver"]);

  const waitingSession = sessionManager.getActiveSession("user-1", "personal_wechat");
  assert.ok(waitingSession);
  assert.equal(waitingSession.state, SessionState.WAITING_PARAMS);
  assert.equal(waitingSession.command, "send_text");
  assert.deepEqual(waitingSession.params, { text: "你好" });

  const sessionFile = path.join(storagePath, `${waitingSession.id}.json`);
  const persistedSession = JSON.parse(await fs.readFile(sessionFile, "utf8"));
  assert.equal(persistedSession.command, "send_text");
  assert.deepEqual(persistedSession.missingParams, [{ name: "receiver" }]);

  const second = await handler.processParamInput("user-1", "personal_wechat", "发给 filehelper");
  assert.equal(second.success, true);
  assert.equal(second.executed, true);
  assert.equal(second.command, "send_text");
  assert.equal(second.execResult.success, true);

  const completedSession = sessionManager.getSession(waitingSession.id);
  assert.ok(completedSession);
  assert.equal(completedSession.state, SessionState.COMPLETED);
  assert.equal(completedSession.command, "send_text");
  assert.deepEqual(completedSession.result.data, {
    text: "你好",
    receiver: "filehelper"
  });

  await fs.rm(storagePath, { recursive: true, force: true });
});

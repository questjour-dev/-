import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";

import { GroupDirectory } from "../src/group/GroupDirectory.js";
import { normalizeQianxunEvent } from "../src/protocol/normalize.js";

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

test("GroupDirectory full member refresh removes departed members", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "tj-group-directory-"));
  const cacheFile = path.join(tempDir, "groups.json");
  const aliasFile = path.join(tempDir, "aliases.json");
  const directory = new GroupDirectory(
    {
      cacheFile,
      aliasFile,
      staleMs: 60_000
    },
    createLogger()
  );

  try {
    await directory.initialize();
    directory.recordGroupInfo("room-1", "测试群", "acct-1");
    directory.recordMember("room-1", "wxid-old", "旧成员");
    directory.recordMember("room-1", "wxid-keep", "保留成员");

    const qianxun = {
      getPrimaryAccountWxid() {
        return "acct-1";
      },
      async callApi(command, payload) {
        if (command === "getMemberList") {
          assert.equal(payload.wxid, "room-1");
          return {
            result: [
              { wxid: "wxid-keep", groupNick: "保留成员" },
              { wxid: "wxid-new", groupNick: "新成员" }
            ]
          };
        }

        if (command === "queryObj" && payload.wxid === "room-1") {
          return {
            result: {
              avatarMinUrl: "https://example.com/group.png",
              avatarMaxUrl: "https://example.com/group-max.png"
            }
          };
        }

        if (command === "queryObj") {
          return {
            result: {
              nick: `昵称-${payload.wxid}`,
              avatarMinUrl: "",
              avatarMaxUrl: ""
            }
          };
        }

        throw new Error(`Unexpected command: ${command}`);
      }
    };

    await directory.refreshGroupMembers("room-1", qianxun, { force: true });

    const snapshot = directory.getSnapshot();
    const [group] = snapshot.groups;
    assert.ok(group);
    assert.equal(group.groupWxid, "room-1");
    assert.deepEqual(
      group.members.map((member) => member.wxid).sort(),
      ["wxid-keep", "wxid-new"]
    );
    assert.equal(group.memberCount, 2);
    assert.equal(group.avatarMinUrl, "https://example.com/group.png");
  } finally {
    await directory.flush();
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test("normalizeQianxunEvent keeps changeType and maps group recvMsg fields", async () => {
  const groupDirectory = {
    async ensureMemberName() {},
    getGroupName(groupWxid) {
      return groupWxid === "room-1" ? "测试群" : groupWxid;
    },
    resolveDisplayName(groupWxid, memberWxid) {
      return `${groupWxid}:${memberWxid}`;
    },
    resolveMentionList(groupWxid, memberWxidList) {
      return memberWxidList.map((memberWxid) => ({
        memberWxid,
        displayName: `${groupWxid}:${memberWxid}`
      }));
    },
    isGroupStale() {
      return false;
    },
    async refreshGroupMembers() {}
  };

  const memberChange = await normalizeQianxunEvent(
    {
      type: "groupMemberChanges",
      wxid: "acct-1",
      data: {
        fromWxid: "room-1",
        finalFromWxid: "member-1",
        changeType: "joined",
        eventType: "left"
      }
    },
    groupDirectory,
    {}
  );

  assert.equal(memberChange.eventType, "wechat.group_member_changed");
  assert.equal(memberChange.payload.changeType, "joined");
  assert.equal(memberChange.payload.groupWxid, "room-1");
  assert.equal(memberChange.payload.memberWxid, "member-1");

  const messageEvent = await normalizeQianxunEvent(
    {
      type: "recvMsg",
      wxid: "acct-1",
      data: {
        fromType: 2,
        fromWxid: "room-1",
        finalFromWxid: "member-1",
        atWxidList: ["member-2"],
        msgType: 1,
        msgSource: 0,
        msgId: "msg-1",
        sendId: "send-1",
        msg: "hello group",
        signature: "sig-1",
        membercount: 12,
        timeStamp: "2026-03-10T10:00:00.000Z"
      }
    },
    groupDirectory,
    {}
  );

  assert.equal(messageEvent.eventType, "wechat.group_message");
  assert.equal(messageEvent.payload.accountWxid, "acct-1");
  assert.equal(messageEvent.payload.groupWxid, "room-1");
  assert.equal(messageEvent.payload.groupName, "测试群");
  assert.equal(messageEvent.payload.senderWxid, "member-1");
  assert.equal(messageEvent.payload.senderName, "room-1:member-1");
  assert.equal(messageEvent.payload.messageId, "msg-1");
  assert.equal(messageEvent.payload.content, "hello group");
  assert.deepEqual(messageEvent.payload.mentionedUsers, [
    {
      memberWxid: "member-2",
      displayName: "room-1:member-2"
    }
  ]);
});

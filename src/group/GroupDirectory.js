import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function emptyCache() {
  return {
    updatedAt: null,
    groups: {}
  };
}

function emptyAliases() {
  return {
    global: {},
    groups: {}
  };
}

function normalizeName(name, fallback) {
  const value = typeof name === "string" ? name.trim() : "";
  return value || fallback;
}

function normalizeUrl(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function runWithConcurrency(items, limit, worker) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      await worker(item);
    }
  });

  await Promise.allSettled(workers);
}

export class GroupDirectory {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger.child({ component: "group-directory" });
    this.cache = emptyCache();
    this.aliases = emptyAliases();
    this.saveTimer = null;
  }

  async initialize() {
    await mkdir(path.dirname(this.config.cacheFile), { recursive: true });
    await mkdir(path.dirname(this.config.aliasFile), { recursive: true });
    this.cache = await this.readJsonOrDefault(this.config.cacheFile, emptyCache());
    this.aliases = await this.readJsonOrDefault(this.config.aliasFile, emptyAliases());
  }

  async readJsonOrDefault(filePath, fallbackValue) {
    try {
      const content = await readFile(filePath, "utf8");
      return JSON.parse(content);
    } catch (error) {
      if (error.code === "ENOENT") {
        await writeFile(filePath, JSON.stringify(fallbackValue, null, 2), "utf8");
        return fallbackValue;
      }

      this.logger.warn("Failed to read JSON file, falling back to default", {
        filePath,
        error: error.message
      });
      return fallbackValue;
    }
  }

  getGroup(groupWxid) {
    if (!this.cache.groups[groupWxid]) {
      this.cache.groups[groupWxid] = {
        groupWxid,
        accountWxid: "",
        groupName: "",
        updatedAt: null,
        members: {}
      };
    }

    return this.cache.groups[groupWxid];
  }

  getGroupName(groupWxid) {
    return this.getGroup(groupWxid).groupName || groupWxid;
  }

  getAlias(groupWxid, memberWxid) {
    return (
      this.aliases?.groups?.[groupWxid]?.[memberWxid] ||
      this.aliases?.global?.[memberWxid] ||
      ""
    );
  }

  resolveDisplayName(groupWxid, memberWxid) {
    if (!memberWxid) {
      return "";
    }

    const alias = this.getAlias(groupWxid, memberWxid);
    if (alias) {
      return alias;
    }

    const group = this.getGroup(groupWxid);
    const member = group.members[memberWxid];
    if (member?.groupNick) {
      return member.groupNick;
    }

    return memberWxid;
  }

  resolveMentionList(groupWxid, memberWxidList = []) {
    return memberWxidList.map((memberWxid) => ({
      memberWxid,
      displayName: this.resolveDisplayName(groupWxid, memberWxid)
    }));
  }

  isGroupStale(groupWxid) {
    const updatedAt = this.getGroup(groupWxid).updatedAt;
    if (!updatedAt) {
      return true;
    }

    return Date.now() - Date.parse(updatedAt) > this.config.staleMs;
  }

  recordGroupInfo(groupWxid, groupName, accountWxid = "", details = {}) {
    const group = this.getGroup(groupWxid);
    if (accountWxid) {
      group.accountWxid = accountWxid;
    }
    group.groupName = normalizeName(groupName, group.groupName || groupWxid);
    group.avatarMinUrl = normalizeUrl(details.avatarMinUrl || group.avatarMinUrl || "");
    group.avatarMaxUrl = normalizeUrl(details.avatarMaxUrl || group.avatarMaxUrl || "");
    this.cache.updatedAt = new Date().toISOString();
    this.scheduleSave();
  }

  recordMember(groupWxid, memberWxid, groupNick, details = {}) {
    const group = this.getGroup(groupWxid);
    const previous = group.members[memberWxid] || {};
    group.members[memberWxid] = {
      ...previous,
      wxid: memberWxid,
      groupNick: normalizeName(groupNick, memberWxid),
      profileNick: normalizeName(details.profileNick, previous.profileNick || ""),
      avatarMinUrl: normalizeUrl(details.avatarMinUrl || previous.avatarMinUrl),
      avatarMaxUrl: normalizeUrl(details.avatarMaxUrl || previous.avatarMaxUrl),
      updatedAt: new Date().toISOString()
    };
    group.updatedAt = new Date().toISOString();
    this.cache.updatedAt = new Date().toISOString();
    this.scheduleSave();
    return group.members[memberWxid];
  }

  async enrichMemberProfile(groupWxid, memberWxid, qianxun, { accountWxid = "", force = false } = {}) {
    const group = this.getGroup(groupWxid);
    const existing = group.members[memberWxid];
    if (!existing) {
      return null;
    }

    if (!force && (existing.avatarMinUrl || existing.avatarMaxUrl)) {
      return existing;
    }

    const effectiveAccountWxid =
      accountWxid || group.accountWxid || qianxun.getPrimaryAccountWxid?.() || "";

    for (const queryType of ["2", "1"]) {
      try {
        const response = await qianxun.callApi(
          "queryObj",
          {
            wxid: memberWxid,
            type: queryType
          },
          {
            accountWxid: effectiveAccountWxid
          }
        );

        const result = response?.result || {};
        const nextMember = this.recordMember(groupWxid, memberWxid, existing.groupNick || memberWxid, {
          profileNick: result.nick || result.remark || existing.profileNick || "",
          avatarMinUrl: result.avatarMinUrl || "",
          avatarMaxUrl: result.avatarMaxUrl || ""
        });

        if (nextMember.avatarMinUrl || nextMember.avatarMaxUrl) {
          return nextMember;
        }
      } catch (error) {
        this.logger.warn("Failed to fetch member avatar profile", {
          groupWxid,
          memberWxid,
          queryType,
          error: error.message
        });
      }
    }

    return existing;
  }

  async refreshGroupList(qianxun, { force = false, accountWxid = "" } = {}) {
    const activeAccountWxid = accountWxid || qianxun.getPrimaryAccountWxid?.() || "";
    const response = await qianxun.callApi(
      "getGroupList",
      {
        type: force ? "2" : "1"
      },
      {
        accountWxid: activeAccountWxid
      }
    );

    if (!Array.isArray(response.result)) {
      return [];
    }

    if (force && activeAccountWxid) {
      const returnedWxids = new Set(response.result.map((item) => item?.wxid).filter(Boolean));
      let removed = 0;
      for (const groupWxid of Object.keys(this.cache.groups)) {
        const group = this.cache.groups[groupWxid];
        if (group.accountWxid === activeAccountWxid && !returnedWxids.has(groupWxid)) {
          this.logger.info("Removing group no longer in list", { groupWxid, groupName: group.groupName });
          delete this.cache.groups[groupWxid];
          removed += 1;
        }
      }
      if (removed > 0) {
        this.cache.updatedAt = new Date().toISOString();
        this.scheduleSave();
      }
    }

    for (const item of response.result) {
      if (!item?.wxid) {
        continue;
      }

      this.recordGroupInfo(item.wxid, item.nick || item.remark || item.wxid, activeAccountWxid, {
        avatarMinUrl: item.avatarMinUrl || "",
        avatarMaxUrl: item.avatarMaxUrl || ""
      });
    }

    this.logger.info("Group list refreshed", {
      count: response.result.length,
      force
    });

    return response.result;
  }

  async refreshGroupMembers(groupWxid, qianxun, { force = false, accountWxid = "" } = {}) {
    const activeAccountWxid = accountWxid || qianxun.getPrimaryAccountWxid?.() || "";
    const response = await qianxun.callApi(
      "getMemberList",
      {
        wxid: groupWxid,
        type: force ? "2" : "1",
        getNick: "2"
      },
      {
        accountWxid: activeAccountWxid
      }
    );

    if (!Array.isArray(response.result)) {
      return [];
    }

    const group = this.getGroup(groupWxid);
    if (activeAccountWxid) {
      group.accountWxid = activeAccountWxid;
    }

    try {
      const groupInfoResponse = await qianxun.callApi(
        "queryObj",
        { wxid: groupWxid, type: "4" },
        { accountWxid: activeAccountWxid }
      );
      if (groupInfoResponse?.result) {
        group.avatarMinUrl = normalizeUrl(groupInfoResponse.result.avatarMinUrl || group.avatarMinUrl || "");
        group.avatarMaxUrl = normalizeUrl(groupInfoResponse.result.avatarMaxUrl || group.avatarMaxUrl || "");
        this.logger.debug("Group avatar enriched", { groupWxid, hasAvatar: !!group.avatarMinUrl });
      }
    } catch (error) {
      this.logger.warn("Failed to fetch group avatar", { groupWxid, error: error.message });
    }

    const refreshedAt = new Date().toISOString();
    group.updatedAt = refreshedAt;
    this.cache.updatedAt = refreshedAt;
    const nextMemberWxids = new Set();

    for (const item of response.result) {
      if (!item?.wxid) {
        continue;
      }

      nextMemberWxids.add(item.wxid);
      this.recordMember(groupWxid, item.wxid, item.groupNick || item.wxid, {
        avatarMinUrl: item.avatarMinUrl || item.avatar || "",
        avatarMaxUrl: item.avatarMaxUrl || ""
      });
    }

    let removedMembers = 0;
    for (const memberWxid of Object.keys(group.members)) {
      if (nextMemberWxids.has(memberWxid)) {
        continue;
      }

      delete group.members[memberWxid];
      removedMembers += 1;
    }

    await runWithConcurrency(
      response.result.filter((item) => item?.wxid),
      4,
      async (item) => {
        await this.enrichMemberProfile(groupWxid, item.wxid, qianxun, {
          accountWxid: activeAccountWxid,
          force
        });
      }
    );

    this.scheduleSave();

    this.logger.info("Group members refreshed", {
      groupWxid,
      count: response.result.length,
      removedMembers,
      hasGroupAvatar: !!group.avatarMinUrl,
      force
    });

    return response.result;
  }

  async ensureMemberName(groupWxid, memberWxid, qianxun) {
    if (!groupWxid || !memberWxid) {
      return memberWxid;
    }

    const alias = this.getAlias(groupWxid, memberWxid);
    if (alias) {
      return alias;
    }

    const group = this.getGroup(groupWxid);
    if (group.members[memberWxid]?.groupNick) {
      return this.resolveDisplayName(groupWxid, memberWxid);
    }

    try {
      const response = await qianxun.callApi("getMemberNick", {
        wxid: groupWxid,
        objWxid: memberWxid
      });

      if (response?.result?.wxid) {
        this.recordMember(groupWxid, response.result.wxid, response.result.groupNick || memberWxid);
      }
    } catch (error) {
      this.logger.warn("Failed to fetch single group nickname", {
        groupWxid,
        memberWxid,
        error: error.message
      });
    }

    return this.resolveDisplayName(groupWxid, memberWxid);
  }

  getAliases() {
    return this.aliases;
  }

  async setAliases(nextAliases) {
    this.aliases = nextAliases && typeof nextAliases === "object" ? nextAliases : emptyAliases();
    await writeFile(this.config.aliasFile, JSON.stringify(this.aliases, null, 2), "utf8");
  }

  getSnapshot() {
    const groups = Object.values(this.cache.groups)
      .map((group) => ({
        accountWxid: group.accountWxid || "",
        groupWxid: group.groupWxid,
        groupName: group.groupName || group.groupWxid,
        avatarMinUrl: group.avatarMinUrl || "",
        avatarMaxUrl: group.avatarMaxUrl || "",
        updatedAt: group.updatedAt,
        memberCount: Object.keys(group.members).length,
        members: Object.values(group.members)
          .sort((left, right) => left.groupNick.localeCompare(right.groupNick, "zh-CN"))
          .map((member) => ({
            wxid: member.wxid,
            groupNick: member.groupNick,
            profileNick: member.profileNick || "",
            alias: this.getAlias(group.groupWxid, member.wxid),
            displayName: this.resolveDisplayName(group.groupWxid, member.wxid),
            avatarMinUrl: member.avatarMinUrl || "",
            avatarMaxUrl: member.avatarMaxUrl || "",
            updatedAt: member.updatedAt
          }))
      }))
      .sort((left, right) => left.groupName.localeCompare(right.groupName, "zh-CN"));

    return {
      updatedAt: this.cache.updatedAt,
      groups,
      aliases: this.aliases
    };
  }

  async flush() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }

    await writeFile(this.config.cacheFile, JSON.stringify(this.cache, null, 2), "utf8");
  }

  scheduleSave() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }

    this.saveTimer = setTimeout(async () => {
      this.saveTimer = null;
      try {
        await writeFile(this.config.cacheFile, JSON.stringify(this.cache, null, 2), "utf8");
      } catch (error) {
        this.logger.error("Failed to persist group directory cache", {
          filePath: this.config.cacheFile,
          error: error.message
        });
      }
    }, 250);
  }
}

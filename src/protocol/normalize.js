export async function normalizeQianxunEvent(event, groupDirectory, qianxun) {
  if (!event || typeof event !== "object") {
    return null;
  }

  if (event.type === "loginSuccess") {
    return {
      eventType: "wechat.login_success",
      payload: {
        accountWxid: event.data?.wxid || event.wxid || null,
        wechatNumber: event.data?.wxNum || "",
        nickname: event.data?.nick || "",
        avatarUrl: event.data?.avatarUrl || "",
        phone: event.data?.phone || "",
        raw: event
      }
    };
  }

  if (event.type === "groupMemberChanges") {
    const groupWxid = event.data?.fromWxid || "";
    const memberWxid = event.data?.finalFromWxid || "";

    if (groupWxid && memberWxid) {
      await groupDirectory.ensureMemberName(groupWxid, memberWxid, qianxun);
    }

    return {
      eventType: "wechat.group_member_changed",
      payload: {
        accountWxid: event.wxid || null,
        groupWxid,
        groupName: groupWxid ? groupDirectory.getGroupName(groupWxid) : "",
        memberWxid,
        memberName: groupWxid && memberWxid ? groupDirectory.resolveDisplayName(groupWxid, memberWxid) : "",
        changeType: event.data?.changeType ?? event.data?.eventType ?? null,
        inviterWxid: event.data?.inviterWxid || "",
        inviterName:
          event.data?.inviterWxid && groupWxid
            ? groupDirectory.resolveDisplayName(groupWxid, event.data.inviterWxid)
            : "",
        raw: event
      }
    };
  }

  if (event.type === "recvMsg") {
    const fromType = Number(event.data?.fromType ?? -1);
    const isGroup = fromType === 2;
    const groupWxid = isGroup ? event.data?.fromWxid || "" : "";
    const senderWxid = isGroup ? event.data?.finalFromWxid || "" : event.data?.fromWxid || "";

    if (isGroup && groupWxid && senderWxid) {
      await groupDirectory.ensureMemberName(groupWxid, senderWxid, qianxun);

      if (groupDirectory.isGroupStale(groupWxid)) {
        void groupDirectory.refreshGroupMembers(groupWxid, qianxun, { force: true });
      }
    }

    return {
      eventType: isGroup ? "wechat.group_message" : "wechat.direct_message",
      payload: {
        accountWxid: event.wxid || null,
        channelType: isGroup ? "group" : "direct",
        groupWxid,
        groupName: groupWxid ? groupDirectory.getGroupName(groupWxid) : "",
        senderWxid,
        senderName:
          isGroup && groupWxid && senderWxid
            ? groupDirectory.resolveDisplayName(groupWxid, senderWxid)
            : senderWxid,
        mentionedUsers:
          isGroup && Array.isArray(event.data?.atWxidList)
            ? groupDirectory.resolveMentionList(groupWxid, event.data.atWxidList)
            : [],
        msgType: Number(event.data?.msgType ?? -1),
        msgSource: Number(event.data?.msgSource ?? -1),
        messageId: String(event.data?.msgId || event.data?.id || event.data?.messageId || "").trim(),
        sendId: event.data?.sendId || "",
        content: event.data?.msg || "",
        signature: event.data?.signature || "",
        memberCount: Number(event.data?.membercount ?? 0),
        receivedAt: event.data?.timeStamp || event.timestamp || "",
        raw: event
      }
    };
  }

  return {
    eventType: `wechat.${String(event.type || "unknown")}`,
    payload: {
      accountWxid: event.wxid || null,
      raw: event
    }
  };
}

/**
 * JD 大件指令注册模块
 * 将京东大件相关业务指令注册到 MessageCenter 的 CommandRegistry 中。
 */

import { JdApiClient, isValidWaybillCode } from "./jd-api-client.js";

/** 取件单状态码映射（get-homepage-pickup-code 接口，QJD/Q 类） */
const PICKUP_STATUS_MAP = {
  10: "已下单",
  20: "已揽收",
  30: "运输中",
  40: "派送中",
  50: "签收完成",
  60: "配送异常",
  70: "已退回",
  80: "退货完成",
  90: "取件完成",
  100: "已取消"
};

/** 配送单状态码映射（get-homepage-waybill-code 接口，JDLD/数字 类） */
const DELIVERY_STATUS_MAP = {
  1: "待配送",
  2: "配送中",
  3: "已妥投",
  4: "配送异常",
  5: "已取消",
  6: "退货中",
  7: "妥投",
  8: "部分妥投",
  9: "拒收"
};

/** 把 API 日期格式化为 YYYY-MM-DD HH:mm:ss */
function fmtDateTime(isoOrStr) {
  if (!isoOrStr) return "";
  const s = String(isoOrStr);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:00`;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 19).replace("T", " ");
  return s.slice(0, 19);
}

/** 是否脱敏手机号（如 176****6743） */
function isMaskedPhone(phone) {
  return typeof phone === "string" && /^\d{3}\*{4}\d{4}$/.test(phone.trim());
}

/**
 * 取件模板（Q / QJD / QJDLD）：🪪核心信息 → 🗺️收货信息 → 📋商品明细 → 📝取件备注 → 🛣️取件链路
 */
function formatPickupDetail(item) {
  const w = item.waybillDetailInfo || {};
  const ci = item.commonInfo?.customerInfo || {};
  const goods = item.goodsInfoList || [];
  const logs = getWaybillLogs(item);

  const statusLabel = PICKUP_STATUS_MAP[w.waybillStatus] || `状态${w.waybillStatus}`;
  const waybillCode = w.waybillCode || item.pickupCode || "";
  const phone = item._resolvedPhone || ci.customerPhone || "";
  const address = ci.detailedAddress || "";
  const totalQty = goods.reduce((sum, g) => sum + (Number(g.quantity) || 1), 0);
  const firstGoodsName = goods[0]?.goodsName
    ? goods[0].goodsName.length > 30 ? goods[0].goodsName.slice(0, 30) + "..." : goods[0].goodsName
    : "";

  const pickupInfo = item.pickupInfo || {};
  const pickupRemark = String(pickupInfo.remark || "").trim();
  const pickupDescription = String(pickupInfo.description || "").trim();
  const pickupNoteLines = [];
  if (pickupDescription) pickupNoteLines.push(pickupDescription);
  if (pickupRemark && pickupRemark !== pickupDescription) pickupNoteLines.push(`备注：${pickupRemark}`);

  const doneLog = logs.find((l) => /妥投|取件完成|签收/.test(String(l.operationType)));
  const appointmentTime = ci.appointmentTime || "";
  const deliveredStr = doneLog ? fmtDateTime(doneLog.operationTime) : "";
  const deliverymanFromList = deliverymanFromLogs(logs);
  const rawNameFromDone =
    doneLog?.operationDescription?.match(/操作人姓名[：:]\s*([^，,\s]+)/)?.[1]?.trim() || "";
  const deliverymanName = rawNameFromDone || deliverymanFromList.name || "";
  const deliverymanPhone =
    doneLog?.operationDescription?.match(/手机号码[：:]\s*(\d+)/)?.[1]?.trim() ||
    deliverymanFromList.phone ||
    "";

  const logisticsStatus = latestLogisticsStatusFromLogs(logs);
  const lines = [];
  lines.push("🪪 核心信息");
  lines.push(`物流状态：${logisticsStatus || "—"}`);
  lines.push(`运单： ${waybillCode}`);
  lines.push("");
  lines.push("🗺️ 收货信息");
  lines.push(`电话： ${phone}`);
  lines.push(`地址： ${address}`);
  lines.push("");
  lines.push("📋 商品明细");
  lines.push(`总件数： ${totalQty} 件`);
  if (firstGoodsName) lines.push(firstGoodsName);
  lines.push("");

  if (pickupNoteLines.length > 0) {
    lines.push("📝 取件备注");
    lines.push(pickupNoteLines.join("\r"));
    lines.push("");
  }

  lines.push("🛣️ 取件链路");
  lines.push(`状态： ${statusLabel}${w.waybillStatus === 90 || w.waybillStatus === 50 ? " (已收货)" : ""}`);
  if (appointmentTime) lines.push(`预约： ${fmtDateTime(appointmentTime) || appointmentTime}`);
  if (deliveredStr) lines.push(`妥投： ${deliveredStr}`);
  if (deliverymanName || deliverymanPhone) {
    lines.push(`师傅： ${deliverymanName}${deliverymanName && deliverymanPhone ? " " : ""}${deliverymanPhone}`);
  }

  return lines.join("\n");
}

/**
 * 从 item 中解析 waybillOperationLogList（兼容不同接口的字段位置）。
 * @param {object} item 运单详情 result[0]
 * @returns {Array}
 */
function getWaybillLogs(item) {
  const list =
    item?.commonInfo?.waybillOperationLogList ||
    item?.waybillOperationLogList ||
    item?.deliveryInfo?.waybillOperationLogList ||
    [];
  return Array.isArray(list) ? list : [];
}

/**
 * 解析 operationTime 为可比较的时间戳（支持 "2026-01-01 09:38:34" 或 ISO 格式）。
 * @param {string} t
 * @returns {number}
 */
function parseLogTime(t) {
  if (!t) return 0;
  const s = String(t).trim();
  const date = new Date(s.replace(/\s+/, "T"));
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

/**
 * 从 waybillOperationLogList 中取「时间最新」一条的 operationType 作为物流状态展示。
 * 接口可能按时间正序或倒序，故按 operationTime 取最新一条，确保显示如「妥投」。
 * @param {Array} logs
 * @returns {string}
 */
function latestLogisticsStatusFromLogs(logs) {
  if (!Array.isArray(logs) || logs.length === 0) return "";
  const withTime = logs.map((l) => ({ ...l, _ts: parseLogTime(l.operationTime) }));
  const latest = withTime.reduce((a, b) => (a._ts >= b._ts ? a : b), withTime[0]);
  return String(latest?.operationType || "").trim();
}

/**
 * 从 waybillOperationLogList 中找「配送员收货」记录，解析操作人姓名与手机号码。
 * operationDescription 示例："操作人编号：20406417，操作人姓名：张忠，手机号码：13976711395"
 * @param {Array} logs
 * @returns {{ name: string, phone: string }}
 */
function deliverymanFromLogs(logs) {
  const empty = { name: "", phone: "" };
  if (!Array.isArray(logs)) return empty;
  const entry = logs.find((l) => /配送员收货/.test(String(l.operationType || "")));
  if (!entry) return empty;
  const desc = String(entry.operationDescription || "");
  const name = desc.match(/操作人姓名[：:]\s*([^，,\s]+)/)?.[1]?.trim() || "";
  const phone =
    desc.match(/手机号码?[：:]\s*(\d{11})/)?.[1]?.trim() ||
    desc.match(/手机号[码]?[：:]\s*(\d+)/)?.[1]?.trim() ||
    "";
  return { name, phone };
}

/**
 * 配送模板（16/12位数字、JDLD、JDAP、JDG）：🪪核心信息 → 🗺️收货信息 → 📋商品明细 → 🛣️配送链路
 */
function formatDeliveryDetail(item) {
  const d = item.deliveryInfo || {};
  const ci = item.commonInfo?.customerInfo || {};
  const goods = item.goodsInfoList || [];
  const logs = getWaybillLogs(item);

  const statusLabel = DELIVERY_STATUS_MAP[d.waybillStatus] || `状态${d.waybillStatus}`;
  const logisticsStatus =
    latestLogisticsStatusFromLogs(logs) || item.propertyMark || statusLabel;
  const waybillCode = item.waybillCode || "";
  const phone = item._resolvedPhone || ci.customerPhone || d.phone || "";
  const address = d.detailedAddress || ci.detailedAddress || "";
  const totalQty = goods.reduce((sum, g) => sum + (Number(g.quantity) || 1), 0);
  const firstGoodsName = goods[0]?.goodsName
    ? goods[0].goodsName.length > 30 ? goods[0].goodsName.slice(0, 30) + "..." : goods[0].goodsName
    : "";
  const appointmentStr = fmtDateTime(d.appointmentDate);
  const deliveredStr = fmtDateTime(d.deliverymanReceivingDate);
  const deliverymanFromList = deliverymanFromLogs(logs);
  const deliverymanName =
    d.deliverymanName || deliverymanFromList.name || "";
  const deliverymanPhone = deliverymanFromList.phone || "";

  const lines = [];
  lines.push("🪪 核心信息");
  lines.push(`物流状态：${logisticsStatus}`);
  lines.push(`运单： ${waybillCode}`);
  lines.push("");
  lines.push("🗺️ 收货信息");
  lines.push(`电话： ${phone}`);
  lines.push(`地址： ${address}`);
  lines.push("");
  lines.push("📋 商品明细");
  lines.push(`总件数： ${totalQty} 件`);
  if (firstGoodsName) lines.push(firstGoodsName);
  lines.push("");
  lines.push("🛣️ 配送链路");
  lines.push(`状态： ${statusLabel}${d.waybillStatus === 7 || d.waybillStatus === 3 ? " (已收货)" : ""}`);
  if (appointmentStr) lines.push(`预约： ${appointmentStr}`);
  if (deliveredStr) lines.push(`妥投： ${deliveredStr}`);
  if (deliverymanName || deliverymanPhone) {
    lines.push(`师傅： ${deliverymanName}${deliverymanName && deliverymanPhone ? " " : ""}${deliverymanPhone}`);
  }

  return lines.join("\n");
}

/**
 * 查查详情两种推送模板：有 deliveryInfo 用配送模板（16/12位、JDLD/JDAP/JDG），否则用取件模板（Q/QJD/QJDLD）。
 * @param {object} item result[0] 对象
 * @returns {string}
 */
function formatWaybillDetail(item) {
  if (item._type === "waybill" || item.deliveryInfo) {
    return formatDeliveryDetail(item);
  }
  return formatPickupDetail(item);
}

/**
 * 将所有 JD 大件指令注册到 messageCenter。
 * @param {import("../../message/index.js").MessageCenter} messageCenter
 * @param {{ jd: { cookie: string, siteNo: string, baseUrl: string } }} config
 */
export function registerJdCommands(messageCenter, config) {
  const jdConfig = config.jd || {};
  const client = new JdApiClient({
    cookie: jdConfig.cookie || "",
    siteNo: jdConfig.siteNo || "",
    baseUrl: jdConfig.baseUrl
  });

  // ── 运单查询 · 查查详情 ──────────────────────────────────────────────
  messageCenter.registerBusinessCommand({
    id: "jd.waybill_query_detail",
    name: "查查详情",
    aliases: ["查详情", "运单详情", "查运单", "单号查询", "查单"],
    description: "根据运单号查询京东大件运单详细信息，包括状态、客户、商品和操作记录",
    prompt: "查询京东大件运单详情",
    params: [
      {
        name: "waybillCode",
        type: "string",
        required: true,
        description:
          "运单号，支持 16/12 位纯数字、JDLD、JDAP、JDG、Q、QJD、QJDLD 等格式",
        prompt: "请输入要查询的运单号（如 QJD0222684127054 或 3363244016709064）。"
      }
    ],
    handler: async (params) => {
      const code = String(params.waybillCode || "").trim();
      console.log(`[JD CMD] 查查详情 触发，运单号: "${code}"`);

      if (!isValidWaybillCode(code)) {
        console.log(`[JD CMD] 运单号格式不正确: ${code}`);
        return {
          success: false,
          message: `运单号格式不正确: ${code}，请检查后重试。`
        };
      }

      if (!client.cookie) {
        console.log(`[JD CMD] Cookie 未配置`);
        return {
          success: false,
          message: "京东 Cookie 未配置，请在系统配置 → 京东大件 中填写 CK。"
        };
      }

      if (!client.siteNo) {
        console.log(`[JD CMD] siteNo 未配置`);
        return {
          success: false,
          message: "站点编号 (siteNo) 未配置，请在系统配置 → 京东大件 中填写。"
        };
      }

      console.log(`[JD CMD] 调用 API，cookie长度=${client.cookie.length}，siteNo=${client.siteNo}`);
      const data = await client.queryWaybillDetail(code);
      const results = data.result || [];

      if (results.length === 0) {
        return {
          success: false,
          message: `未查询到运单 ${code} 的信息，请确认运单号是否正确。`
        };
      }

      const item = results[0];
      const rawPhone = item.deliveryInfo
        ? (item.commonInfo?.customerInfo?.customerPhone || item.deliveryInfo.phone || "")
        : (item.commonInfo?.customerInfo?.customerPhone || item.waybillDetailInfo?.customerPhone || "");
      if (isMaskedPhone(rawPhone)) {
        const billCode = item.waybillCode || item.pickupCode || code;
        let resolved = await client.getPhoneByBillCode(billCode, item.deliveryInfo ? "2" : "1");
        if (!resolved && item.deliveryInfo) resolved = await client.getPhoneByBillCode(billCode, "1");
        if (resolved) item._resolvedPhone = resolved;
      }

      const text = formatWaybillDetail(item);
      return { success: true, message: text, data: item };
    }
  });
}

/**
 * JD 大件 API 客户端
 * 封装对 djzd.jdl.com 的 HTTP 请求，所有接口需要携带 Cookie。
 */

const DEFAULT_BASE_URL = "https://djzd.jdl.com";
const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36";

/** 运单号合法格式 */
export const WAYBILL_PATTERNS = [
  /^\d{16}$/,        // 16位纯数字
  /^\d{12}$/,        // 12位纯数字
  /^JDLD\d{11}$/,    // JDLD单号
  /^JDAP\d{11}$/,    // JDAP单号
  /^JDG\d{12}$/,     // JDG单号
  /^Q\d{10}$/,       // Q单号
  /^QJD\d{13}$/,     // QJD单号
  /^QJDLD\d{11}$/    // QJDLD单号
];

/**
 * 判断字符串是否为合法运单号。
 * @param {string} code
 * @returns {boolean}
 */
export function isValidWaybillCode(code) {
  if (!code || typeof code !== "string") return false;
  const trimmed = code.trim().toUpperCase();
  return WAYBILL_PATTERNS.some((re) => re.test(trimmed));
}

export class JdApiClient {
  /**
   * @param {{ cookie: string, siteNo: string, baseUrl?: string }} options
   */
  constructor({ cookie, siteNo, baseUrl = DEFAULT_BASE_URL }) {
    this.cookie = cookie;
    this.siteNo = siteNo;
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /** 构建通用请求头 */
  _buildHeaders() {
    return {
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "zh-CN,zh;q=0.9",
      Cookie: this.cookie,
      Referer: "https://djzd.jdl.com/",
      "Sec-Ch-Ua": '"Not A(Brand";v="99", "Google Chrome";v="121", "Chromium";v="121"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
      "Sgm-Context": "71591215234515790;71591215234515790",
      "User-Agent": DEFAULT_UA
    };
  }

  /**
   * 内部 GET 请求。
   * @param {string} path
   * @param {Record<string,string>} params
   */
  async _get(path, params = {}) {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    const fullUrl = url.toString();
    console.log(`[JD API] GET ${fullUrl}`);

    const response = await fetch(fullUrl, {
      method: "GET",
      headers: this._buildHeaders()
    });

    console.log(`[JD API] HTTP ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.error(`[JD API] 请求失败 body: ${text.slice(0, 200)}`);
      throw new Error(`JD API 请求失败: HTTP ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`[JD API] 响应: returncode=${data.returncode} message=${data.message} result长度=${Array.isArray(data.result) ? data.result.length : typeof data.result}`);
    return data;
  }

  /**
   * 判断运单号是否属于"运单号类型"（JDLD/JDAP/JDG/纯数字）。
   * 这类单号走 get-by-waybill-code 接口；
   * QJD/Q/QJDLD 前缀走 get-homepage-pickup-code 接口。
   * @param {string} code 已 toUpperCase 的运单号
   * @returns {boolean}
   */
  _isWaybillCodeType(code) {
    return (
      /^\d{16}$/.test(code) ||
      /^\d{12}$/.test(code) ||
      /^JDLD\d{11}$/.test(code) ||
      /^JDAP\d{11}$/.test(code) ||
      /^JDG\d{12}$/.test(code)
    );
  }

  /**
   * 通过 pickupCode 查询（QJD / Q / QJDLD 类单号）。
   * 接口: GET /bapi/detail/get-homepage-pickup-code
   */
  async _queryByPickupCode(code) {
    const data = await this._get("/bapi/detail/get-homepage-pickup-code", {
      pickupCode: code,
      siteNo: this.siteNo
    });
    if (data.returncode !== "1") {
      throw new Error(`查询失败: ${data.message || "未知错误"}`);
    }
    return data;
  }

  /**
   * 通过 waybillCode 查询（JDLD / JDAP / JDG / 数字 类单号）。
   * 接口: GET /bapi/detail/get-homepage-waybill-code
   */
  async _queryByWaybillCode(code) {
    const data = await this._get("/bapi/detail/get-homepage-waybill-code", {
      waybillCode: code,
      siteNo: this.siteNo
    });
    if (data.returncode !== "1") {
      throw new Error(`查询失败: ${data.message || "未知错误"}`);
    }
    if (data.result && !Array.isArray(data.result)) {
      data.result = [data.result];
    }
    // 标记来源接口，让格式化函数知道使用哪种字段结构
    if (Array.isArray(data.result)) {
      data.result.forEach((item) => { item._type = "waybill"; });
    }
    return data;
  }

  /**
   * 根据运单号获取完整手机号（运单详情中号码脱敏时使用）。
   * GET /bapi/detail/get-phone-by-bill-code?billCode=xxx&billType=1
   * 响应可能为纯文本手机号或简单 JSON，失败时返回空字符串不抛错。
   * @param {string} billCode 运单号
   * @param {string|number} billType 单据类型，默认 1
   * @returns {Promise<string>} 手机号或 ""
   */
  async getPhoneByBillCode(billCode, billType = "1") {
    const code = String(billCode || "").trim();
    if (!code) return "";

    const url = new URL(`${this.baseUrl}/bapi/detail/get-phone-by-bill-code`);
    url.searchParams.set("billCode", code);
    url.searchParams.set("billType", String(billType));

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: this._buildHeaders()
      });
      if (!response.ok) return "";
      const text = await response.text();
      const trimmed = text.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("{")) {
        const data = JSON.parse(trimmed);
        const phone = data.phone ?? data.result ?? data.data ?? data.phoneNumber ?? "";
        return String(phone).trim();
      }
      if (/^\d{11}$/.test(trimmed)) return trimmed;
      return trimmed;
    } catch {
      return "";
    }
  }

  /**
   * 查询运单详情（查查详情）。
   * 根据运单号格式自动选择调用哪个接口。
   * @param {string} waybillCode 运单号
   * @returns {Promise<object>} 原始 API 响应 {returncode, message, result:[...]}
   */
  async queryWaybillDetail(waybillCode) {
    const code = String(waybillCode).trim().toUpperCase();
    if (!isValidWaybillCode(code)) {
      throw new Error(`运单号格式不正确: ${waybillCode}`);
    }

    if (this._isWaybillCodeType(code)) {
      return this._queryByWaybillCode(code);
    }
    return this._queryByPickupCode(code);
  }
}

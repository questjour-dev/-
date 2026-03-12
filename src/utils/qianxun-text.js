/**
 * 千寻微信框架发送文本时的编码处理。
 * 文档：https://daenmax.github.io/qxpro-doc/doc/txtCode/
 * - emoji 需转为 UTF-16，在 JSON 中为 \uXXXX（单反斜杠），解析后得到真实字符；
 * - 换行：分组间空一行用 \r\n\r\n，单行换行用 \r\n。
 */

/**
 * 将字符串转为 JSON 字符串值内部形式：每个字符用 \uXXXX（单反斜杠）表示，
 * 使千寻端 JSON.parse 后得到含 emoji 的字符串，避免 UTF-8 被误处理成 ??。
 * @param {string} str
 * @returns {string} 可直接嵌入 "msg":"<返回值>" 的中间部分
 */
export function serializeMsgValueForJson(str) {
  if (typeof str !== "string") return "";
  let out = "";
  for (let i = 0; i < str.length; i++) {
    const cp = str.codePointAt(i);
    if (cp > 0xffff) {
      const high = Math.floor((cp - 0x10000) / 0x400) + 0xd800;
      const low = ((cp - 0x10000) % 0x400) + 0xdc00;
      out += "\\u" + high.toString(16).padStart(4, "0");
      out += "\\u" + low.toString(16).padStart(4, "0");
      i++;
      continue;
    }
    out += "\\u" + cp.toString(16).padStart(4, "0");
  }
  return out;
}

/**
 * 发送给千寻前对 msg 做统一处理：仅换行。
 * 千寻文档：如果 \n 是两行，用 \r 试试。单换行用 \r，段落间空一行用 \r\r，避免 \r\n 在微信里变成空行。
 * @param {string} msg
 * @returns {string}
 */
export function prepareMessageForQianxun(msg) {
  if (typeof msg !== "string") return "";
  return msg.replace(/\n\n/g, "\r\r").replace(/\n/g, "\r");
}

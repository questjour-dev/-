import { ChannelType } from "../types.js";
import {
  EnterpriseWechatCallbackVerifier,
  EnterpriseWechatClient
} from "./enterprise-wechat.js";
import {
  OfficialAccountCallbackVerifier,
  OfficialAccountClient
} from "./official-account.js";
import {
  FeishuEventVerifier,
  FeishuClient
} from "./feishu.js";

export {
  EnterpriseWechatCallbackVerifier,
  EnterpriseWechatClient,
  OfficialAccountCallbackVerifier,
  OfficialAccountClient,
  FeishuEventVerifier,
  FeishuClient
};

export function createChannelAdapter(channel, config, logger) {
  switch (channel) {
    case ChannelType.ENTERPRISE_WCHAT:
      return new EnterpriseWechatClient(config, logger);
    case ChannelType.OFFICIAL_ACCOUNT:
      return new OfficialAccountClient(config, logger);
    case ChannelType.FEISHU:
      return new FeishuClient(config, logger);
    default:
      logger.warn(`Unknown channel type: ${channel}`);
      return null;
  }
}

export function createCallbackVerifier(channel, config) {
  switch (channel) {
    case ChannelType.ENTERPRISE_WCHAT:
      return new EnterpriseWechatCallbackVerifier(config);
    case ChannelType.OFFICIAL_ACCOUNT:
      return new OfficialAccountCallbackVerifier(config);
    case ChannelType.FEISHU:
      return new FeishuEventVerifier(config);
    default:
      return null;
  }
}

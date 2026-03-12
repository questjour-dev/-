import { randomUUID } from "node:crypto";
import { RouteTargetType } from "./types.js";

/**
 * Routes normalized messages to configured targets.
 */
export class MessageRouter {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.rules = [];
    this.defaultTarget = options.defaultTarget || {
      type: RouteTargetType.CLOUD
    };
    this.routeHandlers = new Map();
  }

  registerHandler(targetType, handler) {
    this.routeHandlers.set(targetType, handler);
    this.logger.debug(`Registered route handler for: ${targetType}`);
  }

  addRule(rule) {
    const newRule = {
      id: rule.id || randomUUID(),
      name: rule.name || "Unnamed Rule",
      enabled: rule.enabled !== false,
      conditions: rule.conditions || {},
      target: rule.target || { type: RouteTargetType.CLOUD },
      priority: rule.priority || 0,
      ...rule
    };

    this.rules.push(newRule);
    this.rules.sort((left, right) => right.priority - left.priority);
    this.logger.debug(`Added route rule: ${newRule.name}`, newRule);
  }

  setRules(rules) {
    this.rules = [];
    for (const rule of rules) {
      this.addRule(rule);
    }
  }

  removeRule(ruleId) {
    const index = this.rules.findIndex((rule) => rule.id === ruleId);
    if (index !== -1) {
      const removed = this.rules.splice(index, 1)[0];
      this.logger.debug(`Removed route rule: ${removed.name}`);
    }
  }

  updateRule(ruleId, updates) {
    const rule = this.rules.find((item) => item.id === ruleId);
    if (rule) {
      Object.assign(rule, updates);
      this.logger.debug(`Updated route rule: ${rule.name}`);
    }
  }

  matchRule(rule, message) {
    if (!rule.enabled) {
      return false;
    }

    const conditions = rule.conditions || {};

    if (conditions.channel && conditions.channel !== message.channel) {
      return false;
    }

    if (conditions.senderId) {
      const senderIdPattern = conditions.senderId;
      if (senderIdPattern.includes("*")) {
        const regex = new RegExp(`^${senderIdPattern.replace(/\*/g, ".*")}$`);
        if (!regex.test(message.sender?.id || "")) {
          return false;
        }
      } else if (senderIdPattern !== message.sender?.id) {
        return false;
      }
    }

    if (conditions.groupId) {
      const groupIdPattern = conditions.groupId;
      const messageGroupId = message.group?.id || "";
      if (groupIdPattern.includes("*")) {
        const regex = new RegExp(`^${groupIdPattern.replace(/\*/g, ".*")}$`);
        if (!regex.test(messageGroupId)) {
          return false;
        }
      } else if (groupIdPattern !== messageGroupId) {
        return false;
      }
    }

    if (conditions.contentContains) {
      const content = message.content || "";
      if (!content.includes(conditions.contentContains)) {
        return false;
      }
    }

    if (conditions.contentRegex) {
      const content = message.content || "";
      try {
        const regex = new RegExp(conditions.contentRegex);
        if (!regex.test(content)) {
          return false;
        }
      } catch (error) {
        this.logger.warn("Invalid content regex in rule", {
          ruleId: rule.id,
          error: error.message
        });
        return false;
      }
    }

    if (conditions.messageType && conditions.messageType !== message.type) {
      return false;
    }

    if (conditions.isGroup !== undefined) {
      const isGroupMessage = !!message.group;
      if (conditions.isGroup !== isGroupMessage) {
        return false;
      }
    }

    return true;
  }

  async route(message) {
    const results = [];

    for (const rule of this.rules) {
      if (!this.matchRule(rule, message)) {
        continue;
      }

      const result = await this.deliverToTarget(rule.target, message);
      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        target: rule.target,
        success: result.success,
        error: result.error
      });

      if (!rule.continue) {
        break;
      }
    }

    if (results.length === 0 && this.defaultTarget) {
      const result = await this.deliverToTarget(this.defaultTarget, message);
      results.push({
        ruleId: null,
        ruleName: "default",
        target: this.defaultTarget,
        success: result.success,
        error: result.error
      });
    }

    return results;
  }

  async deliverToTarget(target, message) {
    const handler = this.routeHandlers.get(target.type);

    if (!handler) {
      this.logger.warn(`No handler for target type: ${target.type}`);
      return {
        success: false,
        error: `No handler for target type: ${target.type}`
      };
    }

    try {
      const result = await handler(target, message);
      return {
        success: true,
        result
      };
    } catch (error) {
      this.logger.error(`Failed to deliver to target: ${target.type}`, error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  getRules() {
    return [...this.rules];
  }

  getSnapshot() {
    return {
      rulesCount: this.rules.length,
      rules: this.rules.map((rule) => ({
        id: rule.id,
        name: rule.name,
        enabled: rule.enabled,
        conditions: rule.conditions,
        target: rule.target,
        priority: rule.priority
      })),
      defaultTarget: this.defaultTarget,
      registeredHandlers: Array.from(this.routeHandlers.keys())
    };
  }
}

export default MessageRouter;

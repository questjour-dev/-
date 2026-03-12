function normalizeCommandResult(result, fallbackMessage) {
  if (result && typeof result === "object" && "success" in result) {
    const message = result.message || result.error || fallbackMessage;
    let data;

    if (result.data !== undefined) {
      data = result.data;
    } else if (result.result !== undefined) {
      data = result.result;
    } else if (result.payload !== undefined) {
      data = result.payload;
    }

    return {
      success: result.success !== false,
      message,
      data
    };
  }

  return {
    success: true,
    message: fallbackMessage,
    data: result
  };
}

function normalizeName(value) {
  return String(value || "").trim().toLowerCase();
}

export class CommandRegistry {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.commands = new Map();
    this.commandExecutor = options.executor || null;

    this.registerDefaultCommands();
  }

  setExecutor(executor) {
    this.commandExecutor = executor;
  }

  registerDefaultCommands() {
    this.register({
      id: "system.send_message",
      name: "发送消息",
      aliases: ["send_message", "发消息", "发送文本", "system.send_message"],
      description: "发送文本消息到指定群或用户",
      prompt: "发送消息到群或用户",
      params: [
        {
          name: "targetWxid",
          type: "string",
          required: true,
          description: "目标群或用户的 wxid",
          prompt: "请告诉我要发送到哪个群或用户。"
        },
        {
          name: "msg",
          type: "string",
          required: true,
          description: "消息内容",
          prompt: "请告诉我要发送什么内容。"
        }
      ],
      handler: async (params, context) => this.executeCommand("wechat.send_text", params, context)
    });

    this.register({
      id: "system.query_groups",
      name: "查询群列表",
      aliases: ["query_groups", "查看群列表", "群列表", "system.query_groups"],
      description: "查询当前账号的群列表",
      prompt: "查询群列表",
      params: [],
      handler: async (_params, context) => this.executeCommand("wechat.refresh_group_list", { force: false }, context)
    });

    this.register({
      id: "system.query_group_members",
      name: "查询群成员",
      aliases: ["query_group_members", "查看群成员", "群成员", "system.query_group_members"],
      description: "查询指定群的成员列表",
      prompt: "查询群成员",
      params: [
        {
          name: "groupWxid",
          type: "string",
          required: true,
          description: "群 wxid",
          prompt: "请告诉我要查询哪个群的成员。"
        }
      ],
      handler: async (params, context) => this.executeCommand("wechat.refresh_group_members", params, context)
    });
  }

  register(command) {
    if (!command.id || !command.name) {
      throw new Error("Command must have id and name");
    }

    this.commands.set(command.id, {
      ...command,
      aliases: Array.isArray(command.aliases) ? command.aliases : [],
      params: Array.isArray(command.params) ? command.params : []
    });

    this.logger.debug(`Registered command: ${command.id}`);
  }

  registerBatch(commands) {
    for (const command of commands) {
      this.register(command);
    }
  }

  async executeCommand(command, data, context) {
    if (!this.commandExecutor) {
      return {
        success: false,
        message: "命令执行器未配置"
      };
    }

    try {
      const result = await this.commandExecutor(command, data, context);
      return normalizeCommandResult(result, "命令执行成功");
    } catch (error) {
      this.logger.error(`Command execution failed: ${command}`, error);
      return {
        success: false,
        message: error.message || "命令执行失败"
      };
    }
  }

  findByName(name) {
    const normalized = normalizeName(name);
    if (!normalized) {
      return null;
    }

    for (const command of this.commands.values()) {
      if (normalizeName(command.id) === normalized || normalizeName(command.name) === normalized) {
        return command;
      }

      if (command.aliases.some((alias) => normalizeName(alias) === normalized)) {
        return command;
      }
    }

    return null;
  }

  findById(id) {
    return this.commands.get(id) || null;
  }

  getCommands() {
    return Array.from(this.commands.values()).map((command) => ({
      id: command.id,
      name: command.name,
      description: command.description,
      params: command.params.map((param) => ({
        name: param.name,
        type: param.type,
        required: param.required,
        description: param.description
      }))
    }));
  }

  generateSystemPrompt() {
    const lines = [
      "你是一个指令解析助手。请根据用户输入识别需要执行的指令。",
      "",
      "可用指令:"
    ];

    for (const command of this.commands.values()) {
      lines.push(`- ${command.name} (${command.id}): ${command.description}`);

      if (command.aliases.length > 0) {
        lines.push(`  别名: ${command.aliases.join(", ")}`);
      }

      if (command.params.length > 0) {
        lines.push(
          `  参数: ${command.params
            .map((param) => `${param.name}(${param.type}${param.required ? ",必填" : ""})`)
            .join(", ")}`
        );
      }
    }

    lines.push("");
    lines.push("请从用户输入中提取最匹配的指令和参数，并返回 JSON。");
    lines.push("返回格式:");
    lines.push("{");
    lines.push('  "command": "发送消息",');
    lines.push('  "params": {');
    lines.push('    "targetWxid": "目标 wxid",');
    lines.push('    "msg": "消息内容"');
    lines.push("  }");
    lines.push("}");
    lines.push("如果无法确定指令或参数，请只返回能确认的字段，不要编造内容。");

    return lines.join("\n");
  }

  validateParams(command, params = {}) {
    const missing = [];
    const validated = {};

    for (const paramDef of command.params) {
      const value = params[paramDef.name];

      if (paramDef.required && (value === undefined || value === null || value === "")) {
        missing.push(paramDef);
      } else if (value !== undefined && value !== null && value !== "") {
        if (paramDef.type === "number") {
          validated[paramDef.name] = Number(value);
        } else if (paramDef.type === "boolean") {
          validated[paramDef.name] = Boolean(value);
        } else {
          validated[paramDef.name] = String(value);
        }
      }
    }

    return {
      valid: missing.length === 0,
      missing,
      validated
    };
  }

  getMissingParamPrompt(missingParams) {
    return missingParams.map((param) => param.prompt).join("\n");
  }

  async execute(commandName, params, context = {}) {
    const command = this.findByName(commandName);

    if (!command) {
      return {
        success: false,
        message: `未找到指令: ${commandName}`
      };
    }

    const validation = this.validateParams(command, params);
    if (!validation.valid) {
      return {
        success: false,
        message: "参数不完整",
        needParams: validation.missing.map((param) => ({
          name: param.name,
          prompt: param.prompt
        }))
      };
    }

    try {
      const result = await command.handler(validation.validated, context);
      return normalizeCommandResult(result, "执行成功");
    } catch (error) {
      this.logger.error(`Command execution failed: ${command.id}`, error);
      return {
        success: false,
        message: error.message || "执行失败"
      };
    }
  }
}

export default CommandRegistry;

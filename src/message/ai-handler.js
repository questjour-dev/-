function extractJsonObject(content) {
  if (typeof content !== "string") {
    return null;
  }

  const match = content.match(/\{[\s\S]*\}/);
  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export const AIProvider = {
  DEEPSEEK: "deepseek",
  OPENAI: "openai",
  ANTHROPIC: "anthropic",
  CUSTOM: "custom"
};

export class AIHandler {
  constructor(options = {}) {
    this.logger = options.logger || console;
    this.config = options.config || {};
    this.commandRegistry = options.commandRegistry || null;
    this.sessionManager = options.sessionManager || null;
    this.currentProvider = this.config.provider || AIProvider.DEEPSEEK;
    this.currentModel = this.config.model || "deepseek-chat";
  }

  configure(config) {
    this.config = { ...this.config, ...config };
    this.currentProvider = this.config.provider || AIProvider.DEEPSEEK;
    this.currentModel = this.config.model || "deepseek-chat";
    this.logger.debug("AI handler configured", {
      provider: this.currentProvider,
      model: this.currentModel
    });
  }

  setCommandRegistry(registry) {
    this.commandRegistry = registry;
  }

  setSessionManager(manager) {
    this.sessionManager = manager;
  }

  async chat(messages, options = {}) {
    const provider = options.provider || this.currentProvider;

    switch (provider) {
      case AIProvider.DEEPSEEK:
        return this.chatWithDeepSeek(messages, options);
      case AIProvider.OPENAI:
        return this.chatWithOpenAI(messages, options);
      case AIProvider.ANTHROPIC:
        return this.chatWithAnthropic(messages, options);
      default:
        return this.chatWithDeepSeek(messages, options);
    }
  }

  async chatWithDeepSeek(messages, options = {}) {
    const url = `${this.config.baseUrl || "https://api.deepseek.com"}/v1/chat/completions`;
    const body = {
      model: options.model || this.config.model || "deepseek-chat",
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 2000,
      stream: false
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`DeepSeek API error: ${response.status} - ${await response.text()}`);
      }

      const data = await response.json();
      return {
        success: true,
        content: data.choices?.[0]?.message?.content || "",
        model: data.model,
        usage: data.usage
      };
    } catch (error) {
      this.logger.error("DeepSeek chat failed", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async chatWithOpenAI(messages, options = {}) {
    const url = `${this.config.openaiBaseUrl || "https://api.openai.com"}/v1/chat/completions`;
    const body = {
      model: options.model || this.config.openaiModel || "gpt-4",
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 2000,
      stream: false
    };

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.openaiApiKey}`
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status} - ${await response.text()}`);
      }

      const data = await response.json();
      return {
        success: true,
        content: data.choices?.[0]?.message?.content || "",
        model: data.model,
        usage: data.usage
      };
    } catch (error) {
      this.logger.error("OpenAI chat failed", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async chatWithAnthropic(messages, options = {}) {
    const systemMessage = messages.find((message) => message.role === "system");
    const filteredMessages = messages.filter((message) => message.role !== "system");
    const body = {
      model: options.model || this.config.anthropicModel || "claude-3-opus-20240229",
      messages: filteredMessages,
      system: systemMessage?.content,
      temperature: options.temperature || 0.7,
      max_tokens: options.maxTokens || 2000
    };

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.config.anthropicApiKey,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status} - ${await response.text()}`);
      }

      const data = await response.json();
      return {
        success: true,
        content: data.content?.[0]?.text || "",
        model: data.model,
        usage: data.usage
      };
    } catch (error) {
      this.logger.error("Anthropic chat failed", error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  buildSystemPrompt(session = null) {
    const parts = [
      this.config.systemPrompt ||
      "You are an assistant that converts natural language into structured command actions."
    ];

    if (this.commandRegistry) {
      parts.push(this.commandRegistry.generateSystemPrompt());
    }

    if (session?.command) {
      parts.push(`Current command: ${session.command}`);

      if (session.missingParams?.length > 0) {
        parts.push(`Missing parameters: ${session.missingParams.map((param) => param.name).join(", ")}`);
      }

      if (session.params && Object.keys(session.params).length > 0) {
        parts.push(`Collected parameters: ${JSON.stringify(session.params)}`);
      }
    }

    return parts.join("\n\n");
  }

  extractCommandFromResponse(content) {
    const parsed = extractJsonObject(content);
    if (!parsed || (!parsed.command && !parsed.action)) {
      return null;
    }

    return {
      command: parsed.command || parsed.action,
      params: parsed.params || parsed.data || {}
    };
  }

  async processMessage(userId, channel, userMessage, context = {}) {
    let session = null;
    if (this.sessionManager) {
      session = this.sessionManager.getActiveSession(userId, channel);
    }

    const messages = [
      {
        role: "system",
        content: this.buildSystemPrompt(session)
      }
    ];

    if (session?.messages?.length) {
      for (const message of session.messages.slice(-10)) {
        messages.push({
          role: message.role,
          content: message.content
        });
      }
    }

    messages.push({
      role: "user",
      content: userMessage
    });

    const result = await this.chat(messages);
    if (!result.success) {
      return {
        success: false,
        error: result.error,
        message: "AI processing failed, please try again later."
      };
    }

    const aiContent = result.content;
    const extractedCommand = this.extractCommandFromResponse(aiContent);

    if (this.sessionManager) {
      if (!session) {
        session = await this.sessionManager.createSession({
          userId,
          channel
        });
      }

      await this.sessionManager.addUserMessage(session.id, userMessage);
      await this.sessionManager.addAssistantMessage(session.id, aiContent);

      if (extractedCommand) {
        return this.handleExtractedCommand(session, extractedCommand, context);
      }
    }

    return {
      success: true,
      message: aiContent,
      hasCommand: false,
      sessionId: session?.id
    };
  }

  async handleExtractedCommand(session, extracted, context = {}) {
    if (!this.commandRegistry) {
      return {
        success: true,
        message: "Command detected, but the command registry is not configured.",
        hasCommand: true,
        extracted
      };
    }

    const commandName = extracted.command;
    const params = extracted.params || {};
    const command = this.commandRegistry.findByName(commandName);

    if (!command) {
      return {
        success: true,
        message: `Command not found: ${commandName}`,
        hasCommand: true,
        extracted,
        commandNotFound: true
      };
    }

    const validation = this.commandRegistry.validateParams(command, params);
    if (!validation.valid) {
      await this.sessionManager.updateSessionState(session.id, "waiting_params", {
        command: commandName,
        commandId: command.id,
        params: { ...session.params, ...validation.validated },
        missingParams: validation.missing
      });

      return {
        success: true,
        message: this.commandRegistry.getMissingParamPrompt(validation.missing),
        hasCommand: true,
        command: commandName,
        params: validation.validated,
        missingParams: validation.missing.map((param) => param.name),
        needMoreInfo: true,
        sessionId: session.id
      };
    }

    await this.sessionManager.updateSessionState(session.id, "executing");

    const execResult = await this.commandRegistry.execute(commandName, validation.validated, {
      userId: session.userId,
      channel: session.channel,
      ...context
    });

    if (execResult.success) {
      await this.sessionManager.completeSession(session.id, execResult);
    }

    return {
      success: execResult.success,
      message: execResult.message || JSON.stringify(execResult.data, null, 2),
      hasCommand: true,
      command: commandName,
      params: validation.validated,
      executed: true,
      execResult,
      sessionId: session.id
    };
  }

  async processParamInput(userId, channel, userMessage, context = {}) {
    if (!this.sessionManager) {
      return {
        success: false,
        error: "Session manager not configured"
      };
    }

    const session = this.sessionManager.getActiveSession(userId, channel);
    if (!session || !session.command) {
      return {
        success: false,
        error: "No active session"
      };
    }

    const prompt = [
      "Extract missing command parameters from the user reply.",
      `Command: ${session.command}`,
      `Collected parameters: ${JSON.stringify(session.params)}`,
      `Missing parameters: ${JSON.stringify(session.missingParams)}`,
      "",
      `User reply: ${userMessage}`,
      "",
      "Return parameters in JSON format.",
      "{\"paramName\":\"paramValue\"}"
    ].join("\n");

    const result = await this.chat([
      {
        role: "system",
        content: "You extract structured command parameters from user replies."
      },
      {
        role: "user",
        content: prompt
      }
    ]);

    if (!result.success) {
      return {
        success: false,
        error: result.error
      };
    }

    const extractedParams = extractJsonObject(result.content) || {};
    const allParams = { ...session.params, ...extractedParams };
    const command = this.commandRegistry.findByName(session.command);

    if (!command) {
      return {
        success: false,
        error: "Command not found"
      };
    }

    const validation = this.commandRegistry.validateParams(command, allParams);
    if (!validation.valid) {
      await this.sessionManager.updateSessionParams(session.id, allParams, validation.missing);

      return {
        success: true,
        message: this.commandRegistry.getMissingParamPrompt(validation.missing),
        hasCommand: true,
        command: session.command,
        params: validation.validated,
        missingParams: validation.missing.map((param) => param.name),
        needMoreInfo: true,
        sessionId: session.id
      };
    }

    await this.sessionManager.updateSessionState(session.id, "executing");

    const execResult = await this.commandRegistry.execute(session.command, validation.validated, {
      userId,
      channel,
      ...context
    });

    if (execResult.success) {
      await this.sessionManager.completeSession(session.id, execResult);
    }

    return {
      success: execResult.success,
      message: execResult.message || JSON.stringify(execResult.data, null, 2),
      hasCommand: true,
      command: session.command,
      params: validation.validated,
      executed: true,
      execResult,
      sessionId: session.id
    };
  }

  async endSession(userId, channel) {
    if (!this.sessionManager) {
      return;
    }

    const session = this.sessionManager.getActiveSession(userId, channel);
    if (session) {
      await this.sessionManager.cancelSession(session.id);
    }
  }

  getStatus() {
    return {
      provider: this.currentProvider,
      model: this.currentModel,
      configured: !!this.config.apiKey || !!this.config.openaiApiKey,
      hasCommandRegistry: !!this.commandRegistry,
      hasSessionManager: !!this.sessionManager
    };
  }
}

export default AIHandler;

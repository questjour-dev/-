import path from "node:path";
import { loadConfigBundle } from "./config.js";
import { createLogger } from "./logger.js";
import { AppController } from "./runtime/AppController.js";
import { ControlPanelServer } from "./server/ControlPanelServer.js";

function resolveExampleConfigPath(configPath, exampleConfigPath) {
  if (exampleConfigPath) {
    return path.resolve(exampleConfigPath);
  }

  return path.join(path.dirname(configPath), "example.config.json");
}

export async function startApplication({ configPath, checkOnly = false, exampleConfigPath } = {}) {
  const resolvedConfigPath = path.resolve(configPath);
  const resolvedExampleConfigPath = resolveExampleConfigPath(resolvedConfigPath, exampleConfigPath);
  const configBundle = await loadConfigBundle(resolvedConfigPath, {
    ensureExists: true,
    exampleConfigPath: resolvedExampleConfigPath
  });
  const logger = createLogger({
    level: configBundle.config.logLevel || configBundle.config.log?.level || "info",
    dir: configBundle.config.log?.dir || "./data/logs",
    maxFiles: configBundle.config.log?.maxFiles || 7,
    maxSize: configBundle.config.log?.maxSize || 10485760
  }, {
    bridgeId: configBundle.config.bridgeId
  });

  if (checkOnly) {
    logger.info("Configuration check passed", {
      configPath: resolvedConfigPath
    });
    return {
      checkOnly: true,
      configBundle,
      logger,
      async stop() {}
    };
  }

  const controller = new AppController(configBundle, logger);
  await controller.startRuntime();

  const controlPanelServer = new ControlPanelServer(configBundle.config.controlPanel, controller, logger);
  await controlPanelServer.start();

  let stopped = false;

  return {
    checkOnly: false,
    configBundle,
    logger,
    controller,
    controlPanelServer,
    async stop() {
      if (stopped) {
        return;
      }

      stopped = true;
      await Promise.allSettled([controlPanelServer.stop(), controller.stopRuntime()]);
    }
  };
}

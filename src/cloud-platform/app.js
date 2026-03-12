import path from "node:path";
import { createLogger } from "../logger.js";
import { loadCloudConfigBundle } from "./config.js";
import { CloudPlatformController } from "./runtime/CloudPlatformController.js";
import { CloudControlPanelServer } from "./server/CloudControlPanelServer.js";

function resolveExampleConfigPath(configPath, exampleConfigPath) {
  if (exampleConfigPath) {
    return path.resolve(exampleConfigPath);
  }

  return path.join(path.dirname(configPath), "cloud.example.json");
}

export async function startCloudPlatform({ configPath, checkOnly = false, exampleConfigPath } = {}) {
  const resolvedConfigPath = path.resolve(configPath);
  const resolvedExampleConfigPath = resolveExampleConfigPath(resolvedConfigPath, exampleConfigPath);
  const configBundle = await loadCloudConfigBundle(resolvedConfigPath, {
    ensureExists: true,
    exampleConfigPath: resolvedExampleConfigPath
  });
  const logger = createLogger({
    level: configBundle.config.logLevel || configBundle.config.log?.level || "info",
    dir: configBundle.config.log?.dir || "./data/logs",
    maxFiles: configBundle.config.log?.maxFiles || 7,
    maxSize: configBundle.config.log?.maxSize || 10485760
  }, {
    platformId: configBundle.config.platformId
  });

  if (checkOnly) {
    logger.info("Cloud configuration check passed", {
      configPath: resolvedConfigPath
    });
    return {
      checkOnly: true,
      configBundle,
      logger,
      async stop() {}
    };
  }

  const controller = new CloudPlatformController(configBundle, logger);
  await controller.startRuntime();

  const controlPanelServer = new CloudControlPanelServer(configBundle.config.http, controller, logger);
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

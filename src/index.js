import path from "node:path";
import { loadConfigBundle, parseCliArgs } from "./config.js";
import { startApplication } from "./app.js";

let runtime = null;

async function gracefulShutdown(signal) {
  console.log(`\n[${new Date().toISOString()}] Received ${signal}, starting graceful shutdown...`);

  if (!runtime) {
    console.log("No runtime to shutdown");
    process.exit(0);
  }

  try {
    console.log("[Graceful] Stopping control panel server...");
    await runtime.controlPanelServer?.stop();

    console.log("[Graceful] Flushing group directory cache...");
    await runtime.controller?.runtimeServices?.groupDirectory?.flush();

    console.log("[Graceful] Closing cloud relay connections...");
    await runtime.controller?.runtimeServices?.cloudRelay?.drain?.();

    console.log("[Graceful] Closing Qianxun connections...");
    await runtime.controller?.runtimeServices?.qianxunBridge?.stop?.();

    console.log("[Graceful] Stopping runtime...");
    await runtime.stop();

    console.log(`[${new Date().toISOString()}] Graceful shutdown completed`);
  } catch (error) {
    console.error("[Graceful] Error during shutdown:", error);
  }

  process.exit(0);
}

async function handleConfigReload() {
  if (!runtime || runtime.checkOnly) {
    return;
  }

  console.log(`\n[${new Date().toISOString()}] Reloading configuration...`);

  try {
    const nextConfigBundle = await loadConfigBundle(runtime.configBundle.configPath, {
      ensureExists: true,
      exampleConfigPath: path.join(path.dirname(runtime.configBundle.configPath), "example.config.json")
    });
    await runtime.controller.restartRuntime(nextConfigBundle);
    console.log("[Config] Configuration reloaded successfully");
  } catch (error) {
    console.error("[Config] Failed to reload configuration:", error.message);
  }
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  runtime = await startApplication({
    configPath: cli.configPath,
    checkOnly: cli.checkOnly,
    exampleConfigPath: path.join(path.dirname(cli.configPath), "example.config.json")
  });

  if (runtime.checkOnly) {
    return;
  }

  process.on("uncaughtException", (error) => {
    console.error(
      JSON.stringify({
        time: new Date().toISOString(),
        level: "fatal",
        message: "Uncaught exception",
        meta: {
          message: error.message,
          stack: error.stack
        }
      })
    );
    void gracefulShutdown("uncaughtException");
  });

  process.on("unhandledRejection", (reason) => {
    console.error(
      JSON.stringify({
        time: new Date().toISOString(),
        level: "error",
        message: "Unhandled promise rejection",
        meta: {
          reason: reason instanceof Error ? reason.message : String(reason),
          stack: reason instanceof Error ? reason.stack : undefined
        }
      })
    );
  });

  process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
  process.on("SIGHUP", () => void handleConfigReload());

  console.log(`\n[${new Date().toISOString()}] Application started successfully`);
  console.log(`[${new Date().toISOString()}] Press Ctrl+C to stop, or send SIGHUP to reload config`);
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      time: new Date().toISOString(),
      level: "error",
      message: "Application startup failed",
      meta: {
        message: error.message,
        stack: error.stack
      }
    })
  );
  process.exit(1);
});

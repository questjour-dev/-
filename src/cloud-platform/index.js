import path from "node:path";
import { parseCloudCliArgs } from "./config.js";
import { startCloudPlatform } from "./app.js";

async function main() {
  const cli = parseCloudCliArgs(process.argv.slice(2));
  const runtime = await startCloudPlatform({
    configPath: cli.configPath,
    checkOnly: cli.checkOnly,
    exampleConfigPath: path.join(path.dirname(cli.configPath), "cloud.example.json")
  });

  if (runtime.checkOnly) {
    return;
  }

  process.on("uncaughtException", (error) => {
    runtime.logger.error("Uncaught exception - FATAL", {
      message: error.message,
      stack: error.stack
    });
    runtime.stop().finally(() => process.exit(1));
  });

  process.on("unhandledRejection", (reason) => {
    runtime.logger.error("Unhandled promise rejection", {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined
    });
  });

  const shutdown = async (signal) => {
    runtime.logger.info("Shutting down cloud platform", { signal });
    await runtime.stop();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      time: new Date().toISOString(),
      level: "error",
      message: "Cloud platform startup failed",
      meta: {
        message: error.message,
        stack: error.stack
      }
    })
  );
  process.exit(1);
});

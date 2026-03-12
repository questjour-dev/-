import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";
import { startApplication } from "../app.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "../..");
const BUNDLED_EXAMPLE_CONFIG = path.join(ROOT_DIR, "config", "example.config.json");

let runtime = null;
let mainWindow = null;

function getAgentConfigPath() {
  return path.join(app.getPath("userData"), "config", "local.json");
}

function getAgentWindowUrl() {
  return "http://127.0.0.1:8090/agent.html";
}

async function waitForHealth(url, timeoutMs = 30000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {}

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("Local agent control server did not become ready in time");
}

async function isHealthReady(url) {
  try {
    const response = await fetch(url);
    return response.ok;
  } catch {
    return false;
  }
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 720,
    height: 480,
    minWidth: 680,
    minHeight: 440,
    maxWidth: 720,
    maxHeight: 480,
    resizable: false,
    autoHideMenuBar: true,
    backgroundColor: "#f4f5fa",
    title: "天迹 AI Local Agent",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  await mainWindow.loadURL(getAgentWindowUrl());
  mainWindow.setTitle("天迹");

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function bootstrapAgentApp() {
  const healthUrl = "http://127.0.0.1:8090/healthz";
  const alreadyRunning = await isHealthReady(healthUrl);

  if (!alreadyRunning) {
    runtime = await startApplication({
      configPath: getAgentConfigPath(),
      exampleConfigPath: BUNDLED_EXAMPLE_CONFIG
    });
  }

  await waitForHealth(healthUrl);
  await createMainWindow();
}

app.whenReady().then(async () => {
  try {
    await bootstrapAgentApp();
  } catch (error) {
    console.error(error);
    app.quit();
  }
});

app.on("window-all-closed", async () => {
  if (runtime) {
    await runtime.stop();
  }

  app.quit();
});

app.on("before-quit", async () => {
  if (runtime) {
    await runtime.stop();
    runtime = null;
  }
});

app.on("activate", async () => {
  if (!mainWindow) {
    await createMainWindow();
  }
});

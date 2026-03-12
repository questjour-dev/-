import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

const DEFAULT_CONFIG = {
  level: "info",
  dir: "./data/logs",
  maxFiles: 7,
  maxSize: 10 * 1024 * 1024
};

let fileWriter = null;
let currentDate = null;
let currentFileHandle = null;
let writeStream = null;

function normalizeMeta(meta) {
  if (meta === undefined || meta === null) {
    return undefined;
  }

  if (meta instanceof Error) {
    return {
      name: meta.name,
      message: meta.message,
      stack: meta.stack
    };
  }

  return meta;
}

function getLogFilename(date) {
  return `app-${date}.log`;
}

function rotateLogFile(config) {
  const today = new Date().toISOString().slice(0, 10);

  if (currentDate === today && currentFileHandle) {
    return;
  }

  if (currentFileHandle) {
    try {
      currentFileHandle.end();
    } catch {}
    currentFileHandle = null;
  }

  currentDate = today;
  const logDir = path.resolve(config.dir);

  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }

  const logFile = path.join(logDir, getLogFilename(today));
  writeStream = fs.createWriteStream(logFile, { flags: "a", encoding: "utf8" });
  currentFileHandle = writeStream;

  cleanOldLogs(logDir, config.maxFiles);
}

function cleanOldLogs(logDir, maxFiles) {
  try {
    const files = fs.readdirSync(logDir)
      .filter(f => f.startsWith("app-") && f.endsWith(".log"))
      .sort()
      .reverse();

    for (let i = maxFiles; i < files.length; i++) {
      const filePath = path.join(logDir, files[i]);
      try {
        fs.unlinkSync(filePath);
      } catch {}
    }
  } catch {}
}

function writeToFile(line) {
  if (writeStream) {
    writeStream.write(line + "\n");
  }
}

function write(level, threshold, bindings, message, meta) {
  if (LEVELS[level] < threshold) {
    return;
  }

  const entry = {
    time: new Date().toISOString(),
    level,
    message,
    ...bindings
  };

  const normalized = normalizeMeta(meta);
  if (normalized !== undefined) {
    entry.meta = normalized;
  }

  const line = JSON.stringify(entry);

  if (level === "error") {
    console.error(line);
    writeToFile(line);
    return;
  }

  if (level === "warn") {
    console.warn(line);
    writeToFile(line);
    return;
  }

  console.log(line);
  writeToFile(line);
}

export function createLogger(level = "info", bindings = {}) {
  const config = typeof level === "object" ? { ...DEFAULT_CONFIG, ...level } : { ...DEFAULT_CONFIG, level };
  const threshold = LEVELS[config.level] ?? LEVELS.info;

  rotateLogFile(config);

  const intervalMs = 60 * 1000;
  setInterval(() => {
    rotateLogFile(config);
  }, intervalMs).unref();

  return {
    debug(message, meta) {
      write("debug", threshold, bindings, message, meta);
    },
    info(message, meta) {
      write("info", threshold, bindings, message, meta);
    },
    warn(message, meta) {
      write("warn", threshold, bindings, message, meta);
    },
    error(message, meta) {
      write("error", threshold, bindings, message, meta);
    },
    child(extraBindings = {}) {
      return createLogger(config, {
        ...bindings,
        ...extraBindings
      });
    }
  };
}

export function createConsoleOnlyLogger(level = "info", bindings = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;

  return {
    debug(message, meta) {
      write("debug", threshold, bindings, message, meta);
    },
    info(message, meta) {
      write("info", threshold, bindings, message, meta);
    },
    warn(message, meta) {
      write("warn", threshold, bindings, message, meta);
    },
    error(message, meta) {
      write("error", threshold, bindings, message, meta);
    },
    child(extraBindings = {}) {
      return createConsoleOnlyLogger(level, {
        ...bindings,
        ...extraBindings
      });
    }
  };
}

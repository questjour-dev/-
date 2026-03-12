import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);

export class PrinterEnumerator {
  constructor(logger) {
    this.logger = logger?.child({ component: "printer-enumerator" });
    this.cachedPrinters = [];
    this.lastRefresh = null;
  }

  async getPrinters() {
    try {
      const printers = await this.enumerateSystemPrinters();
      this.cachedPrinters = printers;
      this.lastRefresh = new Date().toISOString();
      this.logger?.debug("Printers enumerated", { count: printers.length });
      return printers;
    } catch (error) {
      this.logger?.error("Failed to enumerate printers", error);
      return this.cachedPrinters;
    }
  }

  async enumerateSystemPrinters() {
    const platform = process.platform;

    if (platform === "win32") {
      return this.enumerateWindowsPrinters();
    }

    if (platform === "darwin") {
      return this.enumerateMacPrinters();
    }

    if (platform === "linux") {
      return this.enumerateLinuxPrinters();
    }

    return [];
  }

  async enumerateWindowsPrinters() {
    try {
      const { stdout } = await execAsync(
        'powershell -Command "Get-Printer | Select-Object -ExpandProperty Name"',
        { timeout: 10000 }
      );

      const printers = stdout
        .split("\n")
        .map((line) => line.trim())
        .filter((name) => name.length > 0);

      return printers.map((name) => ({
        name,
        platform: "windows",
        isDefault: false
      }));
    } catch (error) {
      this.logger?.warn("Windows printer enumeration failed, trying WMIC", error);

      try {
        const { stdout } = await execAsync(
          'wmic printer get name',
          { timeout: 10000 }
        );

        const printers = stdout
          .split("\n")
          .slice(1)
          .map((line) => line.trim())
          .filter((name) => name.length > 0);

        return printers.map((name) => ({
          name,
          platform: "windows",
          isDefault: false
        }));
      } catch (wmicError) {
        this.logger?.error("WMIC printer enumeration also failed", wmicError);
        return [];
      }
    }
  }

  async enumerateMacPrinters() {
    try {
      const { stdout } = await execAsync("lpstat -p", { timeout: 10000 });

      const printers = stdout
        .split("\n")
        .filter((line) => line.includes(" printer "))
        .map((line) => {
          const match = line.match(/printer (\S+)/);
          return match ? match[1] : null;
        })
        .filter(Boolean);

      return printers.map((name) => ({
        name,
        platform: "macos",
        isDefault: false
      }));
    } catch (error) {
      this.logger?.error("macOS printer enumeration failed", error);
      return [];
    }
  }

  async enumerateLinuxPrinters() {
    try {
      const { stdout } = await execAsync("lpstat -p", { timeout: 10000 });

      const printers = stdout
        .split("\n")
        .filter((line) => line.includes(" printer "))
        .map((line) => {
          const match = line.match(/printer (\S+)/);
          return match ? match[1] : null;
        })
        .filter(Boolean);

      return printers.map((name) => ({
        name,
        platform: "linux",
        isDefault: false
      }));
    } catch (error) {
      this.logger?.error("Linux printer enumeration failed", error);
      return [];
    }
  }

  getCachedPrinters() {
    return this.cachedPrinters;
  }

  getLastRefreshTime() {
    return this.lastRefresh;
  }

  getSnapshot() {
    return {
      printers: this.cachedPrinters,
      lastRefresh: this.lastRefresh,
      count: this.cachedPrinters.length
    };
  }
}

export default PrinterEnumerator;

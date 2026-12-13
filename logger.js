"use strict";

const fs = require("fs");
const path = require("path");

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
const levelColors = {
  DEBUG: "\x1b[36m", INFO: "\x1b[32m", WARN: "\x1b[33m", ERROR: "\x1b[31m",
};
const reset = "\x1b[0m";

let currentLogLevel = "INFO";
let logStream = null;

function getDateString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function initLogFile() {
  if (!logStream) {
    const logsDir = path.join(__dirname, "logs");
    if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });
    const filePath = path.join(logsDir, `bot-${getDateString()}.log`);
    logStream = fs.createWriteStream(filePath, { flags: "a" });
  }
}

function createLogger(level = "INFO") {
  currentLogLevel = level.toUpperCase();
  initLogFile();

  function log(levelName, tag, message) {
    const numericLevel = LOG_LEVELS[levelName] ?? 99;
    const configuredLevel = LOG_LEVELS[currentLogLevel] ?? 0;
    if (numericLevel < configuredLevel) return;

    const now = new Date();
    const timeStr = now.toTimeString().split(" ")[0];
    const color = levelColors[levelName] || "";
    const consoleMsg = `${color}${timeStr} ${levelName.padEnd(5)} [${tag}] ${message}${reset}`;
    
    console.log(consoleMsg);
    
    if (logStream) {
      const fileMsg = `${timeStr} ${levelName.padEnd(5)} [${tag}] ${message}\n`;
      logStream.write(fileMsg);
    }
  }

  return {
    debug: (tag, msg) => log("DEBUG", tag, msg),
    info: (tag, msg) => log("INFO", tag, msg),
    warn: (tag, msg) => log("WARN", tag, msg),
    error: (tag, msg) => log("ERROR", tag, msg),
    separator: (title) => log("INFO", title, "═".repeat(40)),
    close: () => { if (logStream) { logStream.end(); logStream = null; } },
  };
}

module.exports = { createLogger, LOG_LEVELS };

"use strict";

const path = require("path");
require("dotenv").config();

function parseIntEnv(val, def) {
  if (!val) return def;
  const n = parseInt(val, 10);
  return isNaN(n) ? def : n;
}

function parseBoolEnv(val, def) {
  if (val === undefined || val === null) return def;
  if (typeof val === "boolean") return val;
  const s = String(val).toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "on";
}

function parseListEnv(val, def) {
  if (!val) return def;
  return String(val).split(",").map(v => v.trim()).filter(Boolean);
}

const config = {
  token: process.env.DISCORD_TOKEN || "",
  voiceChannelId: process.env.VOICE_CHANNEL_ID || "",
  ownerIds: parseListEnv(process.env.OWNER_IDS, []),
  reconnectDelay: parseIntEnv(process.env.RECONNECT_DELAY_MS, 5000),
  logLevel: (process.env.LOG_LEVEL || "INFO").toUpperCase(),
  voiceSelfMute: parseBoolEnv(process.env.VOICE_SELF_MUTE, false),
  voiceSelfDeaf: parseBoolEnv(process.env.VOICE_SELF_DEAF, true),
  voiceRandomState: parseBoolEnv(process.env.VOICE_RANDOM_STATE, true),
  voiceRandomMinMinutes: parseIntEnv(process.env.VOICE_RANDOM_MIN_MINUTES, 30),
  voiceRandomMaxMinutes: parseIntEnv(process.env.VOICE_RANDOM_MAX_MINUTES, 90),
};

function validate() {
  if (!config.token) throw new Error("DISCORD_TOKEN is required in .env or environment variables.");
  if (config.voiceRandomMinMinutes >= config.voiceRandomMaxMinutes) throw new Error("VOICE_RANDOM_MIN_MINUTES must be less than MAX_MINUTES.");
}

module.exports = { config, validate };

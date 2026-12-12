"use strict";

const path = require("path");

// Load .env dari root project
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

// ─── Validasi & Export Config ────────────────────────────────────────────────

const config = {
  token:          process.env.DISCORD_TOKEN    || null,
  // Daftar owner ID yang boleh melihat info bot (comma-separated di .env)
  ownerIds:       (process.env.OWNER_IDS || process.env.OWNER_ID || "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
  voiceChannelId: process.env.VOICE_CHANNEL_ID || null,
  voiceSelfMute:         process.env.VOICE_SELF_MUTE !== "false",
  voiceSelfDeaf:         process.env.VOICE_SELF_DEAF !== "false",
  voiceRandomState:      process.env.VOICE_RANDOM_STATE !== "false",
  voiceRandomMinMinutes: process.env.VOICE_RANDOM_MIN_MINUTES !== undefined && process.env.VOICE_RANDOM_MIN_MINUTES !== ""
                           ? Number(process.env.VOICE_RANDOM_MIN_MINUTES)
                           : 30,
  voiceRandomMaxMinutes: process.env.VOICE_RANDOM_MAX_MINUTES !== undefined && process.env.VOICE_RANDOM_MAX_MINUTES !== ""
                           ? Number(process.env.VOICE_RANDOM_MAX_MINUTES)
                           : 90,
  reconnectDelay:        parseInt(process.env.RECONNECT_DELAY_MS, 10) || 5000,
  logLevel:       (process.env.LOG_LEVEL || "INFO").toUpperCase(),
};

// ─── Validasi wajib ──────────────────────────────────────────────────────────

function validate() {
  const errors = [];

  if (!config.token || config.token === "your_user_token_here") {
    errors.push("DISCORD_TOKEN belum di-set. Isi di file .env atau environment variable.");
  }

  const validLevels = ["DEBUG", "INFO", "WARN", "ERROR"];
  if (!validLevels.includes(config.logLevel)) {
    errors.push(`LOG_LEVEL "${config.logLevel}" tidak valid. Pilih: ${validLevels.join(", ")}`);
  }

  if (!Number.isFinite(config.voiceRandomMinMinutes) || config.voiceRandomMinMinutes <= 0) {
    errors.push("VOICE_RANDOM_MIN_MINUTES harus berupa angka lebih dari 0.");
  }
  if (!Number.isFinite(config.voiceRandomMaxMinutes) || config.voiceRandomMaxMinutes < config.voiceRandomMinMinutes) {
    errors.push("VOICE_RANDOM_MAX_MINUTES harus >= VOICE_RANDOM_MIN_MINUTES.");
  }

  if (errors.length > 0) {
    console.error("\n╔══════════════════════════════════════════════════╗");
    console.error("║          ❌  KONFIGURASI TIDAK VALID             ║");
    console.error("╚══════════════════════════════════════════════════╝\n");
    errors.forEach((e) => console.error(`  → ${e}`));
    console.error("\n  Lihat .env.example untuk contoh konfigurasi.\n");
    process.exit(1);
  }
}

module.exports = { config, validate };

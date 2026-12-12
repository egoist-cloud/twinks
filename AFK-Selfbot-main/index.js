"use strict";

// ─── Load Config (harus pertama, sebelum modul lain) ─────────────────────────
const { config, validate } = require("./src/config");
validate();

// ─── Dependencies ────────────────────────────────────────────────────────────
const { Client, Sweepers } = require("discord.js-selfbot-v13");
const { createLogger }          = require("./src/logger");
const { joinVC, handleVoiceStateUpdate, cleanup } = require("./src/voice");

// ─── Init Logger ─────────────────────────────────────────────────────────────
const log = createLogger(config.logLevel);

log.separator("STARTUP");
log.info("BOOT", "AFK Selfbot starting...");
log.info("BOOT", `Log level: ${config.logLevel}`);
if (config.ownerIds.length > 0) {
  log.info("BOOT", `Owner IDs: ${config.ownerIds.join(", ")}`);
}
log.info("BOOT", `Reconnect delay: ${config.reconnectDelay}ms`);
if (config.voiceRandomState) {
  log.info("BOOT", `Random voice state: ${config.voiceRandomMinMinutes}-${config.voiceRandomMaxMinutes} menit`);
}
if (config.voiceChannelId) {
  log.info("BOOT", `Auto-join VC: ${config.voiceChannelId}`);
}

// ─── Discord Client ──────────────────────────────────────────────────────────

const client = new Client({
  checkUpdate: false,
  readyStatus: false,
  intents: [
    "GUILDS",
    "GUILD_VOICE_STATES",
  ],
  // 1GB VPS: kap cache supaya tidak naik terus sampai OOM
  sweepers: {
    messages:     { interval: 300, lifetime: 600 },
    users:        { interval: 600, filter: Sweepers.filterByLifetime({ lifetime: 900 }) },
    guildMembers: { interval: 600, filter: Sweepers.filterByLifetime({ lifetime: 900, getComparisonTimestamp: (m) => m?.joinedTimestamp ?? m?.user?.createdTimestamp }) },
  },
});

setInterval(() => {
  const m = process.memoryUsage();
  log.info("MEM", `RSS ${(m.rss / 1048576).toFixed(0)}MB, heap ${(m.heapUsed / 1048576).toFixed(0)}/${(m.heapTotal / 1048576).toFixed(0)}MB, guilds ${client.guilds.cache.size}`);
}, 5 * 60 * 1000).unref();

// ─── Events ──────────────────────────────────────────────────────────────────

client.once("ready", async () => {
  log.separator("READY");
  log.info("READY", `Login sebagai: ${client.user.tag} (${client.user.id})`);
  log.info("READY", `Servers: ${client.guilds.cache.size}`);

  client.user.setStatus("online");

  // Auto-join VC jika di-set
  if (config.voiceChannelId) {
    log.info("VOICE", `Auto-joining channel ${config.voiceChannelId}...`);
    const result = await joinVC(client, config.voiceChannelId);
    log.info("VOICE", result);
  } else {
    log.info("READY", "Tidak ada VOICE_CHANNEL_ID di .env.");
  }

  log.separator("RUNNING");
});

// ── Voice State Tracking ─────────────────────────────────────────────────────
client.on("voiceStateUpdate", (o, n) => handleVoiceStateUpdate(client, o, n));
// ── Error & Connection Handling ──────────────────────────────────────────────
client.on("error", (e) => {
  log.error("CLIENT", `Discord client error: ${e.message}`, e.stack);
});

client.on("warn", (warning) => {
  log.warn("CLIENT", `Discord warning: ${warning}`);
});

client.on("disconnect", (event) => {
  const code = event?.code ?? "unknown";
  const reason = event?.reason ?? "tidak ada alasan";
  log.warn("CLIENT", `WebSocket disconnected [code: ${code}]: ${reason}`);
});

client.on("reconnecting", () => {
  log.info("CLIENT", "Client mencoba reconnect ke Discord...");
});

client.on("invalidated", () => {
  log.error("CLIENT", "Sesi Discord sudah tidak valid (invalidated). Token mungkin expired atau di-revoke.");
});

client.on("shardDisconnect", (event, shardId) => {
  log.warn("CLIENT", `Shard ${shardId} disconnected [code: ${event.code}]: ${event.reason || "no reason"}`);
});

client.on("shardReconnecting", (shardId) => {
  log.info("CLIENT", `Shard ${shardId} mencoba reconnect...`);
});

client.on("shardResume", (shardId, replayedEvents) => {
  log.info("CLIENT", `Shard ${shardId} resumed (${replayedEvents} events replayed).`);
});

client.on("shardError", (error, shardId) => {
  log.error("CLIENT", `Shard ${shardId} error: ${error.message}`, error.stack);
});

process.on("unhandledRejection", (e) => {
  log.error("PROCESS", `Unhandled rejection: ${e?.message ?? e}`, e?.stack);
});

process.on("uncaughtException", (e) => {
  log.error("PROCESS", `Uncaught exception: ${e.message}`, e.stack);
  gracefulShutdown("uncaughtException");
});

// ─── Graceful Shutdown ───────────────────────────────────────────────────────
let isShuttingDown = false;

function gracefulShutdown(signal) {
  if (isShuttingDown) {
    log.warn("SHUTDOWN", `Shutdown kedua diabaikan: ${signal}`);
    return;
  }
  isShuttingDown = true;

  log.separator("SHUTDOWN");
  log.info("SHUTDOWN", `Menerima signal: ${signal}`);

  cleanup();
  log.info("SHUTDOWN", "Voice cleanup selesai.");

  client.destroy();
  log.info("SHUTDOWN", "Client destroyed.");
  log.info("SHUTDOWN", "Bot berhenti. Bye! 👋");
  log.close();

  process.exit(0);
}

process.on("SIGINT",  () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

// ─── Login ───────────────────────────────────────────────────────────────────

log.info("BOOT", "Mencoba login ke Discord...");

client.login(config.token).catch((e) => {
  log.error("BOOT", `Login gagal: ${e.message}`, e.stack);
  log.close();
  process.exit(1);
});

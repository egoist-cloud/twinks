"use strict";

// ─── Load Config ─────────────────────────────────────────────────────────────
const { config, validate } = require("./src/config");
validate();

// ─── Dependencies ────────────────────────────────────────────────────────────
const { Client, Sweepers } = require("discord.js-selfbot-v13");
const { createLogger }          = require("./src/logger");
const { joinVC, handleVoiceStateUpdate, cleanup } = require("./src/voice");
const { joinVoiceChannel, getVoiceConnection } = require("@discordjs/voice"); // Для Эгоиста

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

// ─── ГЛАВНЫЙ КЛИЕНТ (ICHIGO) ─────────────────────────────────────────────────

const client = new Client({
  checkUpdate: false,
  readyStatus: false,
  intents: [
    "GUILDS",
    "GUILD_VOICE_STATES",
    "DIRECT_MESSAGES", // Нужно для чтения ЛС
    "MESSAGE_CONTENT"  // Нужно для чтения текста команд
  ],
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

// ─── СОБЫТИЯ ИЧИГО ──────────────────────────────────────────────────────────

client.once("ready", async () => {
  log.separator("READY");
  log.info("READY", `Login sebagai: ${client.user.tag} (${client.user.id})`);
  log.info("READY", `Servers: ${client.guilds.cache.size}`);

  client.user.setStatus("online");

  // Ичиго заходит в канал 24/7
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
client.on("error", (e) => log.error("CLIENT", `Discord client error: ${e.message}`, e.stack));
client.on("warn", (warning) => log.warn("CLIENT", `Discord warning: ${warning}`));
client.on("disconnect", (event) => log.warn("CLIENT", `WebSocket disconnected [code: ${event?.code ?? "unknown"}]: ${event?.reason ?? "no reason"}`));
client.on("reconnecting", () => log.info("CLIENT", "Client mencoba reconnect ke Discord..."));
client.on("invalidated", () => log.error("CLIENT", "Sesi Discord sudah tidak valid (invalidated)."));

process.on("unhandledRejection", (e) => log.error("PROCESS", `Unhandled rejection: ${e?.message ?? e}`, e?.stack));
process.on("uncaughtException", (e) => {
  log.error("PROCESS", `Uncaught exception: ${e.message}`, e.stack);
  gracefulShutdown("uncaughtException");
});

// ─── ВТОРОЙ КЛИЕНТ (EGOIST) ──────────────────────────────────────────────────
const secondClient = new Client({
  checkUpdate: false,
  readyStatus: false,
  intents: ["GUILDS", "GUILD_VOICE_STATES"],
});

if (process.env.DISCORD_TOKEN_2) {
  secondClient.login(process.env.DISCORD_TOKEN_2).catch(e => {
      log.error("SECOND", "Ошибка входа второго аккаунта: " + e.message);
  });
  
  secondClient.on('ready', () => {
      log.info("SECOND", `Второй аккаунт ${secondClient.user.tag} готов! (Он будет заходить только по команде)`);
  });
} else {
  log.warn("SECOND", "Токен DISCORD_TOKEN_2 не найден в переменных окружения.");
}

// ─── ОБРАБОТКА КОМАНД В ЛС ОТ ТЕБЯ ──────────────────────────────────────────
// Твой личный ID (с него ты пишешь команды Ичиго)
const MY_ID = '1113899288192356402'; 

client.on('messageCreate', async (message) => {
  // Слушаем только ЛС и только от тебя
  if (!message.channel || message.channel.type !== 'DM') return;
  if (message.author.bot) return;
  if (message.author.id !== MY_ID) return;

  // КОМАНДА: ВКЛЮЧИТЬ ЭГОИСТА (!on)
  if (message.content.toLowerCase() === '!on') {
      if (!process.env.DISCORD_TOKEN_2) return message.reply('❌ Токен второго аккаунта не задан.');
      if (!config.voiceChannelId) return message.reply('❌ Голосовой канал не указан в конфиге.');

      const ch = await secondClient.channels.fetch(config.voiceChannelId).catch(() => null);
      if (!ch) return message.reply('❌ Ошибка: Второй аккаунт не видит этот канал. Проверь, что он на сервере.');

      // Заставляем Эгоиста зайти в канал
      joinVoiceChannel({
          channelId: ch.id,
          guildId: ch.guild.id,
          adapterCreator: ch.guild.voiceAdapterCreator,
          selfDeaf: true,
      });
      message.reply('✅ Эгоист зашел в канал.');
  }

  // КОМАНДА: ВЫКЛЮЧИТЬ ЭГОИСТА (!off)
  if (message.content.toLowerCase() === '!off') {
      if (!config.voiceChannelId) return;
      const ch = await secondClient.channels.fetch(config.voiceChannelId).catch(() => null);
      if (ch) {
          const connection = getVoiceConnection(ch.guild.id);
          if (connection) {
              connection.destroy();
              message.reply('🛑 Эгоист вышел из канала.');
          } else {
              message.reply('Эгоист и так не в канале.');
          }
      }
  }
});

// ─── Graceful Shutdown ───────────────────────────────────────────────────────
let isShuttingDown = false;

function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  log.separator("SHUTDOWN");
  log.info("SHUTDOWN", `Menerima signal: ${signal}`);

  cleanup();
  log.info("SHUTDOWN", "Voice cleanup selesai.");

  client.destroy();
  if (secondClient) secondClient.destroy();
  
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

"use strict";

// ==========================================
// 1. ЗАГЛУШКА ДЛЯ RENDER (Чтобы не было Timed Out)
// ==========================================
const express = require('express');
const app = express();
const port = process.env.PORT || 10000;
app.get('/', (req, res) => res.send('Bot is running 24/7'));
app.listen(port, '0.0.0.0', () => console.log(`[WEB] Порт ${port} открыт`));

// ==========================================
// 2. ПОДКЛЮЧЕНИЕ БИБЛИОТЕК
// ==========================================
const { config, validate } = require("./config");
validate();
const { Client, Sweepers } = require("discord.js-selfbot-v13");
const { createLogger } = require("./logger");
const { joinVC, handleVoiceStateUpdate, cleanup } = require("./voice");
const { joinVoiceChannel, getVoiceConnection } = require("@discordjs/voice");

const log = createLogger(config.logLevel);

// ==========================================
// 3. ГЛАВНЫЙ АККАУНТ (ИЧИГО) - СИДИТ 24/7
// ==========================================
const client = new Client({
  checkUpdate: false,
  readyStatus: false,
  intents: ["GUILDS", "GUILD_VOICE_STATES", "DIRECT_MESSAGES", "MESSAGE_CONTENT"],
  sweepers: {
    messages: { interval: 300, lifetime: 600 },
    users: { interval: 600, filter: Sweepers.filterByLifetime({ lifetime: 900 }) },
    guildMembers: { interval: 600, filter: Sweepers.filterByLifetime({ lifetime: 900, getComparisonTimestamp: (m) => m?.joinedTimestamp ?? m?.user?.createdTimestamp }) },
  },
});

client.once("ready", async () => {
  log.separator("READY");
  log.info("READY", `Login sebagai: ${client.user.tag} (${client.user.id})`);
  client.user.setStatus("online");

  if (config.voiceChannelId) {
    const result = await joinVC(client, config.voiceChannelId);
    log.info("VOICE", result);
  }
});

client.on("voiceStateUpdate", (o, n) => handleVoiceStateUpdate(client, o, n));
client.on("error", (e) => log.error("CLIENT", `Discord client error: ${e.message}`, e.stack));

// ==========================================
// 4. ВТОРОЙ АККАУНТ (ЭГОИСТ) - ПО КОМАНДЕ
// ==========================================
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
      log.info("SECOND", `Второй аккаунт ${secondClient.user.tag} готов!`);
  });
} else {
  log.warn("SECOND", "Токен DISCORD_TOKEN_2 не найден.");
}

// ==========================================
// 5. ОБРАБОТКА КОМАНД В ЛС (УПРАВЛЕНИЕ ЭГОИСТОМ)
// ==========================================
const MY_ID = '1113899288192356402'; 
const SERVER_ID = '762767033943064607'; // <--- Твой ID сервера
const VOICE_ID = '1581434221245767850'; // <--- Твой ID канала

client.on('messageCreate', async (message) => {
  if (!message.channel || message.channel.type !== 'DM') return;
  if (message.author.bot) return;
  if (message.author.id !== MY_ID) return;

  // КОМАНДА: ВКЛЮЧИТЬ (!on) - ЗАХОДИТ ЭГОИСТ
  if (message.content.toLowerCase() === '!on') {
      if (!process.env.DISCORD_TOKEN_2) return message.reply('❌ Токен второго аккаунта не задан.');

      try {
          // Берем adapterCreator из кэша Эгоиста (второго клиента)
          const guild = secondClient.guilds.cache.get(SERVER_ID);
          if (!guild) return message.reply(`❌ Эгоист не видит сервер ${SERVER_ID}.`);

          // Заходим от имени Эгоиста
          joinVoiceChannel({
              channelId: VOICE_ID,
              guildId: SERVER_ID,
              adapterCreator: guild.voiceAdapterCreator,
              selfDeaf: true,
              group: secondClient.user.id // <--- ЭТО ГЛАВНОЕ: привязка к Эгоисту
          });
          message.reply('✅ Эгоист зашел в канал.');
      } catch (e) {
          message.reply('❌ Ошибка при входе: ' + e.message);
      }
  }

  // КОМАНДА: ВЫКЛЮЧИТЬ (!off) - ВЫХОДИТ ЭГОИСТ
  if (message.content.toLowerCase() === '!off') {
      // Ищем подключение именно для Эгоиста по его group
      const connection = getVoiceConnection(SERVER_ID, secondClient.user.id);
      if (connection) {
          connection.destroy();
          message.reply('🛑 Эгоист вышел из канала.');
      } else {
          message.reply('ℹ️ Эгоист и так не в канале.');
      }
  }
});

// ==========================================
// 6. ЗАПУСК ИЧИГО
// ==========================================
client.login(config.token).catch((e) => {
  log.error("BOOT", `Login gagal: ${e.message}`, e.stack);
  process.exit(1);
});

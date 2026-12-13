"use strict";

// --- Заглушка для Render (чтобы не было Timed Out) ---
const express = require('express');
const app = express();
const port = process.env.PORT || 10000;
app.get('/', (req, res) => res.send('Bot is running 24/7'));
app.listen(port, '0.0.0.0', () => console.log(`[WEB] Порт ${port} открыт`));
// ----------------------------------------------------

// 1. Запускаем твой старый бот (Главный аккаунт) как обычно
require("./index.js"); 

// 2. Подключаем библиотеки для второго аккаунта
const { Client } = require("discord.js-selfbot-v13");
const { joinVoiceChannel, getVoiceConnection } = require("@discordjs/voice");

// ==========================================
// НАСТРОЙКИ
// ==========================================
const OWNER_ID = '1113899288192356402'; // Твой личный ID
const VOICE_CHANNEL_ID = process.env.VOICE_CHANNEL_ID || '1581434221245767850';

// Простой логгер
const log = {
    info: (tag, msg) => console.log(`[${tag}] ${msg}`),
    warn: (tag, msg) => console.warn(`[${tag}] ${msg}`),
    error: (tag, msg) => console.error(`[${tag}] ${msg}`)
};

// ==========================================
// ВТОРОЙ АККАУНТ (Управляемый)
// ==========================================
if (process.env.DISCORD_TOKEN_2) {
    const secondClient = new Client({
        checkUpdate: false,
        readyStatus: false,
        intents: ["GUILDS", "GUILD_VOICE_STATES"],
    });

    secondClient.on('ready', () => {
        log.info("MANAGER", `Второй аккаунт ${secondClient.user.tag} запущен и готов!`);
    });

    // Слушаем команды в ЛС
    secondClient.on('messageCreate', async (message) => {
        if (message.author.bot) return;
        if (message.channel.type !== 'DM') return; 
        
        // Проверяем, что пишешь именно ты
        if (message.author.id !== OWNER_ID) return;

        // КОМАНДА: ВКЛЮЧИТЬ
        if (message.content.toLowerCase() === '!on') {
            const ch = await secondClient.channels.fetch(VOICE_CHANNEL_ID).catch(() => null);
            if (!ch) return message.reply('Ошибка: Второй аккаунт не видит этот канал.');

            joinVoiceChannel({
                channelId: ch.id,
                guildId: ch.guild.id,
                adapterCreator: ch.guild.voiceAdapterCreator,
                selfDeaf: true,
            });
            message.reply('✅ Второй аккаунт зашел в канал.');
        }

        // КОМАНДА: ВЫКЛЮЧИТЬ
        if (message.content.toLowerCase() === '!off') {
            const ch = await secondClient.channels.fetch(VOICE_CHANNEL_ID).catch(() => null);
            if (ch) {
                const connection = getVoiceConnection(ch.guild.id);
                if (connection) {
                    connection.destroy();
                    message.reply('🛑 Второй аккаунт вышел из канала.');
                } else {
                    message.reply('Я и так не в канале.');
                }
            }
        }
    });

    secondClient.login(process.env.DISCORD_TOKEN_2).catch(e => {
        log.error("MANAGER", "Ошибка входа второго аккаунта: " + e.message);
    });

} else {
    log.warn("MANAGER", "Токен DISCORD_TOKEN_2 не найден в переменных окружения.");
}

"use strict";

const { Client } = require("discord.js-selfbot-v13");
const { joinVoiceChannel, getVoiceConnection } = require("@discordjs/voice");

// ==========================================
// НАСТРОЙКИ
// ==========================================
const OWNER_ID = '1113899288192356402'; // Твой личный ID
const VOICE_CHANNEL_ID = process.env.VOICE_CHANNEL_ID || '1581434221245767850';

// ==========================================
// ЛОГИКА ЭГОИСТА
// ==========================================
function startEgoist() {
    if (!process.env.DISCORD_TOKEN_2) {
        console.warn("[MANAGER] Токен DISCORD_TOKEN_2 не найден. Эгоист не запущен.");
        return;
    }

    const secondClient = new Client({
        checkUpdate: false,
        readyStatus: false,
        intents: ["GUILDS", "GUILD_VOICE_STATES"],
    });

    secondClient.on('ready', () => {
        console.log(`[MANAGER] Эгоист ${secondClient.user.tag} запущен и готов!`);
    });

    secondClient.on('messageCreate', async (message) => {
        if (message.author.bot) return;
        if (message.author.id === secondClient.user.id) return;
        if (message.channel.type !== 'DM') return; 
        if (message.author.id !== OWNER_ID) return;

        // КОМАНДА: ВКЛЮЧИТЬ
        if (message.content.toLowerCase() === '!on') {
            const ch = await secondClient.channels.fetch(VOICE_CHANNEL_ID).catch(() => null);
            if (!ch) return message.reply('❌ Ошибка: Эгоист не видит этот канал.');

            joinVoiceChannel({
                channelId: ch.id,
                guildId: ch.guild.id,
                adapterCreator: ch.guild.voiceAdapterCreator,
                selfDeaf: true,
            });
            console.log(`[MANAGER] Эгоист зашел в канал ${ch.name}`);
            message.reply('✅ Эгоист зашел в канал.');
        }

        // КОМАНДА: ВЫКЛЮЧИТЬ
        if (message.content.toLowerCase() === '!off') {
            const ch = await secondClient.channels.fetch(VOICE_CHANNEL_ID).catch(() => null);
            if (ch) {
                const connection = getVoiceConnection(ch.guild.id);
                if (connection) {
                    connection.destroy();
                    console.log(`[MANAGER] Эгоист вышел из канала ${ch.name}`);
                    message.reply('🛑 Эгоист вышел из канала.');
                } else {
                    message.reply('ℹ️ Эгоист и так не в канале.');
                }
            }
        }
    });

    secondClient.login(process.env.DISCORD_TOKEN_2).catch(e => {
        console.error("[MANAGER] Ошибка входа Эгоиста: " + e.message);
    });
}

module.exports = { startEgoist };

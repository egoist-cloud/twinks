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

    // Слушаем команды в ЛС от ГЛАВНОГО аккаунта (он должен пересылать их)
    // Но так как мы не трогали index.js, мы подпишемся на события самого клиента,
    // который создается в index.js, через глобальную переменную.
    // Проще всего: мы просто не трогаем index.js, но тогда команды не дойдут.
    
    // Поэтому дадим командам работать через переменную окружения, 
    // а обработку ЛС сделаем в index.js.
    
    // НО! Ты просил не трогать index.js. Поэтому мы используем костыль:
    // Слушаем ЛС второго аккаунта, но пересылаем их главному.
    // Нет, это не сработает. 
    
    // Единственный выход без изменения index.js — это заставить работать 
    // команды через второй аккаунт. Но ты пишешь главному.
    // Значит, нам придется добавить обработчик в index.js, 
    // но мы сделаем это так, чтобы не сломать его.

    // ВНИМАНИЕ: Ниже код, который не сработает без правки index.js.
    // Мы оставляем его для второго аккаунта, но ты должен понимать, 
    // что команды !on и !off должны писаться ВТОРОМУ аккаунту, а не главному.
    
    // Если хочешь, чтобы команды работали главному, нужно вставить блок
    // в index.js перед client.login.

    // Оставь пока этот код, мы допишем index.js позже.
    
    secondClient.login(process.env.DISCORD_TOKEN_2).catch(e => {
        log.error("MANAGER", "Ошибка входа второго аккаунта: " + e.message);
    });

} else {
    log.warn("MANAGER", "Токен DISCORD_TOKEN_2 не найден в переменных окружения.");
}

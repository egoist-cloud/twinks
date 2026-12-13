"use strict";

// Заглушка для Render (чтобы не было Timed Out)
const express = require('express');
const app = express();
const port = process.env.PORT || 10000;
app.get('/', (req, res) => res.send('Bot is running 24/7'));
app.listen(port, '0.0.0.0', () => console.log(`[WEB] Порт ${port} открыт`));

// Запускаем основной бот
require("./index.js");

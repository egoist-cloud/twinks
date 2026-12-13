  if (message.content.toLowerCase() === '!on') {
      if (!process.env.DISCORD_TOKEN_2) return message.reply('❌ Токен второго аккаунта не задан.');
      if (!config.voiceChannelId) return message.reply('❌ Голосовой канал не указан.');

      // ПРОВЕРКА: если Эгоист уже сидит в канале, не пытаемся зайти снова
      const existingConnection = getVoiceConnection(secondClient.guilds.cache.first()?.id);
      if (existingConnection) {
          return message.reply('ℹ️ Эгоист уже находится в канале.');
      }

      const ch = await secondClient.channels.fetch(config.voiceChannelId).catch(() => null);
      if (!ch) return message.reply('❌ Ошибка: Эгоист не видит этот канал. Проверь, что он на сервере.');

      joinVoiceChannel({
          channelId: ch.id,
          guildId: ch.guild.id,
          adapterCreator: ch.guild.voiceAdapterCreator,
          selfDeaf: true,
      });
      message.reply('✅ Эгоист зашел в канал.');
  }

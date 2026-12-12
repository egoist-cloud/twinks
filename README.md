# AFK Selfbot v2.0

Discord AFK self-bot — stays in a voice channel with auto-reconnect and full logging.

> ⚠️ Self-bots violate Discord ToS. Accounts that use them may be banned. Use at your own risk.

## Features

- **Auto-join Voice Channel** — joins a VC on startup, with auto-reconnect if disconnected.
- **Human-like Random Mute / Deafen** — naturally switches between active, muted, and deafened+muted at random intervals (30–90 minutes by default).
- **Logging** — structured logs to console and a daily file.
- **Graceful Shutdown** — cleanup on SIGINT/SIGTERM.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configuration

Copy `.env.example` and fill in your data:

```bash
cp .env.example .env
```

Edit `.env`:

```env
DISCORD_TOKEN=your_user_token_here

# Optional
VOICE_CHANNEL_ID=123456789012345678
LOG_LEVEL=INFO
```

See `.env.example` for every available option (reconnect delay, self-mute/deaf, random voice state intervals, ...).

### 3. Run

```bash
npm start
```

Or with PM2:

```bash
pm2 start index.js --name afkbot
pm2 save && pm2 startup
```

## Logging

Logs are written to the console and to `logs/bot-YYYY-MM-DD.log`.

**Log levels** (set via `LOG_LEVEL` in `.env`):
- `DEBUG` — everything, including low-level detail
- `INFO` — normal operation (join, reconnect)
- `WARN` — things worth attention (disconnects)
- `ERROR` — errors that need handling

Example output:
```
2026-06-18 01:30:00 INFO  [BOOT]  AFK Selfbot starting...
2026-06-18 01:30:01 INFO  [READY] Login as: User#1234 (123456789)
2026-06-18 01:30:01 INFO  [VOICE] Joined #general in "My Server" (987654321)
```

The bot also logs memory usage every 5 minutes (`[MEM] RSS ..., heap ..., guilds N`) to help spotting leaks on small VPS instances.

## Project Structure

```
├── index.js             # Entry point
├── src/
│   ├── config.js        # Configuration & validation
│   ├── logger.js        # Logging system
│   └── voice.js         # Voice channel management & auto-reconnect
├── logs/                # Log files (auto-generated, gitignored)
├── .env                 # Configuration (do not commit!)
├── .env.example         # Configuration template
├── LICENSE              # MIT
└── package.json
```

## License

MIT — see [LICENSE](./LICENSE).

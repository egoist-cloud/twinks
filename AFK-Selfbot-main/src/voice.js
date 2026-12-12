"use strict";

const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus, VoiceConnectionDisconnectReason } = require("@discordjs/voice");
const { getLogger } = require("./logger");
const { config }    = require("./config");

const log = getLogger();

// ─── State ───────────────────────────────────────────────────────────────────

let currentVC      = config.voiceChannelId;
let currentGuildId = null;
let reconnTimer    = null;
let randomTimer    = null;
let reconnCount    = 0;
let lastJoinTime   = null;
let selfMute       = config.voiceSelfMute;
let selfDeaf       = config.voiceSelfDeaf;

// Kombinasi state alami seperti client Discord (deafen selalu disertai mute)
const VOICE_STATES = [
  { label: "Aktif (Unmute & Undeaf)", selfMute: false, selfDeaf: false },
  { label: "Mute",                    selfMute: true,  selfDeaf: false },
  { label: "Deafen & Mute",           selfMute: true,  selfDeaf: true  },
];

// ─── Getters ─────────────────────────────────────────────────────────────────

function getState() {
  return { currentVC, currentGuildId, reconnCount, lastJoinTime, selfMute, selfDeaf, isReconnecting: reconnTimer !== null };
}

// ─── Join Voice Channel ──────────────────────────────────────────────────────

async function joinVC(client, channelId) {
  try {
    const ch = await client.channels.fetch(channelId);

    if (!ch) {
      log.warn("VOICE", `Channel ${channelId} tidak ditemukan.`);
      return `❌ Channel \`${channelId}\` tidak ditemukan.`;
    }

    if (ch.type !== "GUILD_VOICE" && ch.type !== "GUILD_STAGE_VOICE") {
      log.warn("VOICE", `Channel ${ch.name} bukan voice channel (type: ${ch.type}).`);
      return `❌ \`${ch.name}\` bukan voice channel.`;
    }

    const conn = joinVoiceChannel({
      channelId: ch.id,
      guildId:   ch.guild.id,
      adapterCreator: ch.guild.voiceAdapterCreator,
      selfMute,
      selfDeaf,
    });

    // Attach listeners setiap kali join (menggantikan listener lama jika ada)
    currentVC      = channelId;
    currentGuildId = ch.guild.id;
    lastJoinTime   = new Date();

    _attachConnectionListeners(client, conn, ch);
    scheduleRandomState();

    log.info("VOICE", `Joined #${ch.name} di server "${ch.guild.name}" (${ch.id}) [Mute: ${selfMute}, Deaf: ${selfDeaf}]`);
    return `✅ Join: **#${ch.name}** (${ch.guild.name})`;

  } catch (e) {
    log.error("VOICE", `Gagal join channel ${channelId}: ${e.message}`, e.stack);
    return `❌ Gagal join: ${e.message}`;
  }
}

// ─── Connection Event Listeners ──────────────────────────────────────────────

const DISCONNECT_REASON_LABEL = {
  [VoiceConnectionDisconnectReason.WebSocketClose]:    "WebSocket ditutup oleh Discord",
  [VoiceConnectionDisconnectReason.AdapterUnavailable]:"Adapter tidak tersedia (server Discord error)",
  [VoiceConnectionDisconnectReason.EndpointRemoved]:   "Endpoint dihapus oleh Discord",
  [VoiceConnectionDisconnectReason.Manual]:            "Disconnect manual",
};

function _attachConnectionListeners(client, conn, ch) {
  // Hindari duplikasi listener
  conn.removeAllListeners(VoiceConnectionStatus.Disconnected);
  conn.removeAllListeners(VoiceConnectionStatus.Destroyed);
  conn.removeAllListeners(VoiceConnectionStatus.Ready);

  conn.on(VoiceConnectionStatus.Ready, () => {
    log.info("VOICE", `Koneksi WebSocket ke voice server siap (#${ch.name} — ${ch.guild.name})`);
    scheduleRandomState();
  });

  conn.on(VoiceConnectionStatus.Disconnected, (oldState, newState) => {
    clearRandomStateTimer();
    const reason      = newState.reason;
    const closeCode   = newState.closeCode;
    const reasonLabel = DISCONNECT_REASON_LABEL[reason] ?? `Unknown (${reason})`;
    const detail      = closeCode ? ` [close code: ${closeCode}]` : "";

    log.warn("VOICE", `Koneksi voice terputus: ${reasonLabel}${detail}`);
    log.warn("VOICE", `Channel: #${ch.name} | Server: ${ch.guild.name}`);

    if (reason === VoiceConnectionDisconnectReason.WebSocketClose && closeCode === 4014) {
      // Kode 4014 = dikick dari channel / bot tidak punya izin
      log.warn("VOICE", "Disconnect karena dikick dari VC atau kehilangan izin. Tidak reconnect.");
      return;
    }

    scheduleReconnect(client);
  });

  conn.on(VoiceConnectionStatus.Destroyed, () => {
    clearRandomStateTimer();
    log.warn("VOICE", `VoiceConnection ke #${ch.name} (${ch.guild.name}) dihancurkan.`);
  });

  if (conn.state.status === VoiceConnectionStatus.Ready) {
    scheduleRandomState();
  }
}

// ─── Auto-Reconnect ─────────────────────────────────────────────────────────

function scheduleReconnect(client) {
  if (!currentVC || reconnTimer) return;

  log.info("VOICE", `Auto-reconnect dijadwalkan dalam ${config.reconnectDelay}ms...`);

  reconnTimer = setTimeout(async () => {
    reconnTimer = null;
    reconnCount++;
    log.info("VOICE", `Reconnect attempt #${reconnCount} ke channel ${currentVC}...`);
    const result = await joinVC(client, currentVC);
    log.info("VOICE", `Reconnect result: ${result}`);
  }, config.reconnectDelay);
}

// ─── Random Human-like Voice State ───────────────────────────────────────────

function clearRandomStateTimer() {
  if (randomTimer) {
    clearTimeout(randomTimer);
    randomTimer = null;
  }
}

function pickNextVoiceState(currMute, currDeaf) {
  const candidates = VOICE_STATES.filter(
    (s) => s.selfMute !== currMute || s.selfDeaf !== currDeaf,
  );
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function getRandomDelayMs() {
  const minMs = config.voiceRandomMinMinutes * 60 * 1000;
  const maxMs = config.voiceRandomMaxMinutes * 60 * 1000;
  return Math.round(minMs + Math.random() * (maxMs - minMs));
}

function isConnectionActive(conn) {
  return (
    Boolean(conn) &&
    conn.state.status !== VoiceConnectionStatus.Destroyed &&
    conn.state.status !== VoiceConnectionStatus.Disconnected
  );
}

function sendVoiceStateUpdate(conn, channelId, nextMute, nextDeaf) {
  if (conn.state.status === VoiceConnectionStatus.Ready) {
    return conn.rejoin({ channelId, selfMute: nextMute, selfDeaf: nextDeaf });
  }
  if (typeof conn.state.adapter?.sendPayload !== "function") {
    return false;
  }
  Object.assign(conn.joinConfig, { channelId, selfMute: nextMute, selfDeaf: nextDeaf });
  return conn.state.adapter.sendPayload({
    op: 4,
    d: {
      guild_id: currentGuildId,
      channel_id: channelId,
      self_mute: nextMute,
      self_deaf: nextDeaf,
    },
  });
}

function applyRandomVoiceState() {
  const conn = currentGuildId ? getVoiceConnection(currentGuildId) : null;
  if (!isConnectionActive(conn)) return false;

  const next = pickNextVoiceState(selfMute, selfDeaf);
  const channelId = currentVC || conn.joinConfig.channelId;

  const ok = sendVoiceStateUpdate(conn, channelId, next.selfMute, next.selfDeaf);

  if (!ok) {
    log.warn("VOICE", "Gagal mengirim update status mute/deafen acak.");
    return false;
  }

  selfMute = next.selfMute;
  selfDeaf = next.selfDeaf;
  log.info("VOICE", `Status acak diubah: ${next.label} [Mute: ${selfMute}, Deaf: ${selfDeaf}]`);
  return true;
}

function scheduleRandomState() {
  if (!config.voiceRandomState || randomTimer || !currentGuildId) return;

  const conn = getVoiceConnection(currentGuildId);
  if (!isConnectionActive(conn)) return;

  const delayMs = getRandomDelayMs();
  const delayMin = (delayMs / 60000).toFixed(1);
  log.debug("VOICE", `Perubahan status acak berikutnya dalam ${delayMin} menit.`);

  randomTimer = setTimeout(() => {
    randomTimer = null;
    applyRandomVoiceState();
    scheduleRandomState();
  }, delayMs);
}

// ─── Voice State Update Handler ──────────────────────────────────────────────

function handleVoiceStateUpdate(client, oldState, newState) {
  if (oldState.id !== client.user?.id) return;

  const wasInVC   = oldState.channelId;
  const nowInVC   = newState.channelId;
  const oldChName = oldState.channel?.name ?? wasInVC;
  const newChName = newState.channel?.name ?? nowInVC;

  if (wasInVC && !nowInVC) {
    clearRandomStateTimer();
    log.warn("VOICE", `Keluar dari VC #${oldChName} (${oldState.guild?.name}). Penyebab: dipindah/dikick/koneksi putus.`);
    scheduleReconnect(client);

  } else if (wasInVC && nowInVC && wasInVC !== nowInVC) {
    log.info("VOICE", `Dipindah dari #${oldChName} → #${newChName} (${newState.guild?.name}).`);
    currentVC = nowInVC;
    if (newState.guild?.id) currentGuildId = newState.guild.id;

  } else if (!wasInVC && nowInVC) {
    log.debug("VOICE", `Voice state: joined #${newChName}.`);
    scheduleRandomState();
  }
}

// ─── Cleanup ─────────────────────────────────────────────────────────────────

function cleanup() {
  clearRandomStateTimer();

  if (reconnTimer) {
    clearTimeout(reconnTimer);
    reconnTimer = null;
    log.debug("VOICE", "Reconnect timer dibersihkan.");
  }

  const guildId = currentGuildId;
  if (guildId) {
    const conn = getVoiceConnection(guildId);
    if (conn) {
      conn.destroy();
      log.debug("VOICE", "VoiceConnection dihancurkan saat shutdown.");
    }
  }
}

module.exports = { joinVC, scheduleReconnect, handleVoiceStateUpdate, getState, cleanup, pickNextVoiceState };

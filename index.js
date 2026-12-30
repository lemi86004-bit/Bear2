require('dotenv').config();
const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes, EmbedBuilder } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus, getVoiceConnection } = require('@discordjs/voice');
const { spawn } = require('child_process');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages] });
let queue = [];
let player = createAudioPlayer();
let connection = null;
let isPlaying = false;

async function playNext(interaction) {
  if (queue.length === 0) { isPlaying = false; return; }
  isPlaying = true;
  const song = queue[0];
  try {
    const ytdlp = spawn('yt-dlp', ['-f', 'bestaudio', '-o', '-', song.url]);
    const resource = createAudioResource(ytdlp.stdout, { inlineVolume: true });
    resource.volume.setVolume(0.5);
    player.play(resource);
    const embed = new EmbedBuilder().setColor(0x00FF00).setTitle('🎵 Đang phát').setDescription(`**${song.title}**\nYêu cầu bởi: ${song.requester}`).setFooter({ text: `Còn ${queue.length - 1} bài trong hàng đợi` });
    if (interaction) await interaction.followUp({ embeds: [embed] }).catch(()=>{});
  } catch (e) { queue.shift(); playNext(interaction); }
}
player.on(AudioPlayerStatus.Idle, () => { queue.shift(); playNext(null); });
player.on('error', () => { queue.shift(); playNext(null); });

client.once('ready', async () => {
const ch = client.channels.cache.get('1584983956619534427');  console.log(`Bot online: ${client.user.tag}`);  const ch = client.channels.cache.get('1584983956619534427');
  if (ch) {
    connection = joinVoiceChannel({
      channelId: '1584983956619534427',
      guildId: '1580340403444654083',
      adapterCreator: ch.guild.voiceAdapterCreator,
      selfDeaf: true,
    });
    connection.subscribe(player);
  }
  const commands = [
    new SlashCommandBuilder().setName('play').setDescription('Phát nhạc YouTube').addStringOption(o => o.setName('bai').setDescription('Tên bài hoặc link YouTube').setRequired(true)),
    new SlashCommandBuilder().setName('skip').setDescription('Bỏ qua bài hiện tại'),
    new SlashCommandBuilder().setName('stop').setDescription('Dừng nhạc và rời kênh'),
    new SlashCommandBuilder().setName('queue').setDescription('Xem hàng đợi'),
  ].map(c => c.toJSON());
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
  console.log('Đã đăng lệnh slash');
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === 'play') {
    const query = interaction.options.getString('bai');
    const voiceChannel = interaction.member.voice.channel;
    if (!voiceChannel) return interaction.reply({ content: '❌ Ngài phải vào kênh voice trước!', ephemeral: true });
    await interaction.deferReply();
    try {
      const search = spawn('yt-dlp', ['ytsearch1:' + query, '--print', '%(title)s|||%(webpage_url)s']);
      let out = '';
      search.stdout.on('data', d => out += d.toString());
      search.on('close', async () => {
        const parts = out.trim().split('|||');
        if (!parts[0]) return interaction.followUp('❌ Không tìm thấy bài này!');
        const song = { title: parts[0], url: parts[1] || query, requester: interaction.user.username };
        queue.push(song);
        if (!connection) {
          connection = joinVoiceChannel({ channelId: voiceChannel.id, guildId: interaction.guild.id, adapterCreator: interaction.guild.voiceAdapterCreator });
          connection.subscribe(player);
        }
        if (!isPlaying) { await playNext(interaction); }
        else { await interaction.followUp(`✅ Đã thêm vào hàng đợi: **${song.title}**`); }
      });
    } catch (e) { await interaction.followUp('❌ Lỗi khi tìm bài!'); }
  }
  if (interaction.commandName === 'skip') {
    if (!isPlaying) return interaction.reply('❌ Không có bài nào đang phát!');
    await interaction.reply('⏭️ Đã bỏ qua!');
    player.stop();
  }
  if (interaction.commandName === 'stop') {
    queue = []; isPlaying = false; player.stop();
    const conn = getVoiceConnection(interaction.guild.id);
    if (conn) conn.destroy(); connection = null;
    await interaction.reply('⏹️ Đã dừng và rời kênh!');
  }
  if (interaction.commandName === 'queue') {
    if (queue.length === 0) return interaction.reply('📭 Hàng đợi trống!');
    const list = queue.map((s, i) => `${i === 0 ? '▶️' : `${i}.`} ${s.title}`).join('\n').slice(0, 1900);
    await interaction.reply(`🎵 **Hàng đợi:**\n${list}`);
  }
});
client.on('voiceStateUpdate', (oldState, newState) => {
  if (oldState.member.id === client.user.id && !newState.channelId) {
    const ch2 = client.channels.cache.get('1584983956619534427');
    if (ch2) {
      connection = joinVoiceChannel({
        channelId: '1584983956619534427',
        guildId: '1580340403444654083',
        adapterCreator: ch2.guild.voiceAdapterCreator,
        selfDeaf: true,
      });
      connection.subscribe(player);
    }
  }
});
client.login(process.env.DISCORD_TOKEN);

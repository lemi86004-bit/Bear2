const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus, VoiceConnectionStatus } = require('@discordjs/voice');
const play = require('play-dl');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

const VOICE_CHANNEL_ID = '1584983956619534427';
const GUILD_ID = '1580340403444654083';

let queue = [];
let connection = null;
const player = createAudioPlayer();

async function join247() {
  const ch = client.channels.cache.get(VOICE_CHANNEL_ID);
  if (!ch) return;
  connection = joinVoiceChannel({
    channelId: VOICE_CHANNEL_ID,
    guildId: GUILD_ID,
    adapterCreator: ch.guild.voiceAdapterCreator,
    selfDeaf: true,
  });
  connection.subscribe(player);
  connection.on(VoiceConnectionStatus.Disconnected, () => {
    setTimeout(() => join247(), 5000);
  });
}

async function playNext() {
  if (queue.length === 0) return;
  const song = queue[0];
  try {
    const stream = await play.stream(song.url);
    const resource = createAudioResource(stream.stream, { inputType: stream.type });
    player.play(resource);
    console.log(`Dang phat: ${song.title}`);
  } catch (e) {
    console.log('Loi phat:', e);
    queue.shift();
    playNext();
  }
}

player.on(AudioPlayerStatus.Idle, () => {
  queue.shift();
  playNext();
});

player.on('error', (e) => {
  console.log('Player loi:', e);
  queue.shift();
  playNext();
});

client.once('ready', async () => {
  console.log(`Bot online: ${client.user.tag}`);
  await join247();
  console.log('Da vao voice 24/7!');
});

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return;
  if (!msg.content.startsWith('!')) return;

  const args = msg.content.slice(1).trim().split(/ +/);
  const cmd = args.shift().toLowerCase();

  if (cmd === 'play') {
    const query = args.join(' ');
    if (!query) return msg.reply('Go ten bai hoac link YouTube!');

    const embed = new EmbedBuilder()
      .setTitle('Dang tim nhac...')
      .setDescription('Ten bai hoac link YouTube')
      .setFooter({ text: `Yeu cau boi: ${msg.author.username}` });

    const m = await msg.reply({ embeds: [embed] });

    try {
      let url = query;
      let title = query;
      if (!query.startsWith('http')) {
        const results = await play.search(query, { limit: 1 });
        if (results.length === 0) return m.edit('Khong tim thay bai!');
        url = results[0].url;
        title = results[0].title;
      } else {
        const info = await play.video_info(url);
        title = info.video_details.title;
      }

      queue.push({ url, title, requester: msg.author.username });
      m.edit(`Da them vao hang doi: **${title}**`);
      if (queue.length === 1) playNext();
    } catch (e) {
      console.log(e);
      m.edit('Loi khi tim bai!');
    }
  }

  if (cmd === 'skip') {
    player.stop();
    msg.reply('Da skip!');
  }

  if (cmd === 'queue') {
    if (queue.length === 0) return msg.reply('Hang doi trong!');
    msg.reply(queue.map((s, i) => `${i + 1}. ${s.title}`).join('\n'));
  }

  if (cmd === 'stop') {
    queue = [];
    player.stop();
    msg.reply('Da dung!');
  }
});

client.login(process.env.TOKEN);

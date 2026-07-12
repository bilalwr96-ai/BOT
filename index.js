require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  StringSelectMenuBuilder,
  ActionRowBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const { getCharacter, setCharacter, deleteCharacter } = require('./characterManager');

const REVIEW_CHANNEL_ID = process.env.REVIEW_CHANNEL_ID;
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message],
});

// ---------- أدوات مساعدة ----------

function timeout(ms) {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

async function askText(dmChannel, userId, question) {
  await dmChannel.send({ embeds: [new EmbedBuilder().setColor(0x5865f2).setDescription(question)] });

  const collected = await dmChannel.awaitMessages({
    filter: (m) => m.author.id === userId,
    max: 1,
    time: 5 * 60 * 1000,
  });

  if (!collected || collected.size === 0) return null;
  return collected.first().content.trim();
}

async function askImage(dmChannel, userId, question) {
  await dmChannel.send({ embeds: [new EmbedBuilder().setColor(0x5865f2).setDescription(question)] });

  const collected = await dmChannel.awaitMessages({
    filter: (m) => m.author.id === userId,
    max: 1,
    time: 5 * 60 * 1000,
  });

  if (!collected || collected.size === 0) return null;
  const msg = collected.first();

  const attachment = msg.attachments.find((a) => a.contentType && a.contentType.startsWith('image/'));
  if (attachment) return attachment.url;

  // إذا أرسل رابط صورة بدل ملف مرفق
  if (/^https?:\/\/.+\.(png|jpe?g|gif|webp)/i.test(msg.content.trim())) {
    return msg.content.trim();
  }

  return 'INVALID';
}

function buildReviewEmbed(character) {
  return new EmbedBuilder()
    .setColor(0xf1c40f)
    .setTitle('📋 طلب شخصية جديد')
    .setThumbnail(character.imageUrl)
    .setImage(character.imageUrl)
    .addFields(
      { name: 'الاسم', value: character.name || '—', inline: true },
      { name: 'العمر', value: character.age || '—', inline: true },
      { name: 'الطموح', value: character.ambition || '—' },
      { name: 'الوظيفة المستقبلية', value: character.job || '—' },
      { name: 'قصة الشخصية', value: character.story || '—' },
      { name: 'الحالة', value: '🕒 قيد المراجعة' }
    )
    .setFooter({ text: `صاحب الطلب: ${character.username} | ${character.userId}` })
    .setTimestamp();
}

function buildReviewRow(userId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`review_${userId}`)
      .setPlaceholder('اتخاذ إجراء بخصوص الطلب')
      .addOptions(
        { label: 'قبول', value: 'accept', emoji: '✅' },
        { label: 'رفض', value: 'reject', emoji: '❌' }
      )
  );
}

function buildPublicCharacterEmbed(character) {
  return new EmbedBuilder()
    .setColor(0x2ecc71)
    .setTitle(`🎭 شخصية: ${character.name}`)
    .setThumbnail(character.imageUrl)
    .setImage(character.imageUrl)
    .addFields(
      { name: 'العمر', value: character.age || '—', inline: true },
      { name: 'الطموح', value: character.ambition || '—' },
      { name: 'الوظيفة المستقبلية', value: character.job || '—' },
      { name: 'قصة الشخصية', value: character.story || '—' }
    )
    .setFooter({ text: `مالك الشخصية: ${character.username}` });
}

// ---------- تدفق إنشاء الشخصية عبر الخاص ----------

async function startCharacterCreation(user) {
  let dmChannel;
  try {
    dmChannel = await user.createDM();
  } catch (e) {
    return { ok: false, reason: 'لا يمكنني إرسال رسالة خاصة لك. تأكد أن الخاص مفتوح لأعضاء السيرفر.' };
  }

  try {
    await dmChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('📝 إنشاء شخصية جديدة')
          .setDescription('سأسألك بعض الأسئلة لإنشاء شخصيتك. لديك 5 دقائق للرد على كل سؤال.'),
      ],
    });
  } catch (e) {
    return { ok: false, reason: 'لا يمكنني إرسال رسالة خاصة لك. تأكد أن الخاص مفتوح لأعضاء السيرفر.' };
  }

  const name = await askText(dmChannel, user.id, '1️⃣ ما اسم شخصيتك؟');
  if (!name) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };

  const age = await askText(dmChannel, user.id, '2️⃣ كم عمر الشخصية؟');
  if (!age) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };

  const ambition = await askText(dmChannel, user.id, '3️⃣ ما طموح الشخصية؟');
  if (!ambition) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };

  const job = await askText(dmChannel, user.id, '4️⃣ ما وظيفتها المستقبلية؟');
  if (!job) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };

  const story = await askText(dmChannel, user.id, '5️⃣ اكتب قصة الشخصية:');
  if (!story) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };

  let imageUrl = null;
  while (!imageUrl) {
    const result = await askImage(dmChannel, user.id, '6️⃣ أرسل صورة (رفع ملف) تمثل شخصيتك:');
    if (!result) return { ok: false, reason: 'انتهت المهلة. حاول مرة أخرى من القائمة.' };
    if (result === 'INVALID') {
      await dmChannel.send('⚠️ لم أستلم صورة صالحة، أرسل ملف صورة (png/jpg/webp/gif).');
      continue;
    }
    imageUrl = result;
  }

  const character = {
    userId: user.id,
    username: user.tag,
    name,
    age,
    ambition,
    job,
    story,
    imageUrl,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  setCharacter(user.id, character);

  await dmChannel.send({
    embeds: [
      new EmbedBuilder()
        .setColor(0x2ecc71)
        .setDescription('✅ تم إرسال طلبك إلى روم طلبات الشخصيات، انتظر الموافقة.'),
    ],
  });

  return { ok: true, character };
}

// ---------- الأحداث ----------

client.once('ready', () => {
  console.log(`✅ تم تسجيل الدخول باسم ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  try {
    // ---- الأوامر السلاش ----
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'menu') {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
          return interaction.reply({ content: '❌ هذا الأمر للإدارة فقط.', ephemeral: true });
        }

        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('🎭 نظام الشخصيات')
          .setDescription('اختر من القائمة أدناه:\n\n**إنشاء شخصية** — ابدأ إنشاء شخصية جديدة عبر الخاص\n**عرض شخصيتي** — اطّلع على حالة شخصيتك الحالية');

        const row = new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId('character_menu')
            .setPlaceholder('اختر إجراء...')
            .addOptions(
              { label: 'إنشاء شخصية', value: 'create_character', emoji: '📝' },
              { label: 'عرض شخصيتي', value: 'view_character', emoji: '👤' }
            )
        );

        return interaction.reply({ embeds: [embed], components: [row] });
      }

      if (interaction.commandName === 'شخصية_عامة') {
        const target = interaction.options.getUser('العضو') || interaction.user;
        const character = getCharacter(target.id);

        if (!character || character.status !== 'accepted') {
          return interaction.reply({
            content: target.id === interaction.user.id
              ? '❌ ليس لديك شخصية مقبولة بعد.'
              : '❌ هذا العضو ليس لديه شخصية مقبولة.',
            ephemeral: true,
          });
        }

        return interaction.reply({ embeds: [buildPublicCharacterEmbed(character)] });
      }
    }

    // ---- قائمة إنشاء/عرض الشخصية ----
    if (interaction.isStringSelectMenu() && interaction.customId === 'character_menu') {
      const choice = interaction.values[0];

      if (choice === 'create_character') {
        const existing = getCharacter(interaction.user.id);
        if (existing && existing.status === 'pending') {
          return interaction.reply({ content: '⏳ لديك طلب شخصية قيد المراجعة بالفعل.', ephemeral: true });
        }
        if (existing && existing.status === 'accepted') {
          return interaction.reply({ content: '✅ لديك شخصية مقبولة بالفعل. استخدم /شخصية_عامة لعرضها.', ephemeral: true });
        }

        await interaction.reply({ content: '📩 تحقق من رسائلك الخاصة لإكمال إنشاء الشخصية.', ephemeral: true });

        const result = await startCharacterCreation(interaction.user);

        if (!result.ok) {
          const dm = await interaction.user.createDM().catch(() => null);
          if (dm) await dm.send(`❌ ${result.reason}`).catch(() => {});
          return;
        }

        // إرسال الطلب لروم المراجعة
        if (REVIEW_CHANNEL_ID) {
          const reviewChannel = await client.channels.fetch(REVIEW_CHANNEL_ID).catch(() => null);
          if (reviewChannel) {
            await reviewChannel.send({
              embeds: [buildReviewEmbed(result.character)],
              components: [buildReviewRow(interaction.user.id)],
            });
          }
        }
        return;
      }

      if (choice === 'view_character') {
        const character = getCharacter(interaction.user.id);
        if (!character) {
          return interaction.reply({ content: 'ليس لديك أي طلب شخصية حتى الآن.', ephemeral: true });
        }

        const statusText = {
          pending: '🕒 قيد المراجعة',
          accepted: '✅ مقبولة',
          rejected: '❌ مرفوضة',
        }[character.status] || character.status;

        const embed = buildPublicCharacterEmbed(character).setDescription(`الحالة: ${statusText}`);
        return interaction.reply({ embeds: [embed], ephemeral: true });
      }
    }

    // ---- قبول / رفض الطلب من روم المراجعة ----
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('review_')) {
      const targetUserId = interaction.customId.replace('review_', '');

      const isStaff =
        interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
        (STAFF_ROLE_ID && interaction.member.roles.cache.has(STAFF_ROLE_ID));

      if (!isStaff) {
        return interaction.reply({ content: '❌ ليس لديك صلاحية اتخاذ هذا الإجراء.', ephemeral: true });
      }

      const character = getCharacter(targetUserId);
      if (!character) {
        return interaction.reply({ content: '⚠️ لم أعثر على هذا الطلب (ربما حُذف).', ephemeral: true });
      }

      const decision = interaction.values[0]; // accept | reject
      character.status = decision === 'accept' ? 'accepted' : 'rejected';
      character.reviewedBy = interaction.user.tag;
      character.reviewedAt = new Date().toISOString();
      setCharacter(targetUserId, character);

      const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0]).setColor(
        decision === 'accept' ? 0x2ecc71 : 0xe74c3c
      );

      const fields = updatedEmbed.data.fields.filter((f) => f.name !== 'الحالة');
      fields.push({
        name: 'الحالة',
        value:
          decision === 'accept'
            ? `✅ مقبولة بواسطة ${interaction.user.tag}`
            : `❌ مرفوضة بواسطة ${interaction.user.tag}`,
      });
      updatedEmbed.setFields(fields);

      await interaction.update({ embeds: [updatedEmbed], components: [] });

      // إشعار صاحب الطلب بالخاص
      const owner = await client.users.fetch(targetUserId).catch(() => null);
      if (owner) {
        const dm = await owner.createDM().catch(() => null);
        if (dm) {
          if (decision === 'accept') {
            await dm
              .send(`✅ تم قبول شخصيتك **${character.name}**! يمكنك عرضها بأمر /شخصية_عامة`)
              .catch(() => {});
          } else {
            await dm
              .send(`❌ تم رفض طلب شخصيتك **${character.name}**. يمكنك تعديلها وإعادة المحاولة من القائمة.`)
              .catch(() => {});
            deleteCharacter(targetUserId); // للسماح بإعادة المحاولة
          }
        }
      }
    }
  } catch (err) {
    console.error('حدث خطأ أثناء معالجة تفاعل:', err);
  }
});

client.login(process.env.DISCORD_TOKEN);

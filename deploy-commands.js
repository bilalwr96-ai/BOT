require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('menu')
    .setDescription('إرسال قائمة إنشاء الشخصيات في هذا الروم (للإدارة فقط)'),

  new SlashCommandBuilder()
    .setName('شخصية_عامة')
    .setDescription('عرض شخصيتك المقبولة')
    .addUserOption(opt =>
      opt.setName('العضو')
        .setDescription('اختياري: اعرض شخصية عضو آخر')
        .setRequired(false)
    ),
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('⏳ جاري تسجيل الأوامر...');

    if (process.env.GUILD_ID) {
      // تسجيل فوري على سيرفر واحد (أسرع، مفضّل أثناء التطوير)
      await rest.put(
        Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID),
        { body: commands }
      );
      console.log('✅ تم تسجيل الأوامر على السيرفر المحدد بنجاح.');
    } else {
      // تسجيل عام (يأخذ حتى ساعة ليظهر على كل السيرفرات)
      await rest.put(
        Routes.applicationCommands(process.env.CLIENT_ID),
        { body: commands }
      );
      console.log('✅ تم تسجيل الأوامر عالميًا بنجاح.');
    }
  } catch (error) {
    console.error('❌ خطأ أثناء تسجيل الأوامر:', error);
  }
})();

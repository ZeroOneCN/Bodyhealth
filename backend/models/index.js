const { sequelize } = require('./database');
const User = require('./User');
const HealthRecord = require('./HealthRecord');
const BiochemicalTest = require('./BiochemicalTest');
const BiochemicalTemplate = require('./BiochemicalTemplate');
const SleepRecord = require('./SleepRecord');
const MealRecord = require('./MealRecord');
const SystemConfig = require('./SystemConfig');
const ReminderSetting = require('./ReminderSetting');
const AIAnalysis = require('./AIAnalysis');
const AIUsage = require('./AIUsage');
const BiochemicalUnit = require('./BiochemicalUnit');
const ShareGroup = require('./ShareGroup');
const ShareMember = require('./ShareMember');
const ShareInvite = require('./ShareInvite');

// 定义关联关系
// 用户与健康记录 (一对多)
User.hasMany(HealthRecord, { foreignKey: 'user_id', as: 'healthRecords' });
HealthRecord.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与生化检查 (一对多)
User.hasMany(BiochemicalTest, { foreignKey: 'user_id', as: 'biochemicalTests' });
BiochemicalTest.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与生化模板 (一对多)
User.hasMany(BiochemicalTemplate, { foreignKey: 'user_id', as: 'biochemicalTemplates' });
BiochemicalTemplate.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与睡眠记录 (一对多)
User.hasMany(SleepRecord, { foreignKey: 'user_id', as: 'sleepRecords' });
SleepRecord.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与饮食记录 (一对多)
User.hasMany(MealRecord, { foreignKey: 'user_id', as: 'mealRecords' });
MealRecord.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与系统配置 (一对多)
User.hasMany(SystemConfig, { foreignKey: 'user_id', as: 'configs' });
SystemConfig.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与提醒设置 (一对多)
User.hasMany(ReminderSetting, { foreignKey: 'user_id', as: 'reminderSettings' });
ReminderSetting.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 用户与AI分析 (一对多)
User.hasMany(AIAnalysis, { foreignKey: 'user_id', as: 'aiAnalyses' });
AIAnalysis.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(ShareGroup, { foreignKey: 'owner_user_id', as: 'ownedShareGroups' });
ShareGroup.belongsTo(User, { foreignKey: 'owner_user_id', as: 'owner' });

ShareGroup.hasMany(ShareMember, { foreignKey: 'group_id', as: 'members' });
ShareMember.belongsTo(ShareGroup, { foreignKey: 'group_id', as: 'group' });
User.hasMany(ShareMember, { foreignKey: 'user_id', as: 'shareMemberships' });
ShareMember.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

ShareGroup.hasMany(ShareInvite, { foreignKey: 'group_id', as: 'invites' });
ShareInvite.belongsTo(ShareGroup, { foreignKey: 'group_id', as: 'group' });
ShareInvite.belongsTo(User, { foreignKey: 'inviter_user_id', as: 'inviter' });
ShareInvite.belongsTo(User, { foreignKey: 'invitee_user_id', as: 'invitee' });
User.hasMany(ShareInvite, { foreignKey: 'invitee_user_id', as: 'shareInvites' });
User.hasMany(ShareInvite, { foreignKey: 'inviter_user_id', as: 'sentShareInvites' });

// 同步数据库
const syncDatabase = async (force = false) => {
  try {
    try {
      const [rows] = await sequelize.query("SHOW INDEX FROM `biochemical_units`");
      const dropKeys = new Set();
      (rows || []).forEach((row) => {
        const keyName = row?.Key_name;
        if (keyName && keyName !== 'PRIMARY') {
          dropKeys.add(keyName);
        }
      });
      for (const keyName of dropKeys) {
        await sequelize.query(`ALTER TABLE \`biochemical_units\` DROP INDEX \`${keyName}\``);
      }
    } catch (e) {
    }
    const syncModels = [
      User,
      HealthRecord,
      BiochemicalTest,
      BiochemicalTemplate,
      SleepRecord,
      MealRecord,
      SystemConfig,
      ReminderSetting,
      AIAnalysis,
      AIUsage,
      BiochemicalUnit,
      ShareGroup,
      ShareMember,
      ShareInvite
    ];
    for (const model of syncModels) {
      await model.sync({ force, alter: model !== User });
    }
    console.log('Database synchronized successfully.');

    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `phone` VARCHAR(20) NULL");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` MODIFY COLUMN `email` VARCHAR(100) NULL");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `email_prompt_dismissed_at` DATETIME NULL");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `role` VARCHAR(20) NOT NULL DEFAULT 'user'");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `is_banned` TINYINT(1) NOT NULL DEFAULT 0");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `banned_reason` TEXT NULL");
    } catch (e) {
    }
    try {
      await sequelize.query("ALTER TABLE `users` ADD COLUMN `banned_at` DATETIME NULL");
    } catch (e) {
    }

    // 保险起见：确保 reminder_settings.reminder_type 的 ENUM 集合与模型一致
    try {
      await sequelize.query(
        "ALTER TABLE `reminder_settings` MODIFY COLUMN `reminder_type` ENUM('health_record','meal','sleep','biochemical_test','custom') NOT NULL"
      );
      console.log('Ensured reminder_settings.reminder_type ENUM is up-to-date');
    } catch (enumError) {
      // 兼容：如果数据库不支持或已一致，忽略错误但记录日志
      console.warn('Enum alignment skipped or failed:', enumError.message);
    }

    try {
      const count = await BiochemicalUnit.count();
      if (count === 0) {
        const units = [
          'μmol/L',
          'mmol/L',
          'g/L',
          'U/L',
          'mL/(min*1.73m²)'
        ].map((u) => ({ unit_code: u, unit_label: u, is_enabled: true }));
        await BiochemicalUnit.bulkCreate(units);
      }
    } catch (unitError) {
      console.warn('Biochemical unit seed skipped or failed:', unitError.message);
    }
  } catch (error) {
    console.error('Error synchronizing database:', error);
  }
};

module.exports = {
  sequelize,
  User,
  HealthRecord,
  BiochemicalTest,
  BiochemicalTemplate,
  SleepRecord,
  MealRecord,
  SystemConfig,
  ReminderSetting,
  AIAnalysis,
  AIUsage,
  BiochemicalUnit,
  ShareGroup,
  ShareMember,
  ShareInvite,
  syncDatabase
};

const express = require('express');
const Joi = require('joi');
const { BiochemicalTest, BiochemicalUnit, BiochemicalTemplate, sequelize } = require('../models');
const { authenticateToken, isAdminUser, requireAdmin } = require('../middleware/auth');
const { Op } = require('sequelize');
const multer = require('multer');
const XLSX = require('xlsx');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// 生化检查验证schema
const biochemicalTestSchema = Joi.object({
  test_date: Joi.date().required(),
  test_type: Joi.string().max(100).required(),
  test_name: Joi.string().max(100).required(),
  test_value: Joi.number().optional(),
  test_unit: Joi.string().trim().min(1).max(20).optional(),
  reference_range: Joi.string().max(100).optional(),
  is_normal: Joi.boolean().default(true),
  notes: Joi.string().optional()
});

const biochemicalBatchSchema = Joi.object({
  test_date: Joi.date().required(),
  test_type: Joi.string().max(100).optional(),
  tests: Joi.array().min(1).max(500).items(
    Joi.object({
      test_name: Joi.string().min(1).max(100).required(),
      test_value: Joi.number().optional(),
      test_unit: Joi.string().trim().min(1).max(20).required(),
      reference_range: Joi.string().max(100).optional(),
      notes: Joi.string().optional()
    })
  ).required()
});

const unitSchema = Joi.object({
  unit_code: Joi.string().trim().min(1).max(50).required(),
  unit_label: Joi.string().trim().min(1).max(50).required(),
  is_enabled: Joi.boolean().optional()
});

const templateItemSchema = Joi.object({
  test_name: Joi.string().min(1).max(100).required(),
  test_unit: Joi.string().trim().min(1).max(20).required(),
  reference_range: Joi.string().max(100).optional()
});

const templateSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  test_type: Joi.string().trim().min(1).max(100).required(),
  is_public: Joi.boolean().optional(),
  items: Joi.array().min(1).max(500).items(templateItemSchema).required()
});

const normalizeHeader = (h) => String(h || '').trim().replace(/\s+/g, '');
const pickCellText = (v) => {
  if (v === null || v === undefined) return '';
  return String(v).trim();
};
const parseNumber = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const text = pickCellText(v);
  const m = text.match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
};

const parseFirstNumber = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const text = pickCellText(v);
  const m = text.match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const n = Number.parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
};

const parseReferenceRange = (rangeText) => {
  const text = pickCellText(rangeText);
  if (!text) return null;

  const between = text.match(/(-?\d+(?:\.\d+)?)\s*(?:-|~|–|—|至|to)\s*(-?\d+(?:\.\d+)?)/i);
  if (between) {
    const min = Number.parseFloat(between[1]);
    const max = Number.parseFloat(between[2]);
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return { kind: 'between', min, max };
    }
  }

  const lte = text.match(/^(?:<=|≤)\s*(-?\d+(?:\.\d+)?)/);
  if (lte) {
    const x = Number.parseFloat(lte[1]);
    if (Number.isFinite(x)) return { kind: 'lte', x };
  }

  const lt = text.match(/^(?:<)\s*(-?\d+(?:\.\d+)?)/);
  if (lt) {
    const x = Number.parseFloat(lt[1]);
    if (Number.isFinite(x)) return { kind: 'lt', x };
  }

  const gte = text.match(/^(?:>=|≥)\s*(-?\d+(?:\.\d+)?)/);
  if (gte) {
    const x = Number.parseFloat(gte[1]);
    if (Number.isFinite(x)) return { kind: 'gte', x };
  }

  const gt = text.match(/^(?:>)\s*(-?\d+(?:\.\d+)?)/);
  if (gt) {
    const x = Number.parseFloat(gt[1]);
    if (Number.isFinite(x)) return { kind: 'gt', x };
  }

  return null;
};

const computeIsNormal = (testValue, referenceRange) => {
  const v = parseFirstNumber(testValue);
  if (v === null) return null;
  const r = parseReferenceRange(referenceRange);
  if (!r) return null;
  if (r.kind === 'between') return v >= r.min && v <= r.max;
  if (r.kind === 'lt') return v < r.x;
  if (r.kind === 'lte') return v <= r.x;
  if (r.kind === 'gt') return v > r.x;
  if (r.kind === 'gte') return v >= r.x;
  return null;
};

const parseRowsFromSheet = (sheet) => {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
  if (!Array.isArray(rows) || rows.length === 0) return { data: [], errors: ['文件为空'] };

  const headerRow = rows[0].map(normalizeHeader);
  const colIndex = (names) => {
    for (const name of names) {
      const idx = headerRow.findIndex((h) => h === name);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const idxName = colIndex(['项目', '检查项目', '项目名称', 'test_name', 'testname', 'name']);
  const idxValue = colIndex(['结果', '结果值', '检查值', '数值', 'test_value', 'testvalue', 'value']);
  const idxRef = colIndex(['参考值', '参考范围', '参考区间', 'reference_range', 'referencerange', 'range']);
  const idxUnit = colIndex(['单位', 'test_unit', 'testunit', 'unit']);

  if (idxName < 0) return { data: [], errors: ['未找到“项目”列（支持：项目/检查项目/项目名称）'] };
  if (idxValue < 0) return { data: [], errors: ['未找到“结果”列（支持：结果/结果值/检查值/数值）'] };
  if (idxRef < 0) return { data: [], errors: ['未找到“参考值”列（支持：参考值/参考范围/参考区间）'] };
  if (idxUnit < 0) return { data: [], errors: ['未找到“单位”列（支持：单位）'] };

  const data = [];
  const errors = [];

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r] || [];
    const test_name = pickCellText(row[idxName]);
    const rawValue = pickCellText(row[idxValue]);
    const reference_range = pickCellText(row[idxRef]);
    const test_unit = pickCellText(row[idxUnit]);
    if (!test_name && !rawValue && !reference_range && !test_unit) continue;
    if (!test_name) {
      errors.push(`第${r + 1}行：项目为空`);
      continue;
    }
    if (!test_unit) {
      errors.push(`第${r + 1}行：单位为空`);
      continue;
    }
    const test_value = parseNumber(rawValue);
    const notes = test_value === null && rawValue ? `原始结果：${rawValue}` : undefined;
    data.push({
      test_name,
      test_value: test_value === null ? undefined : test_value,
      test_unit,
      reference_range: reference_range || undefined,
      notes
    });
  }

  if (data.length === 0) {
    errors.push('未解析到有效数据行');
  }

  return { data, errors };
};

router.get('/units', authenticateToken, async (req, res) => {
  try {
    const units = await BiochemicalUnit.findAll({
      where: { is_enabled: true },
      order: [['unit_label', 'ASC']]
    });
    res.json({ units });
  } catch (error) {
    console.error('Get biochemical units error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/units', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const units = await BiochemicalUnit.findAll({
      order: [['id', 'ASC']]
    });
    res.json({ units });
  } catch (error) {
    console.error('Admin get biochemical units error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/templates', authenticateToken, async (req, res) => {
  try {
    const templates = await BiochemicalTemplate.findAll({
      where: {
        [Op.or]: [
          { user_id: req.user.id },
          { is_public: true }
        ]
      },
      order: [['is_public', 'DESC'], ['updated_at', 'DESC'], ['id', 'DESC']]
    });
    res.json({ templates: templates.map((t) => t.get({ plain: true })) });
  } catch (error) {
    console.error('Get biochemical templates error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/templates', authenticateToken, async (req, res) => {
  try {
    const { error, value } = templateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const wantPublic = value.is_public === true;
    if (wantPublic && !isAdminUser(req.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const created = await BiochemicalTemplate.create({
      user_id: req.user.id,
      name: value.name,
      test_type: value.test_type,
      is_public: wantPublic,
      items: value.items
    });

    res.status(201).json({ template: created.get({ plain: true }) });
  } catch (error) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: '模板名称已存在' });
    }
    console.error('Create biochemical template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/templates/:id', authenticateToken, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const tmpl = await BiochemicalTemplate.findByPk(id);
    if (!tmpl) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (tmpl.is_public && !isAdminUser(req.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!tmpl.is_public && tmpl.user_id !== req.user.id && !isAdminUser(req.user)) {
      return res.status(404).json({ error: 'Template not found' });
    }
    await tmpl.destroy();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete biochemical template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/templates', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const templates = await BiochemicalTemplate.findAll({
      where: { is_public: true },
      order: [['updated_at', 'DESC'], ['id', 'DESC']]
    });
    res.json({ templates: templates.map((t) => t.get({ plain: true })) });
  } catch (error) {
    console.error('Admin get public templates error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/templates/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const tmpl = await BiochemicalTemplate.findByPk(id);
    if (!tmpl || !tmpl.is_public) {
      return res.status(404).json({ error: 'Template not found' });
    }

    res.json({ template: tmpl.get({ plain: true }) });
  } catch (error) {
    console.error('Admin get public template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/admin/templates', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { error, value } = templateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const created = await BiochemicalTemplate.create({
      user_id: req.user.id,
      name: value.name,
      test_type: value.test_type,
      is_public: true,
      items: value.items
    });

    res.status(201).json({ template: created.get({ plain: true }) });
  } catch (error) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: '模板名称已存在' });
    }
    console.error('Admin create public template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/admin/templates/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const updateSchema = Joi.object({
      name: Joi.string().trim().min(1).max(100).optional(),
      test_type: Joi.string().trim().min(1).max(100).optional(),
      items: Joi.array().min(1).max(500).items(templateItemSchema).optional()
    }).min(1);

    const { error, value } = updateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const tmpl = await BiochemicalTemplate.findByPk(id);
    if (!tmpl || !tmpl.is_public) {
      return res.status(404).json({ error: 'Template not found' });
    }

    await tmpl.update(value);
    res.json({ template: tmpl.get({ plain: true }) });
  } catch (error) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: '模板名称已存在' });
    }
    console.error('Admin update public template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/admin/templates/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const tmpl = await BiochemicalTemplate.findByPk(id);
    if (!tmpl || !tmpl.is_public) {
      return res.status(404).json({ error: 'Template not found' });
    }

    await tmpl.destroy();
    res.json({ success: true });
  } catch (error) {
    console.error('Admin delete public template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/units', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { error, value } = unitSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const created = await BiochemicalUnit.create({
      unit_code: value.unit_code,
      unit_label: value.unit_label,
      is_enabled: value.is_enabled !== undefined ? value.is_enabled : true
    });

    res.status(201).json({ unit: created });
  } catch (error) {
    if (error?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: '单位已存在' });
    }
    console.error('Create biochemical unit error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/admin/units/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const updateSchema = Joi.object({
      unit_label: Joi.string().trim().min(1).max(50).optional(),
      is_enabled: Joi.boolean().optional()
    }).min(1);

    const { error, value } = updateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const unit = await BiochemicalUnit.findByPk(id);
    if (!unit) {
      return res.status(404).json({ error: 'Unit not found' });
    }

    await unit.update(value);
    res.json({ unit });
  } catch (error) {
    console.error('Admin update biochemical unit error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/units/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const unit = await BiochemicalUnit.findByPk(id);
    if (!unit) {
      return res.status(404).json({ error: 'Unit not found' });
    }
    await unit.destroy();
    res.json({ success: true });
  } catch (error) {
    console.error('Delete biochemical unit error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/tests/batch', authenticateToken, async (req, res) => {
  try {
    const { error, value } = biochemicalBatchSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const testType = value.test_type || '生化检查';
    const rows = (value.tests || []).map((t) => ({
      user_id: req.user.id,
      test_date: value.test_date,
      test_type: testType,
      test_name: t.test_name,
      test_value: t.test_value,
      test_unit: t.test_unit,
      reference_range: t.reference_range,
      is_normal: computeIsNormal(t.test_value, t.reference_range),
      notes: t.notes
    }));

    const created = await BiochemicalTest.bulkCreate(rows);
    res.status(201).json({ tests: created });
  } catch (error) {
    console.error('Batch create biochemical tests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/import', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File is required' });
    }

    const fileName = String(req.file.originalname || '').toLowerCase();
    const isCsv = fileName.endsWith('.csv') || String(req.file.mimetype || '').includes('csv');

    let workbook;
    if (isCsv) {
      const text = req.file.buffer.toString('utf8').replace(/^\uFEFF/, '');
      workbook = XLSX.read(text, { type: 'string' });
    } else {
      workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    }

    const firstSheetName = workbook.SheetNames?.[0];
    if (!firstSheetName) {
      return res.status(400).json({ error: 'Invalid file: no sheets found' });
    }

    const sheet = workbook.Sheets[firstSheetName];
    const parsed = parseRowsFromSheet(sheet);
    res.json({ rows: parsed.data, errors: parsed.errors });
  } catch (error) {
    console.error('Import biochemical tests parse error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 创建生化检查记录
router.post('/tests', authenticateToken, async (req, res) => {
  try {
    const { error, value } = biochemicalTestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const test = await BiochemicalTest.create({
      ...value,
      is_normal: computeIsNormal(value.test_value, value.reference_range),
      user_id: req.user.id
    });

    res.status(201).json({
      message: 'Biochemical test created successfully',
      test
    });
  } catch (error) {
    console.error('Create biochemical test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取生化检查列表
router.get('/tests', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, start_date, end_date, test_type } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = { user_id: req.user.id };
    
    if (start_date && end_date) {
      whereClause.test_date = {
        [Op.between]: [start_date, end_date]
      };
    }

    if (test_type) {
      whereClause.test_type = test_type;
    }

    const { count, rows } = await BiochemicalTest.findAndCountAll({
      where: whereClause,
      order: [['test_date', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      tests: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get biochemical tests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取检查类型列表
router.get('/test-types', authenticateToken, async (req, res) => {
  try {
    const testTypes = await BiochemicalTest.findAll({
      where: { user_id: req.user.id },
      attributes: ['test_type'],
      group: ['test_type'],
      order: [['test_type', 'ASC']]
    });

    const types = testTypes.map(t => t.test_type);
    res.json({ testTypes: types });
  } catch (error) {
    console.error('Get test types error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/tests/stats', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, test_type } = req.query;
    const whereClause = { user_id: req.user.id };

    if (start_date && end_date) {
      whereClause.test_date = { [Op.between]: [start_date, end_date] };
    }
    if (test_type) {
      whereClause.test_type = test_type;
    }

    const distinctRow = await BiochemicalTest.findOne({
      where: whereClause,
      attributes: [
        [
          sequelize.fn(
            'COUNT',
            sequelize.fn('DISTINCT', sequelize.literal("CONCAT(test_date,'|',test_type)"))
          ),
          'total_checks'
        ]
      ],
      raw: true
    });

    const abnormalIndicators = await BiochemicalTest.count({
      where: { ...whereClause, is_normal: false }
    });
    const recentTestDate = await BiochemicalTest.max('test_date', { where: whereClause });

    res.json({
      stats: {
        totalChecks: Number.parseInt(distinctRow?.total_checks ?? 0, 10) || 0,
        abnormalIndicators: abnormalIndicators || 0,
        recentTestDate: recentTestDate || null
      }
    });
  } catch (error) {
    console.error('Get biochemical tests stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个生化检查
router.get('/tests/:id', authenticateToken, async (req, res) => {
  try {
    const test = await BiochemicalTest.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!test) {
      return res.status(404).json({ error: 'Biochemical test not found' });
    }

    res.json({ test });
  } catch (error) {
    console.error('Get biochemical test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新生化检查
router.put('/tests/:id', authenticateToken, async (req, res) => {
  try {
    const { error, value } = biochemicalTestSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const computed = computeIsNormal(value.test_value, value.reference_range);
    const [updatedRows] = await BiochemicalTest.update({ ...value, is_normal: computed }, {
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (updatedRows === 0) {
      return res.status(404).json({ error: 'Biochemical test not found' });
    }

    const updatedTest = await BiochemicalTest.findByPk(req.params.id);
    res.json({
      message: 'Biochemical test updated successfully',
      test: updatedTest
    });
  } catch (error) {
    console.error('Update biochemical test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除生化检查
router.delete('/tests/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await BiochemicalTest.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Biochemical test not found' });
    }

    res.json({ message: 'Biochemical test deleted successfully' });
  } catch (error) {
    console.error('Delete biochemical test error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

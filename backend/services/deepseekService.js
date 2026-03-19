const axios = require('axios');
const { SystemConfig } = require('../models');

class DeepSeekService {
  constructor() {
    this.apiUrl = null;
    this.apiKey = null;
    this.model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
  }

  async getSystemConfig() {
    try {
      const envUrl = process.env.DEEPSEEK_API_URL;
      const envKey = process.env.DEEPSEEK_API_KEY;
      const systemConfigUserId = 0;

      const configs = await SystemConfig.findAll({
        where: {
          user_id: systemConfigUserId,
          config_key: ['deepseek_api_url', 'deepseek_api_key']
        }
      });

      const configMap = {};
      configs.forEach(config => {
        configMap[config.config_key] = config.config_value;
      });

      this.apiUrl = envUrl || configMap.deepseek_api_url;
      this.apiKey = envKey || configMap.deepseek_api_key;

      return {
        apiUrl: this.apiUrl,
        apiKey: this.apiKey
      };
    } catch (error) {
      console.error('Error getting DeepSeek config:', error);
      throw new Error('Failed to get DeepSeek configuration');
    }
  }

  // 食物营养分析
  async analyzeNutrition(userId, foodName) {
    try {
      await this.getSystemConfig();

      if (!this.apiUrl || !this.apiKey) {
        throw new Error('DeepSeek API configuration not found');
      }

      const prompt = `请提供食物“${foodName}”的基础营养信息，并仅返回一个JSON对象，不要任何其他文本或解释。JSON包含：calories（每100克或一份的热量，单位kcal，数字）、protein（蛋白质，单位g，数字）、carbohydrates（碳水化合物，单位g，数字）、fat（脂肪，单位g，数字）。所有键使用小写英文，确保是合法JSON。`;

      const endpoint = this.normalizeEndpoint(this.apiUrl);
      const response = await axios.post(endpoint, {
        model: this.model,
        messages: [
          { role: 'system', content: '你是营养助手。输出必须是纯JSON，不要包含任何解释或Markdown。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 300
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const content = response?.data?.choices?.[0]?.message?.content || '';
      const parsed = this.parseNutritionJSON(content) || null;
      return {
        success: true,
        nutrition: parsed,
        raw: content
      };
    } catch (error) {
      console.error('DeepSeek nutrition error:', error);
      return {
        success: false,
        error: error.message || 'Failed to analyze nutrition'
      };
    }
  }

  // 分析健康数据
  async analyzeHealthData(userId, healthData) {
    try {
      await this.getSystemConfig();

      if (!this.apiUrl || !this.apiKey) {
        throw new Error('DeepSeek API configuration not found');
      }

      // 构建分析提示
      const prompt = this.buildAnalysisPrompt(healthData);

      const endpoint = this.normalizeEndpoint(this.apiUrl);
      const response = await axios.post(endpoint, {
        model: this.model,
        messages: [
          {
            role: 'system',
            content: `你是一个专业的健康数据分析师。你必须严格按照JSON格式输出分析结果，不要输出任何其他文本。

输出格式要求：
1. 必须输出一个合法的JSON对象
2. 不要使用Markdown代码块标记
3. 不要输出任何解释性文字

JSON结构：
{
  "summary": "分析摘要（一段完整的中文描述，总结检查结果的整体情况）",
  "risks": ["风险1", "风险2", ...],
  "suggestions": ["建议1", "建议2", ...],
  "preventiveMeasures": ["预防措施1", "预防措施2", ...],
  "healthScore": 85
}

字段说明：
- summary: 用一段话总结整体健康状况
- risks: 数组，列出发现的风险点（如指标异常、需要关注的问题）
- suggestions: 数组，给出具体的改善建议（至少3条）
- preventiveMeasures: 数组，给出预防措施和后续监测建议
- healthScore: 0-100的健康评分`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1500
      }, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const content = response?.data?.choices?.[0]?.message?.content || '';
      const parsed = this.parseLLMJSON(content);
      return {
        success: true,
        analysis: content,
        parsed,
        usage: response.data.usage
      };
    } catch (error) {
      console.error('DeepSeek API error:', error);
      return {
        success: false,
        error: error.response?.status === 401
          ? 'Unauthorized: invalid DeepSeek API key or permissions'
          : (error.message || 'Failed to analyze health data')
      };
    }
  }

  // 规范化端点：将基础域名补全为聊天补全路径
  normalizeEndpoint(url) {
    if (!url) return url;
    const sanitized = url.trim().replace(/\s+/g, '');
    const base = sanitized.replace(/\/+$/, '');
    if (/\/v\d+\/chat\/completions$/i.test(base)) {
      return base;
    }
    if (/^https?:\/\/[^\s]+$/i.test(base)) {
      return `${base}/v1/chat/completions`;
    }
    if (/\/v\d+$/i.test(base)) {
      return `${base}/chat/completions`;
    }
    return base;
  }

  // 构建分析提示
  buildAnalysisPrompt(healthData) {
    const { 
      userInfo, 
      healthRecords, 
      sleepRecords, 
      mealRecords, 
      biochemicalTests,
      timeRange 
    } = healthData;

    let prompt = `请分析以下健康数据并给出专业建议：\n\n`;

    // 用户基本信息
    if (userInfo) {
      prompt += `用户信息：\n`;
      prompt += `- 姓名：${userInfo.name}\n`;
      prompt += `- 性别：${userInfo.gender}\n`;
      prompt += `- 年龄：${userInfo.age || '未知'}\n`;
      prompt += `- 身高：${userInfo.height || '未知'}cm\n\n`;
    }

    // 健康记录
    if (healthRecords && healthRecords.length > 0) {
      prompt += `健康记录（${timeRange}）：\n`;
      healthRecords.forEach(record => {
        prompt += `- ${record.record_date}：`;
        if (record.weight) prompt += `体重${record.weight}kg `;
        if (record.blood_pressure_systolic && record.blood_pressure_diastolic) {
          prompt += `血压${record.blood_pressure_systolic}/${record.blood_pressure_diastolic}mmHg `;
        }
        if (record.heart_rate) prompt += `心率${record.heart_rate}次/分 `;
        if (record.body_temperature) prompt += `体温${record.body_temperature}°C `;
        if (record.blood_sugar) prompt += `血糖${record.blood_sugar}mmol/L `;
        if (record.notes) prompt += `备注：${record.notes}`;
        prompt += `\n`;
      });
      prompt += `\n`;
    }

    // 睡眠记录
    if (sleepRecords && sleepRecords.length > 0) {
      prompt += `睡眠记录：\n`;
      sleepRecords.forEach(record => {
        prompt += `- ${record.sleep_date}：`;
        if (record.bedtime && record.wake_time) {
          prompt += `${record.bedtime}-${record.wake_time} `;
        }
        if (record.sleep_duration) prompt += `睡眠时长${record.sleep_duration}小时 `;
        if (record.sleep_quality) prompt += `睡眠质量${record.sleep_quality} `;
        if (record.notes) prompt += `备注：${record.notes}`;
        prompt += `\n`;
      });
      prompt += `\n`;
    }

    // 饮食记录
    if (mealRecords && mealRecords.length > 0) {
      prompt += `饮食记录：\n`;
      const mealsByDate = {};
      mealRecords.forEach(record => {
        if (!mealsByDate[record.meal_date]) {
          mealsByDate[record.meal_date] = [];
        }
        mealsByDate[record.meal_date].push(record);
      });

      Object.keys(mealsByDate).forEach(date => {
        prompt += `- ${date}：\n`;
        mealsByDate[date].forEach(meal => {
          prompt += `  ${meal.meal_type}（${meal.meal_time || '时间未记录'}）：${meal.food_description || '未记录'}`;
          if (meal.calories) prompt += ` ${meal.calories}卡路里`;
          if (meal.notes) prompt += ` 备注：${meal.notes}`;
          prompt += `\n`;
        });
      });
      prompt += `\n`;
    }

    // 生化检查
    if (biochemicalTests && biochemicalTests.length > 0) {
      prompt += `生化检查结果：\n`;
      biochemicalTests.forEach(test => {
        prompt += `- ${test.test_date} ${test.test_name}：${test.test_value}${test.test_unit || ''} `;
        prompt += `(参考范围：${test.reference_range || '未知'}) `;
        prompt += `${test.is_normal ? '正常' : '异常'}`;
        if (test.notes) prompt += ` 备注：${test.notes}`;
        prompt += `\n`;
      });
      prompt += `\n`;
    }

    prompt += `\n请基于以上健康数据进行专业分析，返回JSON格式的分析结果。`;
    prompt += `\n注意：risks数组列出所有异常指标和需要关注的问题；suggestions数组给出具体的改善建议（至少3条）；preventiveMeasures数组给出预防和监测建议。`;

    return prompt;
  }

  // 解析LLM返回为JSON对象（容错处理代码块与杂质）
  parseLLMJSON(content) {
    if (!content || typeof content !== 'string') return null;
    // 去除代码块围栏
    let text = content.replace(/```json[\s\S]*?```/g, (m) => m.replace(/```json|```/g, ''));
    text = text.replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ''));
    // 尝试直接解析
    try {
      const obj = JSON.parse(text.trim());
      return this.normalizeParsed(obj);
    } catch (_) {}
    // 退化：截取第一个大括号片段
    const first = text.indexOf('{');
    const last = text.lastIndexOf('}');
    if (first >= 0 && last > first) {
      const candidate = text.slice(first, last + 1);
      try {
        const obj = JSON.parse(candidate);
        return this.normalizeParsed(obj);
      } catch (_) {}
    }
    return null;
  }

  // 解析并规范化营养JSON（容错单位与字符串）
  parseNutritionJSON(content) {
    if (!content || typeof content !== 'string') return null;
    // 去除代码块围栏
    let text = content.replace(/```json[\s\S]*?```/g, (m) => m.replace(/```json|```/g, ''));
    text = text.replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ''));
    const tryParse = (t) => {
      try { return JSON.parse(t.trim()); } catch(_) { return null; }
    };
    let obj = tryParse(text);
    if (!obj) {
      const first = text.indexOf('{');
      const last = text.lastIndexOf('}');
      if (first >= 0 && last > first) {
        obj = tryParse(text.slice(first, last + 1));
      }
    }
    // 若能解析JSON，则规范化；否则尝试从文本中抽取
    if (obj && typeof obj === 'object') {
      return this.normalizeNutrition(obj);
    }
    // 文本抽取：匹配可能的数值（包含单位）
    const numFrom = (label) => {
      const re = new RegExp(`${label}[^\n\r\d]*([0-9]+(?:\.[0-9]+)?)`, 'i');
      const m = text.match(re);
      return m ? parseFloat(m[1]) : undefined;
    };
    const calories = numFrom('calories|kcal|卡路里|热量');
    const protein = numFrom('protein|蛋白质');
    const carbohydrates = numFrom('carbohydrates|carbs|碳水');
    const fat = numFrom('fat|脂肪');
    const any = [calories, protein, carbohydrates, fat].some(v => typeof v === 'number' && Number.isFinite(v));
    return any ? { calories, protein, carbohydrates, fat } : null;
  }

  // 归一化营养键名与类型
  normalizeNutrition(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const pick = (...keys) => {
      for (const k of keys) {
        if (obj[k] !== undefined) return obj[k];
        const lower = typeof k === 'string' ? k.toLowerCase() : k;
        if (obj[lower] !== undefined) return obj[lower];
      }
      return undefined;
    };
    const toNum = (v) => {
      if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
      if (typeof v === 'string') {
        const n = parseFloat(v.replace(/[^0-9.]/g, ''));
        return Number.isFinite(n) ? n : undefined;
      }
      return undefined;
    };
    const calories = toNum(pick('calories', 'calorie', 'energy', '热量', '卡路里', 'kcal'));
    const protein = toNum(pick('protein', '蛋白质'));
    const carbohydrates = toNum(pick('carbohydrates', 'carbs', 'carbohydrate', '碳水化合物', '碳水'));
    const fat = toNum(pick('fat', '脂肪'));
    const any = [calories, protein, carbohydrates, fat].some(v => typeof v === 'number');
    return any ? { calories, protein, carbohydrates, fat } : null;
  }

  // 归一化解析结果键名与类型
  normalizeParsed(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const pick = (k) => obj[k] ?? obj[k?.toLowerCase?.()] ?? obj[k?.toUpperCase?.()];
    const summary = pick('summary');
    const suggestions = Array.isArray(pick('suggestions')) ? pick('suggestions') : [];
    const risks = Array.isArray(pick('risks')) ? pick('risks') : [];
    const preventiveMeasures = Array.isArray(pick('preventiveMeasures')) ? pick('preventiveMeasures') : (Array.isArray(pick('preventive_measures')) ? pick('preventive_measures') : []);
    let healthScore = pick('healthScore');
    if (typeof healthScore !== 'number') {
      const n = Number(healthScore);
      healthScore = Number.isFinite(n) ? n : undefined;
    }
    // 简单裁剪评分到0-100
    if (typeof healthScore === 'number') {
      healthScore = Math.max(0, Math.min(100, Math.round(healthScore)));
    }
    return {
      summary: typeof summary === 'string' ? summary : undefined,
      suggestions: suggestions.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()),
      risks: risks.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()),
      preventiveMeasures: preventiveMeasures.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim()),
      healthScore: typeof healthScore === 'number' ? healthScore : undefined
    };
  }
}

module.exports = new DeepSeekService();

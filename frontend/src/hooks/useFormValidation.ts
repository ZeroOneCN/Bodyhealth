import { useState, useCallback } from 'react';

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  message: string;
}

export type ValidationRules<T> = Partial<Record<keyof T, ValidationRule[]>>;

export type FormErrors<T> = Partial<Record<keyof T, string>>;

export function useFormValidation<T extends Record<string, unknown>>(
  rules: ValidationRules<T>
) {
  const [errors, setErrors] = useState<FormErrors<T>>({});

  const validate = useCallback(
    (data: T): boolean => {
      const newErrors: FormErrors<T> = {};

      for (const field in rules) {
        const fieldRules = rules[field];
        if (!fieldRules) continue;

        const value = data[field];

        for (const rule of fieldRules) {
          // 必填验证
          if (rule.required) {
            if (value === undefined || value === null || value === '') {
              newErrors[field] = rule.message;
              break;
            }
          }

          // 如果值为空且非必填，跳过其他验证
          if (value === undefined || value === null || value === '') {
            continue;
          }

          // 字符串长度验证
          if (typeof value === 'string') {
            if (rule.minLength !== undefined && value.length < rule.minLength) {
              newErrors[field] = rule.message;
              break;
            }
            if (rule.maxLength !== undefined && value.length > rule.maxLength) {
              newErrors[field] = rule.message;
              break;
            }
          }

          // 数值范围验证
          if (typeof value === 'number') {
            if (rule.min !== undefined && value < rule.min) {
              newErrors[field] = rule.message;
              break;
            }
            if (rule.max !== undefined && value > rule.max) {
              newErrors[field] = rule.message;
              break;
            }
          }

          // 正则验证
          if (rule.pattern && typeof value === 'string') {
            if (!rule.pattern.test(value)) {
              newErrors[field] = rule.message;
              break;
            }
          }
        }
      }

      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    },
    [rules]
  );

  const validateField = useCallback(
    (field: keyof T, value: unknown): string | undefined => {
      const fieldRules = rules[field];
      if (!fieldRules) return undefined;

      for (const rule of fieldRules) {
        // 必填验证
        if (rule.required) {
          if (value === undefined || value === null || value === '') {
            return rule.message;
          }
        }

        // 如果值为空且非必填，跳过其他验证
        if (value === undefined || value === null || value === '') {
          continue;
        }

        // 字符串长度验证
        if (typeof value === 'string') {
          if (rule.minLength !== undefined && value.length < rule.minLength) {
            return rule.message;
          }
          if (rule.maxLength !== undefined && value.length > rule.maxLength) {
            return rule.message;
          }
        }

        // 数值范围验证
        if (typeof value === 'number') {
          if (rule.min !== undefined && value < rule.min) {
            return rule.message;
          }
          if (rule.max !== undefined && value > rule.max) {
            return rule.message;
          }
        }

        // 正则验证
        if (rule.pattern && typeof value === 'string') {
          if (!rule.pattern.test(value)) {
            return rule.message;
          }
        }
      }

      return undefined;
    },
    [rules]
  );

  const clearErrors = useCallback(() => {
    setErrors({});
  }, []);

  const clearFieldError = useCallback((field: keyof T) => {
    setErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  }, []);

  return {
    errors,
    validate,
    validateField,
    clearErrors,
    clearFieldError,
    setErrors,
  };
}

// 常用验证规则
export const commonRules = {
  required: (message = '此字段为必填项'): ValidationRule => ({
    required: true,
    message,
  }),
  email: (message = '请输入有效的邮箱地址'): ValidationRule => ({
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message,
  }),
  phone: (message = '请输入有效的手机号码'): ValidationRule => ({
    pattern: /^1[3-9]\d{9}$/,
    message,
  }),
  minLength: (length: number, message?: string): ValidationRule => ({
    minLength: length,
    message: message || `长度不能少于${length}个字符`,
  }),
  maxLength: (length: number, message?: string): ValidationRule => ({
    maxLength: length,
    message: message || `长度不能超过${length}个字符`,
  }),
  min: (value: number, message?: string): ValidationRule => ({
    min: value,
    message: message || `不能小于${value}`,
  }),
  max: (value: number, message?: string): ValidationRule => ({
    max: value,
    message: message || `不能大于${value}`,
  }),
  positiveNumber: (message = '请输入正数'): ValidationRule => ({
    pattern: /^\d+(\.\d+)?$/,
    message,
  }),
  date: (message = '请输入有效的日期'): ValidationRule => ({
    pattern: /^\d{4}-\d{2}-\d{2}$/,
    message,
  }),
  time: (message = '请输入有效的时间'): ValidationRule => ({
    pattern: /^\d{2}:\d{2}$/,
    message,
  }),
};
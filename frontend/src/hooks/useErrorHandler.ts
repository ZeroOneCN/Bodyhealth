import { useToast } from '@/hooks/use-toast';

interface ApiError {
  response?: {
    data?: {
      error?: string;
      message?: string;
    };
    status?: number;
  };
  message?: string;
}

export function useErrorHandler() {
  const { toast } = useToast();

  const handleError = (error: unknown, fallbackMessage = '操作失败，请稍后重试') => {
    const apiError = error as ApiError;
    
    let errorMessage = fallbackMessage;
    
    if (apiError?.response?.data?.error) {
      errorMessage = apiError.response.data.error;
    } else if (apiError?.response?.data?.message) {
      errorMessage = apiError.response.data.message;
    } else if (apiError?.message) {
      // 网络错误等
      if (apiError.message.includes('Network Error')) {
        errorMessage = '网络连接失败，请检查网络';
      } else if (apiError.message.includes('timeout')) {
        errorMessage = '请求超时，请稍后重试';
      } else if (!apiError.message.includes('Error')) {
        errorMessage = apiError.message;
      }
    }

    // 根据状态码处理特定错误
    const status = apiError?.response?.status;
    if (status === 401) {
      errorMessage = '登录已过期，请重新登录';
    } else if (status === 403) {
      errorMessage = '没有权限执行此操作';
    } else if (status === 404) {
      errorMessage = '请求的资源不存在';
    } else if (status === 429) {
      errorMessage = '请求过于频繁，请稍后重试';
    } else if (status >= 500) {
      errorMessage = '服务器错误，请稍后重试';
    }

    toast({
      title: '错误',
      description: errorMessage,
      variant: 'destructive',
    });

    // 同时输出到控制台便于调试
    console.error('Error:', error);
    
    return errorMessage;
  };

  const handleSuccess = (message: string) => {
    toast({
      title: '成功',
      description: message,
    });
  };

  const handleWarning = (message: string) => {
    toast({
      title: '警告',
      description: message,
    });
  };

  const handleInfo = (message: string) => {
    toast({
      title: '提示',
      description: message,
    });
  };

  return {
    handleError,
    handleSuccess,
    handleWarning,
    handleInfo,
  };
}
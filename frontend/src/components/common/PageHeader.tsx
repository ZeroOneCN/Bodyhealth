import { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: ReactNode;
    loading?: boolean;
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  };
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {description && (
          <p className="text-gray-500 mt-1">{description}</p>
        )}
      </div>
      {action && (
        <Button onClick={action.onClick} variant={action.variant || 'default'} disabled={action.loading}>
          {action.loading ? (
            <span className="flex items-center gap-2">
              <span className="animate-spin">⏳</span>
              处理中...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              {action.icon}
              {action.label}
            </span>
          )}
        </Button>
      )}
    </div>
  );
}
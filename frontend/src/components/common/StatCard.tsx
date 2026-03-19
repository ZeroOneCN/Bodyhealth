import { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon?: ReactNode;
  iconColor?: string;
  iconBgColor?: string;
  change?: number;
  changeLabel?: string;
}

export function StatCard({
  title,
  value,
  unit,
  icon,
  iconColor = 'text-blue-600',
  iconBgColor = 'bg-blue-100',
  change,
  changeLabel,
}: StatCardProps) {
  const getChangeColor = () => {
    if (change === undefined) return '';
    return change >= 0 ? 'text-green-500' : 'text-red-500';
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
          {icon && (
            <div className={`p-1.5 rounded-lg ${iconBgColor}`}>
              <span className={iconColor}>{icon}</span>
            </div>
          )}
          <span>{title}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold">{value}</span>
          {unit && <span className="text-lg text-muted-foreground">{unit}</span>}
        </div>
        {change !== undefined && changeLabel && (
          <div className={`text-sm mt-1 ${getChangeColor()}`}>
            {change >= 0 ? '+' : ''}{change} {changeLabel}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
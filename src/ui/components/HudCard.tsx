import type { ReactNode } from 'react';

interface HudCardProps {
  title: string;
  badge?: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function HudCard({ title, badge, icon, children }: HudCardProps) {
  return (
    <article className="hud-card">
      <div className="hud-card-header">
        <h3 className="hud-card-title">
          {icon}
          <span>{title}</span>
        </h3>
        {badge && <span className="hud-badge">{badge}</span>}
      </div>
      <div className="hud-card-body">{children}</div>
    </article>
  );
}

import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface SidebarTabItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface DashboardSidebarProps {
  title: string;
  subtitle: string;
  items: SidebarTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
}) => {
  return (
    <aside className="w-full lg:w-64 shrink-0">
      <div className="bg-white border border-stone-200/80 rounded-xl p-5 lg:sticky lg:top-24">
        <div className="pb-4 mb-4 border-b border-stone-100">
          <h2 className="text-lg font-semibold text-[#17211B]">{title}</h2>
          <p className="text-xs text-[#526057] mt-0.5 truncate">{subtitle}</p>
        </div>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                  active
                    ? 'bg-[#163829] text-white'
                    : 'text-[#526057] hover:bg-[#F7F5F0] hover:text-[#17211B]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`font-mono-tabular text-xs px-1.5 py-0.5 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-[#EFECE4] text-[#17211B]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};

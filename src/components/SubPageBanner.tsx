import type { ReactNode } from 'react';

interface SubPageBannerProps {
  breadcrumbLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  gradientClass?: string;
  icon?: ReactNode;
  onNavigateHome: () => void;
}

export function SubPageBanner({
  breadcrumbLabel,
  kicker,
  title,
  subtitle,
  gradientClass = 'from-[#071530] via-[#0B1F44] to-[#1D4ED8]',
  icon,
  onNavigateHome,
}: SubPageBannerProps) {
  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-br ${gradientClass} text-white border-b-4 border-sky-400`}
    >
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.22),transparent_55%)]"
        aria-hidden="true"
      />
      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-14">
        <nav aria-label="Breadcrumb" className="text-xs text-sky-200 mb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onNavigateHome}
            className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
          >
            Home
          </button>
          <span aria-hidden="true">/</span>
          <span className="text-white font-medium">{breadcrumbLabel}</span>
        </nav>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300 inline-flex items-center gap-2 mb-2.5">
          {icon}
          <span>{kicker}</span>
        </p>
        <h1
          className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight max-w-3xl"
          style={{ textWrap: 'balance' }}
        >
          {title}
        </h1>
        <p className="mt-3 text-base text-blue-100 leading-relaxed max-w-2xl">{subtitle}</p>
      </div>
    </section>
  );
}

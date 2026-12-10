export default function Select({ className = '', children, ...props }) {
  return (
    <div className="relative inline-block">
      <select
        className={`appearance-none bg-panel2 text-ink border border-line rounded-input pl-3 pr-8 py-[9px] text-[13px] min-w-[140px] focus:outline-none focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_16%,transparent)] transition ${className}`}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mut text-xs">▾</span>
    </div>
  );
}

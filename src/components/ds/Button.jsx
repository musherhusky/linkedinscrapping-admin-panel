const VARIANTS = {
  primary: 'bg-acc-fill text-white hover:bg-acc-fill-h',
  ghost:   'bg-panel border border-line text-ink2 hover:border-line2 hover:text-ink',
  danger:  'bg-transparent text-bad hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]',
};

export default function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-[7px] px-[15px] py-2 rounded-btn text-[12.5px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...props}
    />
  );
}

const VARIANTS = {
  info: 'text-acc-deep border-acc bg-[color-mix(in_srgb,var(--acc)_8%,transparent)]',
  ok:   'text-good border-good bg-[color-mix(in_srgb,var(--good)_10%,transparent)]',
  warn: 'text-warn border-warn bg-[color-mix(in_srgb,var(--warn)_10%,transparent)]',
  err:  'text-bad border-bad bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]',
};

export default function Alert({ variant = 'info', className = '', children }) {
  return (
    <div className={`px-[14px] py-3 rounded-[10px] border text-[12.5px] ${VARIANTS[variant] || VARIANTS.info} ${className}`}>
      {children}
    </div>
  );
}

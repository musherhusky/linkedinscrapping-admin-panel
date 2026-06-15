export default function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full bg-panel2 text-ink border border-line rounded-input px-3 py-[9px] text-[13px] placeholder:text-mut focus:outline-none focus:border-acc focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--acc)_16%,transparent)] transition ${className}`}
      {...props}
    />
  );
}

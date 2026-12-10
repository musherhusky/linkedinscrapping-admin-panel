export default function Toggle({ checked = false, onChange, disabled = false, 'aria-label': ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative inline-block w-[38px] h-[22px] rounded-full transition-colors ${checked ? 'bg-acc' : 'bg-line2'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.3)] transition-[left] duration-150 ${checked ? 'left-[19px]' : 'left-[3px]'}`}
      />
    </button>
  );
}

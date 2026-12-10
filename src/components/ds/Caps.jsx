export default function Caps({ className = '', children }) {
  return (
    <span className={`text-[10.5px] font-semibold tracking-[.16em] uppercase text-mut ${className}`}>
      {children}
    </span>
  );
}

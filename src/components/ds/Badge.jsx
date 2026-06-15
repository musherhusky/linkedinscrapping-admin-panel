export default function Badge({ className = '', children }) {
  return (
    <span className={`inline-flex items-center text-[10px] font-bold tracking-[.1em] uppercase px-[9px] py-[3px] rounded-full bg-acc-soft text-acc-deep ${className}`}>
      {children}
    </span>
  );
}

export default function Tile({ className = '', children, ...props }) {
  return (
    <div
      className={`bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

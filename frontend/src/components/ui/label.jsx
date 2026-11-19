export function Label({ className = "", ...props }) {
  return <label className={`block text-sm font-medium text-[#0F2747] ${className}`} {...props} />;
}

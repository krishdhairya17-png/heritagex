import { useId, useState } from "react";

export function Switch({ checked, defaultChecked = false, onCheckedChange, className = "", ...props }) {
  const generatedId = useId();
  const [internalValue, setInternalValue] = useState(defaultChecked);
  const controlled = typeof checked === "boolean";
  const isChecked = controlled ? checked : internalValue;

  const toggle = () => {
    const next = !isChecked;
    if (!controlled) {
      setInternalValue(next);
    }
    if (onCheckedChange) {
      onCheckedChange(next);
    }
  };

  return (
    <button
      type="button"
      role="switch"
      id={generatedId}
      aria-checked={isChecked}
      onClick={toggle}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isChecked ? "bg-[#0F2747]" : "bg-[#CBD5E1]"} ${className}`}
      {...props}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isChecked ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}

import React from "react";

const variantClass = {
  default: "bg-[#0F2747] text-white hover:bg-[#0a1b32] border border-transparent",
  outline: "bg-white text-[#0F2747] border border-[#D7DEE8] hover:bg-[#F8F9FA]",
};

export const Button = React.forwardRef(function Button(
  { className = "", variant = "default", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${variantClass[variant] || variantClass.default} ${className}`}
      {...props}
    />
  );
});

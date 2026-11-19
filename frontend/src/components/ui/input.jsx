import React from "react";

export const Input = React.forwardRef(function Input({ className = "", ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`w-full rounded-md border border-[#D7DEE8] bg-white px-3 py-2 text-sm text-[#0F2747] outline-none transition-shadow focus:border-[#0F2747] focus:ring-2 focus:ring-[#0F2747]/10 ${className}`}
      {...props}
    />
  );
});

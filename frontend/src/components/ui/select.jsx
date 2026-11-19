import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

const SelectContext = createContext(null);

export function Select({ value, defaultValue = "", onValueChange, children }) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState({});
  const containerRef = useRef(null);

  const controlled = typeof value !== "undefined";
  const selectedValue = controlled ? value : internalValue;

  useEffect(() => {
    const handler = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const contextValue = useMemo(() => ({
    selectedValue,
    open,
    setOpen,
    setValue: (next) => {
      if (!controlled) {
        setInternalValue(next);
      }
      if (onValueChange) {
        onValueChange(next);
      }
      setOpen(false);
    },
    registerItem: (itemValue, label) => {
      setItems((previous) => ({ ...previous, [itemValue]: label }));
    },
    items,
  }), [selectedValue, open, controlled, onValueChange, items]);

  return (
    <div className="relative" ref={containerRef}>
      <SelectContext.Provider value={contextValue}>{children}</SelectContext.Provider>
    </div>
  );
}

export function SelectTrigger({ className = "", children, ...props }) {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("SelectTrigger must be used inside Select");
  }

  return (
    <button
      type="button"
      className={`w-full rounded-md border border-[#D7DEE8] bg-white px-3 py-2 text-left text-sm text-[#0F2747] outline-none transition-shadow focus:border-[#0F2747] focus:ring-2 focus:ring-[#0F2747]/10 flex items-center justify-between gap-3 ${className}`}
      onClick={() => context.setOpen(!context.open)}
      aria-haspopup="listbox"
      aria-expanded={context.open}
      {...props}
    >
      {children}
      <ChevronDown className="h-4 w-4 text-[#495057]" />
    </button>
  );
}

export function SelectValue({ placeholder = "Select..." }) {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("SelectValue must be used inside Select");
  }

  if (!context.selectedValue) {
    return <span className="text-[#495057]">{placeholder}</span>;
  }

  return <span>{context.items[context.selectedValue] || context.selectedValue}</span>;
}

export function SelectContent({ className = "", children }) {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("SelectContent must be used inside Select");
  }

  if (!context.open) {
    return null;
  }

  return (
    <div className={`absolute z-50 mt-1 w-full rounded-md border border-[#D7DEE8] bg-white p-1 shadow-lg overflow-y-auto max-h-72 ${className}`} role="listbox">
      {children}
    </div>
  );
}

export function SelectItem({ value, className = "", children }) {
  const context = useContext(SelectContext);
  if (!context) {
    throw new Error("SelectItem must be used inside Select");
  }

  useEffect(() => {
    context.registerItem(value, String(children));
  }, [context, value, children]);

  const isSelected = context.selectedValue === value;

  return (
    <button
      type="button"
      className={`w-full rounded px-2 py-2 text-left text-sm ${isSelected ? "bg-[#0F2747] text-white" : "text-[#0F2747] hover:bg-[#F8F9FA]"} ${className}`}
      onClick={() => context.setValue(value)}
      role="option"
      aria-selected={isSelected}
    >
      {children}
    </button>
  );
}

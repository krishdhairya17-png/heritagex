import { createContext, useContext, useId } from "react";

const RadioGroupContext = createContext(null);

export function RadioGroup({ value, onValueChange, className = "", children, name }) {
  const generatedName = useId();
  return (
    <RadioGroupContext.Provider value={{ value, onValueChange, name: name || generatedName }}>
      <div className={className} role="radiogroup">{children}</div>
    </RadioGroupContext.Provider>
  );
}

export function RadioGroupItem({ value, className = "", ...props }) {
  const context = useContext(RadioGroupContext);
  if (!context) {
    throw new Error("RadioGroupItem must be used inside RadioGroup");
  }

  return (
    <input
      type="radio"
      name={context.name}
      value={value}
      checked={context.value === value}
      onChange={() => context.onValueChange(value)}
      className={`h-4 w-4 ${className}`}
      {...props}
    />
  );
}

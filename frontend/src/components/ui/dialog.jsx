import { createContext, useContext } from "react";
import { X } from "lucide-react";

const DialogContext = createContext(null);

export function Dialog({ open, onOpenChange, children }) {
  return (
    <DialogContext.Provider value={{ open: Boolean(open), onOpenChange }}>
      {children}
    </DialogContext.Provider>
  );
}

export function DialogContent({ className = "", children }) {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("DialogContent must be used inside Dialog");
  }

  if (!context.open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/45"
        onClick={() => context.onOpenChange(false)}
        aria-label="Close dialog"
      />
      <div className={`relative w-full rounded-xl bg-white border border-[#D7DEE8] shadow-2xl p-5 ${className}`}>
        <button
          type="button"
          className="absolute right-3 top-3 rounded p-1 text-[#495057] hover:bg-[#F3F4F6]"
          onClick={() => context.onOpenChange(false)}
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function DialogHeader({ className = "", ...props }) {
  return <div className={`mb-4 ${className}`} {...props} />;
}

export function DialogTitle({ className = "", ...props }) {
  return <h2 className={`text-lg font-bold ${className}`} {...props} />;
}

export function DialogDescription({ className = "", ...props }) {
  return <p className={`text-sm mt-1 ${className}`} {...props} />;
}

export function DialogFooter({ className = "", ...props }) {
  return <div className={`mt-4 flex items-center justify-end gap-2 ${className}`} {...props} />;
}

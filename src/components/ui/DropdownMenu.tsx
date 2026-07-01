import * as React from "react"
import { cn } from "../../lib/utils"

export function DropdownMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="relative inline-block text-left" onMouseLeave={() => setOpen(false)}>
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child as any, { open, setOpen })
        }
        return child
      })}
    </div>
  )
}

export function DropdownMenuTrigger({ children, open, setOpen }: any) {
  return (
    <div onClick={() => setOpen(!open)} className="cursor-pointer">
      {children}
    </div>
  )
}

export function DropdownMenuContent({ children, align = "end", open, setOpen }: any) {
  if (!open) return null
  return (
    <div className={cn(
      "absolute z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 bg-card",
      align === "end" ? "right-0" : "left-0",
      "mt-2"
    )}>
      {React.Children.map(children, child => {
        if (React.isValidElement(child)) {
          return React.cloneElement(child as any, { setOpen })
        }
        return child
      })}
    </div>
  )
}

export function DropdownMenuItem({ children, className, onClick, setOpen }: any) {
  return (
    <button
      className={cn(
        "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className
      )}
      onClick={(e) => {
        onClick?.(e)
        setOpen?.(false)
      }}
    >
      {children}
    </button>
  )
}

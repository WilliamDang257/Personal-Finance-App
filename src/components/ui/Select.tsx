import * as React from "react"
import { cn } from "../../lib/utils"
import { ChevronDown } from "lucide-react"

const SelectContext = React.createContext<{
  value?: string
  onValueChange?: (value: string) => void
}>({})

export function Select({ value, onValueChange, children }: any) {
  return (
    <SelectContext.Provider value={{ value, onValueChange }}>
      <div className="relative w-full">{children}</div>
    </SelectContext.Provider>
  )
}

export function SelectTrigger({ children, className }: any) {
  return (
    <div className={cn(
      "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}>
      {children}
      <ChevronDown className="h-4 w-4 opacity-50" />
    </div>
  )
}

export function SelectValue({ placeholder }: { placeholder?: string }) {
  const { value } = React.useContext(SelectContext)
  return <span>{value || placeholder}</span>
}

export function SelectContent({ children }: any) {
  const { value, onValueChange } = React.useContext(SelectContext)
  return (
    <select
      value={value}
      onChange={(e) => onValueChange?.(e.target.value)}
      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
    >
      {children}
    </select>
  )
}

export function SelectItem({ value, children }: { value: string, children: React.ReactNode }) {
  return <option value={value}>{children}</option>
}

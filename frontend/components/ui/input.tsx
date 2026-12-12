import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-full border border-input bg-card/60 px-5 text-sm shadow-xs outline-none backdrop-blur transition placeholder:text-muted-foreground file:text-sm file:font-medium disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-signal focus-visible:ring-4 focus-visible:ring-signal/15",
        className
      )}
      {...props}
    />
  )
}

export { Input }

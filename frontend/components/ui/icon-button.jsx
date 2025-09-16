import * as React from "react"
import { cn } from "@/lib/utils"

export const IconButton = React.forwardRef(({ 
  className, 
  children, 
  variant = "ghost", 
  size = "sm", 
  ...props 
}, ref) => {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        {
          "hover:bg-accent/30 hover:text-accent-foreground": variant === "ghost",
          "bg-neutral-800 text-white hover:bg-neutral-700": variant === "default",
          "h-8 w-8": size === "sm",
          "h-10 w-10": size === "md", 
          "h-12 w-12": size === "lg",
        },
        className
      )}
      ref={ref}
      {...props}
    >
      {children}
    </button>
  )
})
IconButton.displayName = "IconButton" 
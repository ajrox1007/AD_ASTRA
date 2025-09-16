import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "./button"

export const FileButton = React.forwardRef(({ 
  className, 
  children, 
  onChange,
  accept,
  ...props 
}, ref) => {
  const inputRef = React.useRef(null)
  
  const handleClick = () => {
    inputRef.current?.click()
  }

  return (
    <div className={className}>
      <Button
        onClick={handleClick}
        className="rounded-full h-12 px-8"
        {...props}
      >
        {children || "Choose file"}
      </Button>
      <input 
        type="file"
        className="hidden"
        ref={inputRef}
        onChange={onChange}
        accept={accept}
      />
    </div>
  )
})
FileButton.displayName = "FileButton" 
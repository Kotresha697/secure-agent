import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex min-h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-indigo-500 text-white hover:bg-indigo-400',
        secondary: 'border border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text)] hover:brightness-110',
        outline: 'border border-[var(--border)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-soft)]',
        ghost: 'bg-transparent text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--text)]',
        destructive: 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25',
      },
      size: {
        default: 'px-3',
        sm: 'min-h-8 px-2.5 text-[11px]',
        icon: 'h-9 w-9 px-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export function Button({
  asChild = false,
  className,
  size,
  variant,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(buttonVariants({ className, size, variant }))} {...props} />
}

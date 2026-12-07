import { useRef } from 'react'
import { useAmountsHidden } from '../lib/amountVisibility.js'

function formatAmount(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function caretAfterDigits(value, digitCount) {
  if (digitCount <= 0) return 0
  let count = 0
  for (let index = 0; index < value.length; index += 1) {
    if (/\d/.test(value[index])) count += 1
    if (count === digitCount) return index + 1
  }
  return value.length
}

export default function MoneyInput({ value, onValueChange, className, ...props }) {
  const inputRef = useRef(null)
  const hidden = useAmountsHidden()

  const onChange = (event) => {
    const rawInput = event.currentTarget.value
    const digitsBeforeCaret = rawInput.slice(0, event.currentTarget.selectionStart || 0).replace(/\D/g, '').length
    const nextValue = rawInput.replace(/\D/g, '')
    onValueChange(nextValue)
    requestAnimationFrame(() => {
      if (!inputRef.current) return
      const formatted = formatAmount(nextValue)
      const caret = caretAfterDigits(formatted, digitsBeforeCaret)
      inputRef.current.setSelectionRange(caret, caret)
    })
  }

  return (
    <input
      {...props}
      ref={inputRef}
      type="text"
      inputMode={hidden ? undefined : 'numeric'}
      className={className}
      value={hidden ? '****' : formatAmount(value)}
      onChange={hidden ? undefined : onChange}
      readOnly={hidden || props.readOnly}
    />
  )
}

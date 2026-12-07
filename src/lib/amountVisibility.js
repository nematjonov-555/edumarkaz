import { useSyncExternalStore } from 'react'

const KEY = 'edunur_hide_amounts'
let hidden = typeof window !== 'undefined' && window.localStorage.getItem(KEY) === '1'
const listeners = new Set()

function emit() {
  listeners.forEach((listener) => listener())
}

export function isAmountsHidden() {
  return hidden
}

export function setAmountsHidden(value) {
  hidden = Boolean(value)
  if (typeof window !== 'undefined') window.localStorage.setItem(KEY, hidden ? '1' : '0')
  emit()
}

export function toggleAmountsHidden() {
  setAmountsHidden(!hidden)
}

export function subscribeAmounts(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAmountsHidden() {
  return useSyncExternalStore(subscribeAmounts, isAmountsHidden, () => false)
}

export function maskMoney(value, masked = "**** so'm") {
  return hidden ? masked : value
}

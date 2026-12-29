export interface NavigationClickEvent {
  button: number
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  target: EventTarget | null
}

export function shouldOpenInNewTab(event: NavigationClickEvent): boolean {
  return event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey
}

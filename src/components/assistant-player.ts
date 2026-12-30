import { useEffect } from "react"
import type { Control } from "./assistant-commands"

// Only the player that owns this session may acknowledge a transport command.
const eventName = "tmanina-player-command"
export function controlPlayer(action: Control) {
  return !window.dispatchEvent(new CustomEvent(eventName, { detail: action, cancelable: true }))
}

export function usePlayerCommands(
  owns: boolean,
  playing: boolean,
  toggle: () => void,
  setTimer: (minutes: number) => void,
  tune?: (station: number) => void,
) {
  useEffect(() => {
    function handle(event: Event) {
      if (event.defaultPrevented) return
      const action: Control = (event as CustomEvent).detail
      if (typeof action === "object" && "station" in action) {
        if (!tune) return
        tune(action.station)
      } else if (!owns) return
      else if (typeof action === "object") setTimer(action.minutes)
      else if ((action === "resume") !== playing) toggle()
      event.preventDefault()
    }
    window.addEventListener(eventName, handle)
    return () => window.removeEventListener(eventName, handle)
  }, [owns, playing, toggle, setTimer, tune])
}

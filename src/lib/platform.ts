/** Small facts about the device the app runs on. */

/** Whether shortcuts use Command rather than Control (Apple devices). */
export const usesCommandKey =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)

/** How to write the command palette's shortcut on this device. */
export const PALETTE_SHORTCUT = usesCommandKey ? 'Cmd K' : 'Ctrl K'

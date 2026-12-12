/** Send the opening call? Only before any call this meeting, in silence, with no whispers yet and some context. */
export const isOpeningCall = (called: boolean, pendingWords: number, whispers: number, context: string): boolean =>
  !called && pendingWords === 0 && whispers === 0 && context.trim() !== "";

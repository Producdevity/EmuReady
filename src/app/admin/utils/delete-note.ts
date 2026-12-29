/** The server counts every report, while the numbers in the lists leave out the hidden ones. */
export function getDeleteNote(noun: string) {
  return `Reports that are pending, rejected or deleted count too. With one of them, the ${noun} is not deleted. You cannot undo this.`
}

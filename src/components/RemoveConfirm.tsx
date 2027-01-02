import { useState } from 'react'
import { ConfirmDialog } from './ConfirmDialog'

/**
 * Asks before removing respondents from the project. Cancelling puts the focus back where it was;
 * after a removal the page moves it to a row that is left.
 */
export function RemoveConfirm({ names, hidden, onConfirm, onCancel }: {
  names: string[]
  /** How many of them the filters or the search leave out of the table. */
  hidden: number
  onConfirm: () => void
  onCancel: () => void
}) {
  const who = names.length === 1 ? names[0] : `${names.length} respondents`
  /** What had the focus when the dialog opened (the row menu has closed by then, giving it back to the cell). */
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  const cancel = () => {
    onCancel()
    requestAnimationFrame(() => opener?.focus({ preventScroll: true }))
  }
  return (
    <ConfirmDialog
      title={`Remove ${who} from this project?`}
      confirmLabel={names.length === 1 ? 'Remove respondent' : `Remove ${who}`}
      onConfirm={onConfirm}
      onCancel={cancel}
    >
      {names.length > 1 && hidden > 0 ? (
        <strong>This includes {hidden} respondent{hidden === 1 ? '' : 's'} hidden by your filters or search.</strong>
      ) : (
        <>{names.length === 1 ? 'They' : 'These respondents'} will no longer appear in this list.</>
      )}{' '}
      This can’t be undone.
    </ConfirmDialog>
  )
}

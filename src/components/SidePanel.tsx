import type { ReactNode, Ref } from 'react'
import { Button } from '@discuss-ds/ui'
import { FILTER_MAX_W, FILTER_MIN_W } from './FilterPanel'
import { closeOnEscape } from './closeOnEscape'
import { Icon, type IconName } from './Icon'
import { PanelResize } from './PanelResize'

interface Props {
  id: string
  title: string
  icon: IconName
  /** True when the docked panel can be resized. */
  resizable: boolean
  width: number
  onWidthChange: (width: number) => void
  closeRef: Ref<HTMLButtonElement>
  onClose: () => void
  children: ReactNode
}

/**
 * A side panel in the detail panel's place, with the same bar as the filters drawer: Views and
 * Columns open here, so Filters, Views and Columns all open the same way. Shares the filters
 * drawer's width.
 */
export function SidePanel({ id, title, icon, resizable, width, onWidthChange, closeRef, onClose, children }: Props) {
  return (
    <aside id={id} className="detail tool-panel" aria-labelledby={`${id}-h`} onKeyDown={closeOnEscape(onClose)}>
      {resizable && (
        <PanelResize label={`Resize ${title.toLowerCase()} panel`} width={width} min={FILTER_MIN_W} max={FILTER_MAX_W} onWidthChange={onWidthChange} />
      )}
      <div className="detail-bar">
        <span className="detail-kind" id={`${id}-h`}>
          <Icon name={icon} />
          {title}
        </span>
        <span className="detail-bar-actions">
          <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label={`Close ${title.toLowerCase()}`} title="Close" onClick={onClose}>
            <Icon name="x" />
          </Button>
        </span>
      </div>
      <div className="detail-scroll tool-panel-body">{children}</div>
    </aside>
  )
}

import { createContext, useContext, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { Checkbox } from '../../components/Checkbox'
import { Icon, type IconName } from '../../components/Icon'
import { Tag } from '../../components/Tag'
import { emailRule } from '../../table/respondentsTable'
import './TableStates.css'

/**
 * Every type and state of a column header, and every state of a cell and of a row, at once, to compare. They are still pictures made with the table's
 * own classes: only one cell can have the focus and only one row the mouse, so the table itself can't
 * show them together. `is-shown-*` stands in for the mouse and the focus (see TableStates.css).
 */

const EMAIL = 'ana.costa@example.com'
const INVALID = 'ana'
const EMAIL_ERROR = emailRule(() => false).check?.(INVALID)

const value = <span className="cell-main">{EMAIL}</span>
const pencil = <span className="cell-edit-trail"><Icon name="pencil" /></span>

/** Storybook's Measure tool is on: it only finds what the mouse can reach. */
export const Measuring = createContext(false)

/** So does our Inspect tool, which marks the page when it is on (see .storybook/inspect). */
function watchInspect(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: ['data-inspect'] })
  return () => observer.disconnect()
}
const isInspecting = () => document.documentElement.hasAttribute('data-inspect')

function State({ name, children }: { name: string; children: ReactNode }) {
  const measuring = useContext(Measuring)
  const inspecting = useSyncExternalStore(watchInspect, isInspecting)
  return (
    <figure className="state">
      <figcaption>{name}</figcaption>
      {/* A picture: the mouse and the keyboard skip it, except to measure or inspect it */}
      <div inert={!measuring && !inspecting} data-inspect-area="">{children}</div>
    </figure>
  )
}

function Cell({ name, row = '', cell = '', below, children }: { name: string; row?: string; cell?: string; below?: ReactNode; children: ReactNode }) {
  return (
    <State name={name}>
      <div className="tbl state-cell">
        <div className="tbody">
          <div className={`tr ${row}`}>
            <div className={`td ${cell}`}>{children}</div>
          </div>
        </div>
      </div>
      {below}
    </State>
  )
}

interface HeaderProps {
  name: string
  label?: string
  /** An icon in place of the name. */
  icon?: IconName
  width?: number
  /** The header's own classes: `is-shown-*` for the mouse and the keyboard, or the table's. */
  look?: string
  sorted?: 'asc' | 'desc'
  filtered?: boolean
  pinned?: boolean
  pii?: boolean
  menuOpen?: boolean
  resizing?: boolean
  moving?: boolean
}

function Header({ name, label = 'Qualification', icon, width = 200, look = '', sorted, filtered, pinned, pii, menuOpen, resizing, moving }: HeaderProps) {
  const classes = ['th', icon && 'th-icon-col', sorted && 'th-sorted', filtered && 'th-filtered', moving && 'is-col-dragged', look].filter(Boolean).join(' ')
  return (
    <State name={name}>
      <div className="tbl state-header" style={{ '--grid-cols': `${width}px` } as CSSProperties}>
        <div className="tr thead">
          <div className={classes}>
            <span className="th-label">
              <span className="th-text">
                {pinned && <span className="th-pin"><Icon name="pin" small /></span>}
                {icon ? <span className="th-icon"><Icon name={icon} /></span> : <span className="th-name">{label}</span>}
                <span className="th-sort-icon"><Icon name={sorted === 'desc' ? 'arrowDownBold' : 'arrowUpBold'} /></span>
              </span>
            </span>
            {filtered && <span className="icon-btn th-filter"><Icon name="funnelSimple" /></span>}
            {pii && <span className="th-pii">PII</span>}
            <span className="icon-btn th-menu" aria-expanded={menuOpen}><Icon name="dotsVerticalBold" /></span>
            <span className={resizing ? 'resize-handle is-resizing' : 'resize-handle'} />
          </div>
        </div>
        {moving && (
          <>
            <span className="col-drop-line" />
            <span className="col-drag-ghost"><Icon name="dotsSixVertical" small /><span className="col-drag-ghost-name">{label}</span></span>
          </>
        )}
      </div>
    </State>
  )
}

export function HeaderTypesExample() {
  return (
    <div className="states states-cells">
      <Header name="Text" />
      <Header name="Icon" icon="videoCamera" width={90} />
      <Header name="PII" label="Email" pii />
      <State name="Add column">
        <div className="tbl state-header" style={{ '--grid-cols': '48px' } as CSSProperties}>
          <div className="tr thead">
            <div className="th th-add"><span className="icon-btn"><Icon name="plus" /></span></div>
          </div>
        </div>
      </State>
    </div>
  )
}

export function HeaderStatesExample() {
  return (
    <div className="states states-cells">
      <Header name="Default" />
      <Header name="Hover" look="is-shown-hover" />
      <Header name="Selected" look="is-shown-hover is-shown-selected" />
      <Header name="Menu open" menuOpen />
      <Header name="Sorted, ascending" sorted="asc" />
      <Header name="Sorted, descending" sorted="desc" />
      <Header name="Filtered" filtered />
      <Header name="Pinned" pinned />
      <Header name="Resizing" look="is-shown-hover" resizing />
      <Header name="Moving" moving />
    </div>
  )
}

export function CellStatesExample() {
  return (
    <div className="states states-cells">
      <Cell name="Default"><div className="cell-edit">{value}{pencil}</div></Cell>
      <Cell name="Empty"><div className="cell-edit">{pencil}</div></Cell>
      <Cell name="Hover" row="is-shown-hover"><div className="cell-edit">{value}{pencil}</div></Cell>
      <Cell name="Selected" cell="is-shown-selected"><div className="cell-edit">{value}{pencil}</div></Cell>
      <Cell name="Editing"><input className="cell-input" value={EMAIL} readOnly aria-label="Email" /></Cell>
      <Cell name="Options open">
        <div className="cell-edit" data-open="">
          <span className="chip-list"><Tag>Main</Tag></span>
          <span className="cell-edit-trail"><Icon name="caretDown" /></span>
        </div>
      </Cell>
      <Cell
        name="Error"
        below={
          <div className="cell-hint is-error">
            <span className="cell-hint-msg"><Icon name="warningCircleFill" small />{EMAIL_ERROR}</span>
          </div>
        }
      >
        <input className="cell-input" value={INVALID} readOnly aria-invalid="true" aria-label="Email" />
      </Cell>
      <Cell name="View only, selected" cell="is-shown-selected"><div className="cell-edit is-readonly">{value}</div></Cell>
      <Cell name="Not available"><span className="cell-dash">Not shared</span></Cell>
    </div>
  )
}

function Row({ name, row = '', number, menuOpen }: { name: string; row?: string; number: ReactNode; menuOpen?: boolean }) {
  return (
    <State name={name}>
      <div className="tbl state-row">
        <div className="tbody">
          <div className={`tr ${row}`}>
            <div className="row-head">{number}</div>
            <div className="td sticky">
              <span className="who"><span className="who-name">Ana Costa</span></span>
              <span className="icon-btn row-menu" aria-expanded={menuOpen}><Icon name="dotsVerticalBold" /></span>
            </div>
            <div className="td"><div className="cell-edit">{value}</div></div>
          </div>
        </div>
      </div>
    </State>
  )
}

export function RowStatesExample() {
  const number = <span className="row-num" />
  return (
    <div className="states">
      <Row name="Default" number={number} />
      <Row name="Hover" row="is-shown-hover" number={number} />
      <Row name="Menu open" number={number} menuOpen />
      <Row
        name="Selected"
        row="is-picked"
        number={<span className="row-select"><Checkbox checked onCheckedChange={() => {}} aria-label="Select Ana Costa" />{number}</span>}
      />
    </div>
  )
}

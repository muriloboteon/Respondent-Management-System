import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { Badge, Button, TabItem, TabNavigation, Tabs, TabsContent } from '@discuss-ds/ui'
import { initialsFor, signedConsentForms, type Respondent, type RespondentActivity } from '@data/respondents'
import { FloatingMenu } from './FloatingMenu'
import { Icon } from './Icon'
import { keepTabInside } from './keepTabInside'
import { PanelText } from './PanelField'
import { PanelResize } from './PanelResize'
import { ConsentFields, ProfileFields, StudiesFields } from './RespondentFields'
import { ASSIGN_ITEMS, withInterviewSessions } from './respondentActions'
import type { CustomColumnDef } from '../table/customColumns'
import { NAME_RULE } from '../table/respondentsTable'

/** Width limits for the docked side panel. */
export const DETAIL_MIN_W = 360
export const DETAIL_MAX_W = 720

export type DetailTab = 'profile' | 'studies' | 'consent'

interface Props {
  r: Respondent
  /** The tab on view. It stays from one respondent to the next, so the same tab can be read across several people. */
  tab: DetailTab
  onTabChange: (tab: DetailTab) => void
  /** Whether the project has segments: without them, their group is left out. */
  hasSegments: boolean
  /** The project's custom columns, the same as in the table. */
  customColumns: readonly CustomColumnDef[]
  /** View only: the respondent's information without anything that changes it (Assign, Remove, edits). */
  readOnly?: boolean
  /** True when the detail is expanded into a centered modal. */
  asDialog: boolean
  /** True when the docked panel can be resized. */
  resizable: boolean
  width: number
  closeRef: Ref<HTMLButtonElement>
  prevId: string | null
  nextId: string | null
  onNavigate: (id: string) => void
  onWidthChange: (width: number) => void
  /** True when the panel is shown as a centered modal instead of the side panel. */
  expanded: boolean
  onToggleExpand: () => void
  onClose: () => void
  /** Asks to remove this respondent from the project. */
  onRemove: () => void
  /** Saves a change to this respondent (the same update the table's editable cells make). */
  onUpdate: (patch: Partial<Respondent>) => void
  /** Whether another respondent has this email. */
  emailTaken: (email: string) => boolean
  /** Opens the respondent's recorded tech check. */
  onOpenTechCheck: () => void
  /** Whether the user can open answers and recordings. */
  canOpenResults: boolean
  /** Reminds the respondent of an async activity. */
  onRemind: (activity: RespondentActivity) => void
}

export function DetailPanel({
  r, tab, onTabChange, hasSegments, customColumns, readOnly = false, asDialog, resizable, width, closeRef, prevId, nextId, onNavigate, onWidthChange, expanded, onToggleExpand, onClose, onRemove, onUpdate, emailTaken, onOpenTechCheck, canOpenResults, onRemind,
}: Props) {
  const [assignOpen, setAssignOpen] = useState(false)
  // Previous and Next keep the focus on their button, so the new name is announced
  const [moved, setMoved] = useState(false)
  const headRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  // A tab opened from the table, with the panel scrolled down, shows from its top
  useLayoutEffect(() => {
    const scroll = scrollRef.current
    if (scroll && headRef.current) scroll.scrollTop = Math.min(scroll.scrollTop, headRef.current.offsetHeight)
  }, [tab])
  const move = (id: string | null) => {
    if (!id) return
    setMoved(true)
    onNavigate(id)
  }
  const consentCount = signedConsentForms(r).length
  const assignItems = withInterviewSessions(
    ASSIGN_ITEMS,
    (session) => onUpdate({ interviews: r.interviews?.includes(session.id) ? [] : [session.id] }),
    r.interviews ?? [],
  )

  return (
    <aside
      className="detail"
      aria-labelledby="detail-h"
      role={asDialog ? 'dialog' : undefined}
      aria-modal={asDialog || undefined}
      onKeyDown={asDialog ? keepTabInside : undefined}
    >
      {resizable && (
        <PanelResize label="Resize respondent panel" width={width} min={DETAIL_MIN_W} max={DETAIL_MAX_W} onWidthChange={onWidthChange} />
      )}

      <p className="sr-only" role="status">{moved ? r.name : ''}</p>

      <div className="detail-bar">
        <span className="detail-kind is-quiet">
          <Icon name="user" />
          Respondent
        </span>
        <span className="detail-bar-actions">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Previous respondent" title="Previous respondent" disabled={!prevId} onClick={() => move(prevId)}>
            <Icon name="caretUp" />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Next respondent" title="Next respondent" disabled={!nextId} onClick={() => move(nextId)}>
            <Icon name="caretDown" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={expanded ? 'Collapse to side panel' : 'Expand to modal'}
            title={expanded ? 'Collapse to side panel' : 'Expand'}
            onClick={onToggleExpand}
          >
            <Icon name={expanded ? 'arrowsIn' : 'arrowsOut'} />
          </Button>
          <span className="bar-sep" aria-hidden="true" />
          <Button ref={closeRef} type="button" variant="ghost" size="icon-sm" aria-label="Close respondent detail" title="Close" onClick={onClose}>
            <Icon name="x" />
          </Button>
        </span>
      </div>

      <Tabs ref={scrollRef} value={tab} onValueChange={(next) => onTabChange(next as DetailTab)} className="detail-scroll">
        <header className="detail-head" ref={headRef}>
          {/* Named by the respondent alone: the field inside reads "Name: …. Edit" */}
          <h2 id="detail-h" aria-label={r.name}>
            {readOnly ? r.name : (
              <PanelText
                key={r.id}
                label="Name"
                className="detail-name"
                textClassName="detail-name-text"
                value={r.name}
                rule={NAME_RULE}
                readOnly={false}
                onCommit={(name) => onUpdate({ name, initials: initialsFor(name) })}
              />
            )}
          </h2>
          {/* Same actions as the bulk actions and the row menu; Export and Remove are
              icon-only here. */}
          <span className="detail-actions">
            {!readOnly && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                data-menu-anchor="detail-assign"
                aria-haspopup="menu"
                aria-expanded={assignOpen}
                onClick={() => setAssignOpen((open) => !open)}
              >
                Assign
                <Icon name="caretDown" small />
              </button>
            )}
            <button type="button" className="btn btn-sm btn-outline btn-icon" aria-label="Export to CSV" title="Export to CSV">
              <Icon name="download" />
            </button>
            {!readOnly && (
              <button type="button" className="btn btn-sm btn-outline btn-danger btn-icon" aria-label="Remove from project" title="Remove from project" onClick={onRemove}>
                <Icon name="trash" />
              </button>
            )}
          </span>
        </header>

        <div className="detail-tabs">
          <TabNavigation variant="filter" aria-label="Respondent information">
            <TabItem value="profile">Profile</TabItem>
            <TabItem value="studies">Studies</TabItem>
            <TabItem value="consent" aria-label={consentCount > 0 ? `Consent, ${consentCount} signed ${consentCount === 1 ? 'form' : 'forms'}` : undefined}>
              Consent
              {consentCount > 0 && <Badge type="count" className="detail-tab-count">{consentCount}</Badge>}
            </TabItem>
          </TabNavigation>
        </div>
        <TabsContent value="profile" className="detail-body">
          <ProfileFields key={r.id} r={r} hasSegments={hasSegments} customColumns={customColumns} readOnly={readOnly} onUpdate={onUpdate} emailTaken={emailTaken} />
        </TabsContent>
        <TabsContent value="studies" className="detail-body">
          <StudiesFields key={r.id} r={r} readOnly={readOnly} canOpenResults={canOpenResults} onUpdate={onUpdate} onOpenTechCheck={onOpenTechCheck} onRemind={onRemind} />
        </TabsContent>
        <TabsContent value="consent" className="detail-body">
          <ConsentFields r={r} />
        </TabsContent>
      </Tabs>

      {/* In the page's body: the modal's transform would otherwise trap the fixed menu inside it */}
      {assignOpen && !readOnly &&
        createPortal(
          <FloatingMenu
            anchorKey="detail-assign"
            label={`Assign ${r.name}`}
            align="start"
            width={200}
            items={assignItems}
            onClose={() => setAssignOpen(false)}
          />,
          document.body,
        )}
    </aside>
  )
}

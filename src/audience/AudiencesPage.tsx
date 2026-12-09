import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  TabItem,
  TabNavigation,
  Tabs,
} from '@discuss-ds/ui'
import { Icon } from '../components/Icon'
import { navigate, routeHash } from '../study/router'
import { AudienceEditor } from './AudienceEditor'
import { MODAL_HIDDEN, editorRoute, isEditorVersion, setEditorVersion, useEditorVersion } from './editorVersion'
import { MAX_AUDIENCES, SESSIONS_DEFAULT, audienceLabel, criteriaEntries, otherEntries, segmentLabel, type ProjectAudience } from './model'
import { deleteAudience, useProjectAudiences } from './store'

/** Zones in short words, for the criteria chips. */
const ZONE_SHORT: Record<string, string> = {
  AFR: 'Africa',
  APAC: 'Asia-Pacific',
  EUR: 'Europe',
  NAZ: 'North America',
  MAZ: 'Central America & Caribbean',
  SAZ: 'South America',
}

/** The criteria as chip labels, one per segment: "Gender: Female", "Zone: South America". */
function criteriaChips(a: ProjectAudience): string[] {
  return [
    ...criteriaEntries(a.criteria).map(([key, values]) => `${segmentLabel(key)}: ${values.map((v) => (key === 'zone' ? (ZONE_SHORT[v] ?? v) : v)).join(', ')}`),
    ...otherEntries(a.otherCriteria).map(([s, values]) => `${s.label}: ${values.join(', ')}`),
    ...a.newSegments.map((s) => `${s.name}: ${s.value}`),
  ]
}

/** "1 session", "10 sessions". */
const sessionsLabel = (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`

/**
 * The Audience Profiles page: the project's profiles (five at most) as cards one below the other, each with
 * its name, who it is in plain words, its number of sessions and its criteria. A card opens its editor; edit, "view in
 * grid" and delete are in its menu. The Overview only links here.
 *
 * Built with the Discuss Design System (@discuss-ds/ui): buttons, criteria badges, the card menu and the
 * delete confirmation. The editor keeps its own modal; its fields and buttons come from the DS too.
 *
 * `editing` comes from the route: an audience id, 'new', or undefined when no editor is open.
 */
export function AudiencesPage({ editing }: { editing?: string }) {
  const audiences = useProjectAudiences()
  const full = audiences.length >= MAX_AUDIENCES
  const editingAudience = editing && editing !== 'new' ? audiences.find((a) => a.id === editing) : undefined
  const editorOpen = editing === 'new' ? !full : editingAudience !== undefined
  const closeEditor = () => navigate({ name: 'audiences' })

  const [deleting, setDeleting] = useState<ProjectAudience | null>(null)
  // Which editor opens (the modal or the full page), to compare the two
  const version = useEditorVersion()
  const openEditor = (id: string) => navigate(editorRoute(version, id))
  // With the modal hidden, an old link to it (#/audiences/<id>) opens the full page instead
  useEffect(() => {
    if (MODAL_HIDDEN && editing !== undefined) navigate({ name: 'audience-page', audience: editing })
  }, [editing])

  return (
    <div className="page-frame is-narrow audiences-page">
      <header className="page-head">
        <h1 id="page-title" tabIndex={-1}>Audience Profiles</h1>
        <div className="page-actions">
          {/* Prototype only: picks which editor version opens (hidden while the modal is) */}
          {!MODAL_HIDDEN && (
            <Tabs value={version} onValueChange={(v) => isEditorVersion(v) && setEditorVersion(v)}>
              <TabNavigation variant="filter" aria-label="Editor version">
                <TabItem value="modal">Modal</TabItem>
                <TabItem value="page">Full page</TabItem>
              </TabNavigation>
            </Tabs>
          )}
          {audiences.length > 0 && (
            <Button
              disabled={full}
              title={full ? `A project can have up to ${MAX_AUDIENCES} audience profiles. Delete one to add another.` : undefined}
              onClick={() => openEditor('new')}
            >
              New profile
            </Button>
          )}
        </div>
      </header>
      <p className="page-subtitle">Audience profiles in this project. A study can reuse any of them.</p>

      {audiences.length === 0 ? (
        <section className="card oa-empty" aria-label="Audience profiles">
          <p className="oa-empty-title">Who is this project for?</p>
          <p className="oa-empty-text">
            Define up to {MAX_AUDIENCES} audience profiles. People in the grid are sorted into them by their segments.
          </p>
          <div className="oa-empty-actions">
            <Button asChild size="sm">
              <a href={routeHash(editorRoute(version, 'new'))}>
                <Icon name="plus" />
                Create audience profile
              </a>
            </Button>
          </div>
        </section>
      ) : (
        <ul className="profile-grid" aria-label="Audience profiles">
          {audiences.map((a) => {
            const chips = criteriaChips(a)
            return (
              <li key={a.id} className="profile-item">
                {/* The whole card is one button that opens the profile's editor */}
                <button type="button" className="card profile-card" onClick={() => openEditor(a.id)}>
                  <span className="profile-card-name">{audienceLabel(a)}</span>
                  {a.description && <span className="profile-card-desc">{a.description}</span>}
                  {/* One line of tags: the number of sessions, a dot, then the criteria */}
                  <span className="profile-card-criteria">
                    <Badge type="secondary">{sessionsLabel(a.sessions ?? SESSIONS_DEFAULT)}</Badge>
                    <span className="profile-card-dot" aria-hidden="true">·</span>
                    {chips.length > 0 ? (
                      chips.map((c) => <Badge key={c} type="secondary">{c}</Badge>)
                    ) : (
                      <span className="profile-card-empty">No segments yet</span>
                    )}
                  </span>
                </button>
                {/* Beside the card, not inside it: a button can't hold another button */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" className="profile-card-menu" aria-label={`Actions for ${audienceLabel(a)}`}>
                      <Icon name="dotsHorizontal" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem icon={<Icon name="pencil" />} onSelect={() => openEditor(a.id)}>
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(a)}>
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )
          })}
        </ul>
      )}

      {deleting && (
        <Dialog open onOpenChange={(open) => !open && setDeleting(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete “{audienceLabel(deleting)}”?</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <DialogDescription>
                People stay in the grid; they just won&apos;t be sorted into this audience profile any more.
              </DialogDescription>
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => {
                  deleteAudience(deleting.id)
                  setDeleting(null)
                }}
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {editorOpen && !MODAL_HIDDEN && <AudienceEditor key={editing} audience={editingAudience} onClose={closeEditor} />}
    </div>
  )
}

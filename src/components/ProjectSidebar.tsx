import { useState, type CSSProperties } from 'react'
import caretDown from '../assets/sidebar/caret-down.svg'
import caretUp from '../assets/sidebar/caret-up.svg'
import clipboard from '../assets/sidebar/clipboard.svg'
import houseFill from '../assets/sidebar/house-fill.svg'
import house from '../assets/sidebar/house.svg'
import listChecks from '../assets/sidebar/list-checks.svg'
import usersThree from '../assets/sidebar/users-three.svg'
import { PrototypeStatesButton } from '../prototype/PrototypeStates'

type Section = { label: string; icon: string; selectedIcon?: string; items?: string[] }

/** Sections with `items` expand into a submenu; the others are plain links. */
const SECTIONS: Section[] = [
  { label: 'Overview', icon: house, selectedIcon: houseFill },
  { label: 'Fielding', icon: clipboard, items: ['Respondents', 'Upcoming Interviews'] },
  { label: 'Audience Profiles', icon: usersThree },
  { label: 'Screener', icon: listChecks },
]

export const PROJECT_SIDEBAR_ID = 'project-sidebar'

/** The DS icons are single-color (foreground) SVGs, painted with currentColor so hover can tint them. */
function MaskIcon({ src }: { src: string }) {
  return <span className="ps-icon" style={{ '--icon': `url("${src}")` } as CSSProperties} aria-hidden="true" />
}

type ProjectSidebarProps = {
  hidden: boolean
  /** The page being shown: a section, or a submenu item inside one. */
  current: { section: string; item?: string }
  /** A plain section or a submenu item was picked. */
  onNavigate?: (section: string, item?: string) => void
  /** Prototype-only: the button that opens the states drawer (Respondents only, for now). */
  prototypeStates?: { open: boolean; onToggle: () => void }
}

/**
 * Discuss DS "Project Sidebar" (Figma: 04 — Collapsible): a "Project" heading, then the project's
 * sections (the project switcher is in the app header). Sections with a submenu toggle open and closed; the current page's section starts open.
 */
export function ProjectSidebar({ hidden, current, onNavigate, prototypeStates }: ProjectSidebarProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set([current.section]))
  const toggle = (label: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(label)) next.add(label)
      return next
    })

  return (
    <aside className="project-sidebar" id={PROJECT_SIDEBAR_ID} aria-label="Project" hidden={hidden}>
      <nav className="ps-nav" aria-label="Project">
        {/* The project switcher is in the app header's breadcrumb */}
        <p className="ps-heading">Project</p>
        {SECTIONS.map((s) => {
          if (!s.items) {
            const selected = s.label === current.section
            return (
              <button
                key={s.label}
                type="button"
                className="ps-item"
                aria-current={selected ? 'page' : undefined}
                onClick={() => onNavigate?.(s.label)}
              >
                <MaskIcon src={selected && s.selectedIcon ? s.selectedIcon : s.icon} />
                <span className="ps-label">{s.label}</span>
              </button>
            )
          }
          const expanded = open.has(s.label)
          const submenuId = `ps-sub-${s.label.toLowerCase().replace(/\s+/g, '-')}`
          return (
            <div key={s.label} className="ps-group">
              <button
                type="button"
                className="ps-item"
                aria-expanded={expanded}
                aria-controls={s.items.length > 0 ? submenuId : undefined}
                onClick={() => toggle(s.label)}
              >
                <MaskIcon src={s.icon} />
                <span className="ps-label">{s.label}</span>
                {/* As in the DS: caret down while open, caret up while closed */}
                <MaskIcon src={expanded ? caretDown : caretUp} />
              </button>
              {expanded && s.items.length > 0 && (
                <ul className="ps-submenu" id={submenuId}>
                  {s.items.map((item) => (
                    <li key={item}>
                      <button
                        type="button"
                        className="ps-subitem"
                        aria-current={s.label === current.section && item === current.item ? 'page' : undefined}
                        onClick={() => onNavigate?.(s.label, item)}
                      >
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </nav>
      {/* Prototype-only: opens the drawer that switches the page into its edge-case states */}
      {prototypeStates && <PrototypeStatesButton {...prototypeStates} />}
    </aside>
  )
}

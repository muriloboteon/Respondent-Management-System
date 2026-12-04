import { CaretDown, FolderOpen, SidebarSimple } from '@phosphor-icons/react'
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@discuss-ds/ui'
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { useStoredState } from '../hooks/useStoredState'
import { navigate, type Route } from '../study/router'
import { PROJECT_SIDEBAR_ID } from './ProjectSidebar'

/** The projects the switcher offers. The prototype has one project's data, so switching changes only the name. */
const PROJECTS = ['Meal kit retention', 'Checkout redesign', 'Brand perception'] as const
type Project = (typeof PROJECTS)[number]
const isProject = (v: unknown): v is Project => PROJECTS.includes(v as Project)

/**
 * The bar across the top of every page, right of the org rail and above the project sidebar (as in
 * the activity builder): the project sidebar toggle, then the breadcrumb. Built from Discuss Design
 * System components.
 *
 * - On the project's Overview: "Projects / Project ▾"; the caret opens the project switcher.
 * - On a page of the project (`page`): "Project / Page"; the project goes back to the Overview.
 * - On a page under another (`parent`): "Project / Parent / Page"; the parent goes back to it.
 */
export function AppHeader({ navOpen, onToggleNav, page, parent }: {
  navOpen: boolean
  onToggleNav: () => void
  /** The page's name, on every page but the Overview. */
  page?: string
  /** The page this one sits under, if any. */
  parent?: { label: string; route: Route }
}) {
  const [project, setProject] = useStoredState<Project>('respondent-hub:drawer-2:project', PROJECTS[0], isProject)

  return (
    <TooltipProvider>
      <header className="app-header">
        <WithTooltip label={navOpen ? 'Hide project menu' : 'Show project menu'}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={navOpen ? 'Hide project menu' : 'Show project menu'}
            aria-expanded={navOpen}
            aria-controls={PROJECT_SIDEBAR_ID}
            onClick={onToggleNav}
          >
            <SidebarSimple size={20} aria-hidden="true" />
          </Button>
        </WithTooltip>

        <nav className="breadcrumb" aria-label="Breadcrumb">
          {page ? (
            <>
              <WithTooltip label="Back to project">
                <button type="button" className="breadcrumb-link breadcrumb-project" onClick={() => navigate({ name: 'overview' })}>
                  {/* Outline folder, filled on hover and focus */}
                  <FolderOpen size={16} aria-hidden="true" className="folder-idle" />
                  <FolderOpen size={16} weight="fill" aria-hidden="true" className="folder-hover" />
                  <span className="breadcrumb-name">{project}</span>
                </button>
              </WithTooltip>
              <span className="breadcrumb-sep" aria-hidden="true">/</span>
              {parent && (
                <>
                  <button type="button" className="breadcrumb-link" onClick={() => navigate(parent.route)}>
                    <span className="breadcrumb-name">{parent.label}</span>
                  </button>
                  <span className="breadcrumb-sep" aria-hidden="true">/</span>
                </>
              )}
              <CurrentCrumb label={page} />
            </>
          ) : (
            <>
              {/* No projects list in this prototype: the crumb is there for the layout */}
              <WithTooltip label="Back to projects">
                <button type="button" className="breadcrumb-link">Projects</button>
              </WithTooltip>
              <span className="breadcrumb-sep" aria-hidden="true">/</span>
              <span className="breadcrumb-current" aria-current="page">
                <FolderOpen size={16} weight="fill" aria-hidden="true" />
                <span className="breadcrumb-name">{project}</span>
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Switch project">
                    <CaretDown size={16} aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="project-menu">
                  <DropdownMenuRadioGroup value={project} onValueChange={(v) => isProject(v) && setProject(v)}>
                    {PROJECTS.map((p) => (
                      <DropdownMenuRadioItem key={p} value={p}>{p}</DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </nav>
      </header>
    </TooltipProvider>
  )
}

/**
 * The current page's crumb. A long name (an audience profile's, up to 60 characters) is cut with an
 * ellipsis at the crumb's maximum width, and hovering it shows the whole name in a tooltip. Screen
 * readers always get the whole name: it is all in the text.
 */
function CurrentCrumb({ label }: { label: string }) {
  const nameRef = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const el = nameRef.current
    if (!el) return
    const check = () => setCut(el.scrollWidth > el.clientWidth)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [label])

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="breadcrumb-current" aria-current="page">
          <span ref={nameRef} className="breadcrumb-name">{label}</span>
        </span>
      </TooltipTrigger>
      {/* Only when the name doesn't fit: the tooltip has nothing to add otherwise */}
      {cut && <TooltipContent side="bottom">{label}</TooltipContent>}
    </Tooltip>
  )
}

function WithTooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

import { useState } from 'react'
import { createPortal } from 'react-dom'
import avatar from '../assets/sidebar/avatar.png'
import brain from '../assets/sidebar/brain.svg'
import chartDonut from '../assets/sidebar/chart-donut.svg'
import folderSelected from '../assets/sidebar/folder-selected.svg'
import folder from '../assets/sidebar/folder.svg'
import gear from '../assets/sidebar/gear.svg'
import sparkle from '../assets/sidebar/sparkle.svg'
import userCircle from '../assets/sidebar/user-circle.svg'
import { TEST_MODE } from '../prototype/testMode'
import { FloatingMenu } from './FloatingMenu'

type NavItem = { label: string; icon: string; selectedIcon?: string }

const NAV_ITEMS: NavItem[] = [
  { label: 'Projects', icon: folder, selectedIcon: folderSelected },
  { label: 'Personas', icon: userCircle },
  { label: 'Intelligence', icon: brain },
  { label: 'Segments', icon: chartDonut },
  { label: 'Admin', icon: gear },
]

/**
 * Discuss DS "Org Rail" (Figma: 03 — Project Sidebar): org monogram, the org-level areas,
 * then the AI button and the account avatar pinned to the bottom. This page lives under Projects.
 * Prototype-only: the avatar opens a menu to the component documentation, left out of usability tests.
 */
const ACCOUNT_ANCHOR = 'account'

/** The Storybook with the component documentation: its own server while developing (`npm run storybook`), a folder of the site once built. */
const COMPONENTS_URL = import.meta.env.DEV ? 'http://localhost:6006/' : '/storybook/index.html'

export function OrgRail({ current = 'Projects' }: { current?: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <aside className="org-rail" aria-label="Organization">
      <div className="org-rail-top">
        <span className="org-monogram" aria-hidden="true">O</span>
      </div>
      <nav className="org-rail-nav" aria-label="Main">
        {NAV_ITEMS.map((item) => {
          const selected = item.label === current
          return (
            <button key={item.label} type="button" className="org-rail-item" aria-current={selected ? 'page' : undefined}>
              <span className="org-rail-icon">
                <img src={selected && item.selectedIcon ? item.selectedIcon : item.icon} width={24} height={24} alt="" />
              </span>
              <span className="org-rail-label">{item.label}</span>
            </button>
          )
        })}
      </nav>
      <div className="org-rail-bottom">
        <button type="button" className="org-rail-ai" aria-label="Ask AI">
          <img src={sparkle} width={16} height={16} alt="" />
        </button>
        <div className="org-rail-account">
          <button
            type="button"
            className="org-rail-avatar"
            aria-label="Account"
            data-menu-anchor={ACCOUNT_ANCHOR}
            aria-haspopup={TEST_MODE ? undefined : 'menu'}
            aria-expanded={TEST_MODE ? undefined : menuOpen}
            onClick={TEST_MODE ? undefined : () => setMenuOpen((open) => !open)}
          >
            <img src={avatar} alt="" />
          </button>
          {/* In the body: inside the rail it would open behind the project sidebar */}
          {menuOpen &&
            createPortal(
              <FloatingMenu
                anchorKey={ACCOUNT_ANCHOR}
                label="Account"
                align="start"
                items={[{ label: 'Components', icon: 'stack', trailingIcon: 'arrowSquareOut', onSelect: () => window.open(COMPONENTS_URL, '_blank', 'noopener') }]}
                onClose={() => setMenuOpen(false)}
              />,
              document.body,
            )}
        </div>
      </div>
    </aside>
  )
}

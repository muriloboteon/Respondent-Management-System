import { Icon } from './Icon'
import { Tag } from './Tag'
import { useHoverTooltip } from './Tooltip'

const HINT = 'You can view respondents but not change them.'

/**
 * Beside the page title when the user can only view the table (the "View only" prototype state),
 * like Google Sheets' "View only" pill. The tooltip explains it on hover or keyboard focus; screen
 * readers get the same text with the badge.
 */
export function ViewOnlyBadge() {
  const { tooltip, show, hide } = useHoverTooltip()
  return (
    <>
      <Tag
        variant="outline"
        className="view-only-badge"
        tabIndex={0}
        onMouseEnter={(e) => show(e.currentTarget, HINT)}
        onMouseLeave={hide}
        onFocus={(e) => show(e.currentTarget, HINT)}
        onBlur={hide}
      >
        <Icon name="lock" small />
        View only
        <span className="sr-only">. {HINT}</span>
      </Tag>
      {tooltip}
    </>
  )
}

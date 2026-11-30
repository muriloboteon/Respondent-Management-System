import { Icon } from '../../components/Icon'

/** Marks something the AI drafted. */
export function AiDraftedTag() {
  return (
    <span className="tag tag-mid">
      <Icon name="sparkle" small />
      AI-drafted
    </span>
  )
}

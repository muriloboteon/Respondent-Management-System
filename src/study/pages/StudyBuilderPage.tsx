import { CaretDown, FolderOpen, SidebarSimple } from '@phosphor-icons/react'
import {
  Button,
  DatePicker,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Input,
  TabItem,
  TabNavigation,
  Tabs,
  TabsContent,
  ToastInline,
  Textarea,
  TooltipProvider,
} from '@discuss-ds/ui'
import { useEffect, useState } from 'react'
import { PROJECTS, WithTooltip, isProject } from '../../components/AppHeader'
import { useStoredState } from '../../hooks/useStoredState'
import { navigate } from '../router'
import { StudyScreener, blankStudyScreener, type StudyScreenerValue } from './StudyScreener'
import { StudyCriteria, blankStudyCriteria, type StudyCriteriaValue } from './StudyCriteria'
import {
  INCENTIVE_DEFAULT,
  StudyFullService,
  StudyIncentives,
  StudyQuotas,
  StudyRecruitMethod,
  blankStudyQuotas,
  type RecruitMethod,
  type StudyQuotasValue,
} from './StudyRecruit'

const STUDY_NAME = 'Untitled study'
/** In the order a study goes through them */
const STAGES = ['step-1', 'design', 'screener', 'recruit', 'launch'] as const
type Stage = (typeof STAGES)[number]
const isStage = (v: unknown): v is Stage => STAGES.includes(v as Stage)

/**
 * The study builder, full screen like the activity builder: its header (outline toggle, breadcrumb,
 * the Step 1 (name to be defined), Design, Screener, Recruit and Launch tabs, last edit and side
 * panel toggle), without the Preview button. Step 1 has the study's name and research goal, Recruit
 * its recruitment method, criteria, quotas, incentives and Full Service help, Screener the choice of an existing or new screener;
 * Design holds a placeholder for what isn't designed yet, Launch has only the early-idea notice every tab shows, and the outline and side panel
 * toggles have no panel yet. What is filled in lives here, so it stays while moving between tabs
 * (not saved).
 */
export function StudyBuilderPage() {
  const [project] = useStoredState('respondent-hub:drawer-2:project', PROJECTS[0], isProject)
  const [stage, setStage] = useState<Stage>('step-1')
  const [outlineOpen, setOutlineOpen] = useState(true)
  const [sideOpen, setSideOpen] = useState(true)
  const [basics, setBasics] = useState<StudyBasicsValue>({ name: '', goal: '' })
  const [criteria, setCriteria] = useState<StudyCriteriaValue>(blankStudyCriteria)
  const [recruitMethod, setRecruitMethod] = useState<RecruitMethod | null>(null)
  const [quotas, setQuotas] = useState<StudyQuotasValue>(blankStudyQuotas)
  const [incentive, setIncentive] = useState(INCENTIVE_DEFAULT)
  const [screener, setScreener] = useState<StudyScreenerValue>(blankStudyScreener)

  // The page opens without a page load: start at its top, with focus on the current tab
  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('study-stage-step-1')?.focus({ preventScroll: true })
  }, [])

  return (
    <TooltipProvider>
      <Tabs value={stage} onValueChange={(v) => isStage(v) && setStage(v)} className="study-builder">
        <header className="builder-header">
          <div className="builder-header-start">
            <WithTooltip label={outlineOpen ? 'Hide outline' : 'Show outline'}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={outlineOpen ? 'Hide outline' : 'Show outline'}
                aria-pressed={outlineOpen}
                onClick={() => setOutlineOpen(!outlineOpen)}
              >
                <SidebarSimple size={20} aria-hidden="true" />
              </Button>
            </WithTooltip>

            <nav className="breadcrumb" aria-label="Breadcrumb">
              <WithTooltip label="Back to project">
                <button type="button" className="breadcrumb-link breadcrumb-project" onClick={() => navigate({ name: 'overview' })}>
                  {/* Outline folder, filled on hover and focus */}
                  <FolderOpen size={16} aria-hidden="true" className="folder-idle" />
                  <FolderOpen size={16} weight="fill" aria-hidden="true" className="folder-hover" />
                  <span className="breadcrumb-name">{project}</span>
                </button>
              </WithTooltip>
              <span className="breadcrumb-sep" aria-hidden="true">/</span>
              <span className="breadcrumb-current" aria-current="page">
                <span className="breadcrumb-name">{STUDY_NAME}</span>
              </span>
              {/* The project has only this study so far */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="Switch study">
                    <CaretDown size={16} aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="project-menu">
                  <DropdownMenuRadioGroup value={STUDY_NAME}>
                    <DropdownMenuRadioItem value={STUDY_NAME}>{STUDY_NAME}</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </nav>
          </div>

          <TabNavigation variant="underline" className="builder-tabs" aria-label="Study stages">
            {/* A step whose name isn't decided yet */}
            <TabItem id="study-stage-step-1" value="step-1">
              Step 1 <span className="builder-tab-note">(name to be defined)</span>
            </TabItem>
            <TabItem value="design">Design</TabItem>
            <TabItem value="screener">Screener</TabItem>
            <TabItem value="recruit">Recruit</TabItem>
            <TabItem value="launch">Launch</TabItem>
          </TabNavigation>

          <div className="builder-header-end">
            <span className="builder-edited">Edited just now</span>
            <WithTooltip label={sideOpen ? 'Hide side panel' : 'Show side panel'}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={sideOpen ? 'Hide side panel' : 'Show side panel'}
                aria-pressed={sideOpen}
                onClick={() => setSideOpen(!sideOpen)}
              >
                <SidebarSimple size={20} aria-hidden="true" className="is-mirrored" />
              </Button>
            </WithTooltip>
          </div>
        </header>

        {/* Empty for now: the tab layout only */}
        <TabsContent value="step-1" className="builder-stage" aria-label="Step 1">
          <StudyBasics value={basics} onChange={setBasics} />
        </TabsContent>
        <TabsContent value="design" className="builder-stage" aria-label="Design">
          {/* Stands in for the question builder, not designed yet */}
          <div className="builder-form">
            <EarlyIdeaNotice step="the Design step" />
            <div className="builder-form-placeholder">The question builder will go here</div>
          </div>
        </TabsContent>
        <TabsContent value="screener" className="builder-stage" aria-label="Screener">
          <div className="builder-form">
            <EarlyIdeaNotice step="the Screener step" />
            <StudyScreener value={screener} onChange={setScreener} />
          </div>
        </TabsContent>
        <TabsContent value="recruit" className="builder-stage" aria-label="Recruit">
          {/* ae-page: the criteria card's page-level styles (search field focus) */}
          <div className="builder-form ae-page">
            <EarlyIdeaNotice step="the Recruit step" />
            <StudyRecruitMethod value={recruitMethod} onChange={setRecruitMethod} />
            <StudyCriteria value={criteria} onChange={setCriteria} />
            <StudyQuotas value={quotas} onChange={setQuotas} criteria={criteria} />
            <StudyIncentives value={incentive} onChange={setIncentive} respondents={quotas.total} />
            <StudyFullService />
          </div>
        </TabsContent>
        <TabsContent value="launch" className="builder-stage" aria-label="Launch">
          <div className="builder-form">
            <EarlyIdeaNotice step="the Launch step" />
          </div>
        </TabsContent>
      </Tabs>
    </TooltipProvider>
  )
}

/** Step 1: the study's name and research goal, as in the activity builder's "Start from scratch". */
type StudyBasicsValue = { name: string; goal: string; deadline?: Date }

function StudyBasics({ value, onChange }: { value: StudyBasicsValue; onChange: (next: StudyBasicsValue) => void }) {

  return (
    <div className="builder-form">
      <EarlyIdeaNotice step="Step 1" />
      <Input
        label={<>Study name <Required /></>}
        aria-required="true"
        maxLength={50}
        placeholder="For example “Checkout feedback”"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      <Textarea
        label={<>Research goal <Required /></>}
        aria-required="true"
        rows={3}
        placeholder="For example “Understand why customers abandon the checkout on mobile, so we can decide what to fix first.”"
        value={value.goal}
        onChange={(e) => onChange({ ...value, goal: e.target.value })}
      />
      <div className="builder-date">
        <DatePicker
          label="Results needed by"
          placeholder="Select a date"
          showTime={false}
          value={value.deadline}
          onValueChange={(d) => onChange({ ...value, deadline: d })}
          calendarProps={{ disabled: { before: new Date() } }}
        />
      </div>
      {/* Stands in for the step's other fields, not designed yet */}
      <div className="builder-form-placeholder">Other study fields will go here</div>
    </div>
  )
}

/** Says a tab is a first pass at its content, not its final UI. */
function EarlyIdeaNotice({ step }: { step: string }) {
  return (
    <ToastInline variant="warning">
      This is an early idea of the options we'll have in {step}. For now, we just want to understand what
      goes here. We'll refine the UI later.
    </ToastInline>
  )
}

/** The red asterisk of a required field; the field itself says it to screen readers (aria-required). */
function Required() {
  return <span className="field-required" aria-hidden="true">*</span>
}

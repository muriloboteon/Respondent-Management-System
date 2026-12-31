import type { StorybookConfig } from '@storybook/react-vite'
import remarkGfm from 'remark-gfm'

/**
 * The component documentation, opened from the avatar's "Components". It uses the prototype's own
 * vite.config.ts, so the design system, Tailwind and the @data alias work as in the prototype.
 */
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/component-docs/**/*.mdx', '../src/component-docs/**/*.stories.tsx'],
  addons: [
    {
      name: '@storybook/addon-docs',
      // Tables in the .mdx pages
      options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } },
    },
  ],
  // Storybook's own "Get started" checklist, for people setting it up
  features: { sidebarOnboardingChecklist: false, menuOnboardingChecklist: false },
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
}

export default config

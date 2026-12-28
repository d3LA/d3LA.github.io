import { learnModules } from '../modules/learn/registry'
import { notes } from './notes'

export type Page = {
  path: string
  kicker: string
  title: string
  summary: string
}

// Every address on the site. The build writes one HTML file per entry, so
// LinkedIn and X can read that page's own title, summary and picture.
export const pages: Page[] = [
  {
    path: '/',
    kicker: 'Portfolio',
    title: 'dela · AI Infrastructure Engineering',
    summary: 'AI hardware and data center operations, silicon to tokens.',
  },
  {
    path: '/projects',
    kicker: 'Public builds',
    title: 'Projects',
    summary:
      'Personal open-source tools, interactive visualizers and public engineering notes.',
  },
  {
    path: '/learn',
    kicker: 'Educational visualizers',
    title: 'Learn',
    summary:
      'Interactive maps of GPU node topology, a power and thermal simulator and field scenarios where you make the call.',
  },
  ...learnModules.map((mod) => ({
    path: `/learn/${mod.slug}`,
    kicker: 'Learn',
    title: mod.title,
    summary: mod.blurb,
  })),
  {
    path: '/stack',
    kicker: 'Rack Command',
    title: 'Silicon → Tokens',
    summary:
      'Trace a floor event from the package through the node, fabric and cluster until it shows up as step time or tokens.',
  },
  {
    path: '/notes',
    kicker: 'Building in public',
    title: 'Notes',
    summary:
      'Short technical write-ups from GPU node triage and throttle diagnostics.',
  },
  ...notes.map((note) => ({
    path: `/notes/${note.slug}`,
    kicker: `Notes · ${note.day}`,
    title: note.title,
    summary: note.summary,
  })),
]

export function tabTitle(page: Page | undefined): string {
  if (!page) return 'Page not found · dela'
  return page.path === '/' ? page.title : `${page.title} · dela`
}

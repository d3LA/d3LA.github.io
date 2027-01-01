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
    summary:
      'AI hardware and data center operations, silicon to tokens. Open-source GPU triage tools, interactive lessons and notes.',
  },
  {
    path: '/projects',
    kicker: 'Public builds',
    title: 'Projects',
    summary:
      'Personal open-source work: a GPU node triage kit, interactive visualizers and public engineering notes with sources.',
  },
  {
    path: '/try',
    kicker: 'Open-source toolkit',
    title: 'Try the kit',
    summary:
      'See where a fault sits in a server with eight GPUs. Pick a problem, change a log or paste your own and get a keep, watch or drain call.',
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
    path: '/systems',
    kicker: 'Interactive 3D models',
    title: 'AI systems in 3D',
    summary:
      'Explore a 72-GPU rack, a data hall, a data center, a campus and four regions in 3D, and see how a model trains and answers. Follow a token or a watt, or break a part.',
  },
  {
    path: '/systems/gb200-nvl72',
    kicker: 'Interactive 3D model',
    title: 'GB200 NVL72 rack',
    summary:
      'Explore an NVIDIA GB200 NVL72 in 3D. Open a tray, follow one token or break a part and see which GPUs it reaches.',
  },
  {
    path: '/systems/gb200-data-hall',
    kicker: 'Interactive 3D model',
    title: 'AI data hall',
    summary:
      'Walk through a hall with 3,456 GPUs in 3D. Follow data from one chip to the whole hall, watch power and cooling run or break a part.',
  },
  {
    path: '/systems/ai-data-center',
    kicker: 'Interactive 3D model',
    title: 'AI data center',
    summary:
      'Fly over a site with 110,592 GPUs in 3D. Follow a training step, a question, a watt or the heat across it, or take the grid away.',
  },
  {
    path: '/systems/ai-campus',
    kicker: 'Interactive 3D model',
    title: 'AI campus',
    summary:
      'Four data centers with 442,368 GPUs work as one in 3D. Follow a training step or a gigawatt across the campus, or cut a fiber.',
  },
  {
    path: '/systems/ai-regions',
    kicker: 'Interactive 3D model',
    title: 'AI regions',
    summary:
      'Four campuses with 1,769,472 GPUs train one model together in 3D. Follow a training run or a question across an invented country, or make one region fail.',
  },
  {
    path: '/systems/ai-training',
    kicker: 'Interactive 3D model',
    title: 'AI training',
    summary:
      'See how 16,384 GPUs train one model together in 3D. Follow the text from the web to the finished model, or watch a failed GPU stop the whole job.',
  },
  {
    path: '/systems/ai-inference',
    kicker: 'Interactive 3D model',
    title: 'AI inference',
    summary:
      'Follow one question in 3D from a phone in a city through the networks to eight GPUs and back. Walk through the data center around them, cut a fiber or stop the power.',
  },
  {
    path: '/notes',
    kicker: 'Building in public',
    title: 'Notes',
    summary:
      'Short technical write-ups on GPU node triage. Each one shows the commands, the real output format and the sources.',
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

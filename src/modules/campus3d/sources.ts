// The public documents behind the campus.
import type { Source } from '../hall3d/sources'
import { SOURCES as CENTER } from '../center3d/sources'

export const SOURCES = {
  meta: {
    title: 'Meta, Inside Prometheus: Meta’s Journey to a Gigawatt-Scale Supercluster (October 2026)',
    url: 'https://engineering.fb.com/2026/10/19/data-center-engineering/inside-prometheus-meta-gigawatt-scale-supercluster/',
  },
  metaNetwork: {
    title: 'Meta, How Backend Aggregation Enables Gigawatt-Scale AI Clusters (February 2026)',
    url: 'https://engineering.fb.com/2026/02/09/data-center-engineering/building-prometheus-how-backend-aggregation-enables-gigawatt-scale-ai-clusters/',
  },
  dsx: CENTER.dsx,
  crusoe: {
    title: 'Crusoe, AI data center campus in Abilene expands to 1.2 gigawatts (March 2025)',
    url: 'https://www.crusoe.ai/resources/newsroom/crusoe-expands-ai-data-center-campus-in-abilene-to-1-2-gigawatts',
  },
  tribune: {
    title: 'The Texas Tribune, Texas data centers and their power plants (July 2026)',
    url: 'https://www.texastribune.org/2026/07/09/texas-data-centers-ai-power-plants-pollution-state-permits/',
  },
  gridStatus: {
    title: 'Grid Status, Hype or Hyperscale: how large campuses connect to the grid',
    url: 'https://blog.gridstatus.io/hype-or-hyperscale/',
  },
  superfactory: {
    title: 'Microsoft, The architecture behind the Azure AI superfactory (November 2025)',
    url: 'https://blogs.microsoft.com/blog/2025/11/12/infinite-scale-the-architecture-behind-the-azure-ai-superfactory/',
  },
  swings: CENTER.swings,
  nerc: CENTER.nerc,
  dynamo: CENTER.dynamo,
  reactor: {
    title: 'U.S. Department of Energy, How much power does a nuclear reactor produce?',
    url: 'https://www.energy.gov/ne/articles/infographic-how-much-power-does-nuclear-reactor-produce',
  },
  turbine: {
    title: 'Crusoe and GE Vernova, 29 gas turbines for AI data centers (July 2025)',
    url: 'https://www.crusoe.ai/resources/newsroom/ge-vernova-and-crusoe-announce-major-29-unit-gas-turbine-deal',
  },
  solar: {
    title: 'IEEE Spectrum, Report counts up solar power land use needs (2013)',
    url: 'https://spectrum.ieee.org/report-counts-up-solar-power-land-use-needs',
  },
} satisfies Record<string, Source>

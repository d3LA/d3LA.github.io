// The public documents behind the site.
import { SOURCES as HALL, type Source } from '../hall3d/sources'
import { SOURCES as RACK } from '../rack3d/facts'

export const SOURCES = {
  dsx: {
    title: 'NVIDIA DSX Facilities Infrastructure Reference Design, Overview (Design Guide v2.0, August 2026)',
    url: 'https://docs.nvidia.com/dsx/facilities-infra/reference-design-overview',
  },
  bess: {
    title: 'NVIDIA DSX, Battery Energy Storage Self-Qualification Guidelines',
    url: 'https://docs.nvidia.com/dsx/facilities-infra/bess/overview',
  },
  warmWater: {
    title: 'NVIDIA, The 45 °C breakthrough to cool AI’s biggest machines',
    url: 'https://blogs.nvidia.com/blog/liquid-cooling-ai-factories/',
  },
  swings: {
    title: 'Power Stabilization for AI Training Datacenters (Microsoft, OpenAI and NVIDIA, 2025)',
    url: 'https://arxiv.org/abs/2508.14318',
  },
  nerc: {
    title: 'NERC, Incident Review of a 1,500 MW load loss (January 2025)',
    url: 'https://nerc.com/pa/rrm/ea/Documents/Incident_Review_Large_Load_Loss.pdf',
  },
  schneider: HALL.schneider,
  fairwater: HALL.fairwater,
  dynamo: HALL.dynamo,
  nccl: HALL.nccl,
  selfHealing: HALL.selfHealing,
  busBar: RACK.openCompute,
  productPage: RACK.productPage,
} satisfies Record<string, Source>

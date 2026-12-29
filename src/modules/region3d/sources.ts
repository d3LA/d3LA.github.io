// The public documents behind the regions.
import type { Source } from '../hall3d/sources'
import { SOURCES as CAMPUS } from '../campus3d/sources'

export const SOURCES = {
  google: {
    title: 'Google DeepMind, Decoupled DiLoCo: resilient, distributed AI training at scale (April 2026)',
    url: 'https://deepmind.google/blog/decoupled-diloco/',
  },
  paper: {
    title: 'Google, Decoupled DiLoCo, technical report (arXiv 2604.21428)',
    url: 'https://arxiv.org/abs/2604.21428',
  },
  metros: {
    title: 'Google, Distributed LLM Training Across Metros: Streaming DiLoCo in MaxText (November 2026)',
    url: 'https://developers.googleblog.com/distributed-llm-training-across-metros-streaming-diloco-in-maxtext/',
  },
  gemini: {
    title: 'Google, Gemini: A Family of Highly Capable Multimodal Models (arXiv 2312.11805)',
    url: 'https://arxiv.org/abs/2312.11805',
  },
  superfactory: {
    title: 'Microsoft, From Wisconsin to Atlanta: the first AI superfactory (November 2025)',
    url: 'https://news.microsoft.com/source/features/ai/from-wisconsin-to-atlanta-microsoft-connects-datacenters-to-build-its-first-ai-superfactory/',
  },
  delays: {
    title: 'Microsoft, Azure network round-trip latency statistics (July 2026)',
    url: 'https://learn.microsoft.com/en-us/azure/networking/azure-network-latency',
  },
  nokia: {
    title: 'Nokia, Scale-across networking: unlocking AI factory scale with optical innovation',
    url: 'https://www.nokia.com/blog/scale-across-networking-unlocking-ai-factory-scale-with-optical-innovation/',
  },
  amplifiers: {
    title: 'Optic.ca, Erbium-doped fiber amplifiers in modern telecom',
    url: 'https://www.optic.ca/pages/erbium-doped-fiber-amplifiers-edfas-foundations-and-applications-in-modern-telecom',
  },
  register: {
    title: 'The Register with Cisco, How distributed AI training changes the network between datacenters (October 2026)',
    url: 'https://www.theregister.com/a/5301554',
  },
  metaNetwork: CAMPUS.metaNetwork,
  skywalker: {
    title: 'SkyWalker: A Locality-Aware Cross-Region Load Balancer for LLM Inference (arXiv 2505.24095)',
    url: 'https://arxiv.org/abs/2505.24095',
  },
  outage: {
    title: 'Google Cloud, Incident report for June 12, 2025',
    url: 'https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW',
  },
  kimi: {
    title: 'Moonshot AI, Kimi K2, an open model with one trillion parameters',
    url: 'https://huggingface.co/moonshotai/Kimi-K2-Instruct',
  },
} satisfies Record<string, Source>

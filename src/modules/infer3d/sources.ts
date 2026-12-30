// The public documents behind the inference page.
import type { Source } from '../hall3d/sources'
import { SOURCES as REGIONS } from '../region3d/sources'
import { SOURCES as TRAINING } from '../train3d/sources'

const superPod = 'https://docs.nvidia.com/dgx-superpod/reference-architecture/scalable-infrastructure-h200/latest'
export const SOURCES = {
  mobile: {
    title: 'Ilya Grigorik, High Performance Browser Networking: mobile networks',
    url: 'https://hpbn.co/mobile-networks/',
  },
  latency: {
    title: 'Ilya Grigorik, High Performance Browser Networking: latency and bandwidth',
    url: 'https://hpbn.co/primer-on-latency-and-bandwidth/',
  },
  tcp: {
    title: 'Ilya Grigorik, High Performance Browser Networking: building blocks of TCP',
    url: 'https://hpbn.co/building-blocks-of-tcp/',
  },
  tls: {
    title: 'Ilya Grigorik, High Performance Browser Networking: Transport Layer Security',
    url: 'https://hpbn.co/transport-layer-security-tls/',
  },
  dns: {
    title: 'IETF, RFC 1034, Domain names: concepts and facilities',
    url: 'https://www.rfc-editor.org/rfc/rfc1034',
  },
  exchange: {
    title: 'Wikipedia, Internet exchange point',
    url: 'https://en.wikipedia.org/wiki/Internet_exchange_point',
  },
  frontEnd: {
    title: 'Google Cloud, Encryption in transit',
    url: 'https://docs.cloud.google.com/security/encryption-in-transit',
  },
  anycast: {
    title: 'IETF, RFC 4786, Operation of anycast services',
    url: 'https://www.rfc-editor.org/rfc/rfc4786',
  },
  tubes: {
    title: 'University of Wisconsin and others, InterTubes: the US long-haul fiber infrastructure (SIGCOMM 2015)',
    url: 'https://conferences.sigcomm.org/sigcomm/2015/pdf/papers/p565.pdf',
  },
  amplifiers: REGIONS.amplifiers,
  balancer: {
    title: 'Google, Site Reliability Engineering: load balancing at the frontend',
    url: 'https://sre.google/sre-book/load-balancing-frontend/',
  },
  dynamo: {
    title: 'NVIDIA, Dynamo with the Gateway API Inference Extension',
    url: 'https://docs.nvidia.com/dynamo/v1.2.0/integrations/kubernetes-integrations/gateway-api-inference-extension-gaie',
  },
  stream: {
    title: 'Anthropic, Streaming messages',
    url: 'https://platform.claude.com/docs/en/build-with-claude/streaming',
  },
  paths: {
    title: 'University of Michigan, UT Austin and AT&T, On AS-level path inference (SIGMETRICS 2005)',
    url: 'https://www.cs.utexas.edu/~lili/papers/pub/sigm05-routescope.pdf',
  },
  llama: TRAINING.llama,
  server: {
    title: 'NVIDIA, DGX H100/H200 System User Guide',
    url: 'https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html',
  },
  service: {
    title: 'NVIDIA, DGX H100/H200 System Service Manual',
    url: 'https://docs.nvidia.com/dgx/dgxh100-service-manual/introduction.html',
  },
  racks: {
    title: 'NVIDIA, DGX SuperPOD with DGX H200, architecture',
    url: `${superPod}/dgx-superpod-architecture.html`,
  },
  parts: {
    title: 'NVIDIA, DGX SuperPOD with DGX H200, components',
    url: `${superPod}/dgx-superpod-components.html`,
  },
  list: {
    title: 'NVIDIA, DGX SuperPOD with DGX H200, list of parts',
    url: `${superPod}/components.html`,
  },
  network: {
    title: 'NVIDIA, DGX SuperPOD with DGX H200, network fabrics',
    url: `${superPod}/network-fabrics.html`,
  },
  h200: {
    title: 'NVIDIA, H200 GPU',
    url: 'https://www.nvidia.com/en-us/data-center/h200/',
  },
  h100: {
    title: 'NVIDIA, H100 GPU',
    url: 'https://www.nvidia.com/en-us/data-center/h100/',
  },
  hopper: TRAINING.hopper,
  hgx: TRAINING.hgx,
  speed: {
    title: 'NVIDIA, Llama 3.1 405B on H200 GPUs and NVLink Switch (October 2024)',
    url: 'https://developer.nvidia.com/blog/boosting-llama-3-1-405b-throughput-by-another-1-5x-on-nvidia-h200-tensor-core-gpus-and-nvlink-switch',
  },
  lengths: {
    title: 'NVIDIA, Supercharging Llama 3.1 across NVIDIA Platforms (July 2024)',
    url: 'https://developer.nvidia.com/blog/supercharging-llama-3-1-across-nvidia-platforms/',
  },
  mlperf: {
    title: 'MLCommons, MLPerf Inference v5.0 tests for large language models',
    url: 'https://mlcommons.org/2025/04/llm-inference-v5/',
  },
  splitwise: {
    title: 'Microsoft and University of Washington, Splitwise (arXiv 2311.18677)',
    url: 'https://arxiv.org/abs/2311.18677',
  },
  vllm: {
    title: 'UC Berkeley, Stanford and UC San Diego, Memory Management for LLM Serving with PagedAttention (arXiv 2309.06180)',
    url: 'https://arxiv.org/abs/2309.06180',
  },
  orca: {
    title: 'Seoul National University and FriendliAI, Orca (OSDI 2022)',
    url: 'https://www.usenix.org/conference/osdi22/presentation/yu',
  },
  sarathi: {
    title: 'Microsoft Research and Georgia Tech, Sarathi-Serve (arXiv 2403.02310)',
    url: 'https://arxiv.org/abs/2403.02310',
  },
  mooncake: {
    title: 'Moonshot AI and Tsinghua University, Mooncake (arXiv 2407.00079)',
    url: 'https://arxiv.org/abs/2407.00079',
  },
} satisfies Record<string, Source>

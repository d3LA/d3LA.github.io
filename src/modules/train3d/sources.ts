// The public documents behind the training page.
import type { Source } from '../hall3d/sources'

export const SOURCES = {
  llama: {
    title: 'Meta, The Llama 3 Herd of Models (arXiv 2407.21783)',
    url: 'https://arxiv.org/abs/2407.21783',
  },
  split: {
    title: 'Meta, Scaling Llama 3 Training with Efficient Parallelism Strategies (ISCA 2025)',
    url: 'https://aisystemcodesign.github.io/papers/Llama3-ISCA25.pdf',
  },
  megatron: {
    title: 'NVIDIA, Stanford and Microsoft, Efficient Large-Scale Language Model Training on GPU Clusters (arXiv 2104.04473)',
    url: 'https://arxiv.org/abs/2104.04473',
  },
  megascale: {
    title: 'ByteDance and Peking University, MegaScale: Scaling LLM Training to More Than 10,000 GPUs (arXiv 2402.15627)',
    url: 'https://arxiv.org/abs/2402.15627',
  },
  experts: {
    title: 'NVIDIA, Mixture of experts training with Megatron Core (arXiv 2603.07685)',
    url: 'https://arxiv.org/abs/2603.07685',
  },
  platform: {
    title: 'Meta, Grand Teton Platform Specification 1.0 (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/grand-teton-platform-specification-v1-0-pdf/',
  },
  processors: {
    title: 'Meta, Grand Teton Intel-Based CPU Tray Specification 1.0 (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/grand-teton-intel-based-cpu-tray-specification-v1-0-pdf/',
  },
  switches: {
    title: 'Meta, Grand Teton Switch Tray Specification 1.0 (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/grand-teton-switch-tray-specification-v1-0-pdf/',
  },
  board: {
    title: 'NVIDIA, HGX Form Factor Specification (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/open-compute-specification-hgx-baseboard-contribution-r1-v0-1-pdf/',
  },
  hgx: {
    title: 'NVIDIA, Introducing HGX H100',
    url: 'https://developer.nvidia.com/blog/introducing-nvidia-hgx-h100-an-accelerated-server-platform-for-ai-and-high-performance-computing/',
  },
  hopper: {
    title: 'NVIDIA, Hopper Architecture In-Depth',
    url: 'https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/',
  },
  h200: {
    title: 'NVIDIA, HGX H200 announcement',
    url: 'https://nvidianews.nvidia.com/news/nvidia-supercharges-hopper-the-worlds-leading-ai-computing-platform',
  },
  rack: {
    title: 'Meta, Open Rack Frame V3 Specification 1.3 (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/open-rack-version-meta-v3-rev1pt3-june032024-pdf',
  },
  power: {
    title: 'Meta, Open Rack V3 Power Shelf (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/ocp-open-rack-v3-power-shelf-rev-1-0-1-pdf/',
  },
  summit: {
    title: 'Meta, Open hardware for AI infrastructure (2022)',
    url: 'https://engineering.fb.com/2022/10/18/open-source/ocp-summit-2022-grand-teton/',
  },
  minipack: {
    title: 'Meta, Minipack2 Switch Specification 1.0 (Open Compute Project)',
    url: 'https://www.opencompute.org/documents/minipack2-generic-ocp-specification-rev1-0-pdf/',
  },
  network: {
    title: 'Meta, RoCE networks for distributed AI training at scale',
    url: 'https://engineering.fb.com/2024/08/05/data-center-engineering/roce-network-distributed-ai-training-at-scale/',
  },
  building: {
    title: 'Meta, Dynamo: Facebook’s Data Center-Wide Power Management System (ISCA 2016)',
    url: 'https://research.facebook.com/publications/dynamo-facebooks-data-center-wide-power-management-system/',
  },
  cooling: {
    title: 'Meta, Simulator-based reinforcement learning for data center cooling optimization (2024)',
    url: 'https://engineering.fb.com/2024/09/10/data-center-engineering/simulator-based-reinforcement-learning-for-data-center-cooling-optimization/',
  },
  scale: {
    title: 'Meta, How Meta trains large language models at scale (2024)',
    url: 'https://engineering.fb.com/2024/06/12/data-infrastructure/training-large-language-models-at-scale-meta/',
  },
  clusters: {
    title: 'Meta, Building Meta’s GenAI infrastructure (2024)',
    url: 'https://engineering.fb.com/2024/03/12/data-center-engineering/building-metas-genai-infrastructure/',
  },
  evolution: {
    title: 'Meta, Meta’s infrastructure evolution and the advent of AI (2025)',
    url: 'https://engineering.fb.com/2025/09/29/data-infrastructure/metas-infrastructure-evolution-and-the-advent-of-ai/',
  },
  store: {
    title: 'Meta, Meta’s AI storage blueprint at scale (2026)',
    url: 'https://engineering.fb.com/2026/07/01/data-infrastructure/metas-ai-storage-blueprint-at-scale/',
  },
  fabric: {
    title: 'Meta, Introducing data center fabric (2014)',
    url: 'https://engineering.fb.com/2014/11/14/production-engineering/introducing-data-center-fabric-the-next-generation-facebook-data-center-network/',
  },
  frontier: {
    title: 'Data Center Frontier, Facebook boosts capacity with a new data center design (2021)',
    url: 'https://www.datacenterfrontier.com/design/article/11428168/stacking-server-halls-facebook-boosts-capacity-with-new-data-center-design',
  },
  offices: {
    title: 'Dallas Innovates, a visit to Facebook’s data center in Fort Worth (2018)',
    url: 'https://dallasinnovates.com/efficiency-sustainability-drive-massive-facebook-fort-worth-data-center/',
  },
} satisfies Record<string, Source>

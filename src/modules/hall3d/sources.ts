// The public documents behind the hall.
import { SOURCES as RACK } from '../rack3d/facts'

export type Source = { title: string; url: string }

const superPod = 'https://docs.nvidia.com/dgx-superpod/reference-architecture-scalable-infrastructure-gb200/latest'

export const SOURCES = {
  schneider: {
    title: 'Schneider Electric, Reference Design 108 for NVIDIA GB200 NVL72, revision 7',
    url: 'https://download.schneider-electric.com/files?p_Doc_Ref=RD108DSR0&p_File_Name=RD108DSR7-GB200.pdf&p_enDocType=Other+technical+guide',
  },
  superPod: {
    title: 'NVIDIA DGX SuperPOD GB200 Reference Architecture, Key Components',
    url: `${superPod}/dgx-superpod-components.html`,
  },
  superPodNetwork: {
    title: 'NVIDIA DGX SuperPOD GB200 Reference Architecture, Network Fabrics',
    url: `${superPod}/network-fabrics.html`,
  },
  superPodStorage: {
    title: 'NVIDIA DGX SuperPOD GB200 Reference Architecture, Storage Architecture',
    url: `${superPod}/storage-architecture.html`,
  },
  superPodSoftware: {
    title: 'NVIDIA DGX SuperPOD GB200 Reference Architecture, Software',
    url: `${superPod}/dgx-software.html`,
  },
  vertiv: {
    title: 'Vertiv, Reference design 020 for six GB200 clusters',
    url: 'https://www.vertiv.com/493cf5/globalassets/campaigns/ai-hub/vertiv-reference-design-020-ds-en-na-2024-gr-00109-web.pdf',
  },
  nccl: {
    title: 'NVIDIA GB200 NVL Multi-Node Tuning Guide, NCCL',
    url: 'https://docs.nvidia.com/multi-node-nvlink-systems/multi-node-tuning-guide/nccl.html',
  },
  selfHealing: {
    title: 'NVIDIA, The SHIELD: Self-Healing Interconnect (2020)',
    url: 'https://www.nvidia.com/content/dam/en-zz/Solutions/networking/infiniband/wp-the-shield-self-healing-interconnect.pdf',
  },
  dynamo: {
    title: 'NVIDIA, Introducing NVIDIA Dynamo',
    url: 'https://developer.nvidia.com/blog/introducing-nvidia-dynamo-a-low-latency-distributed-inference-framework-for-scaling-reasoning-ai-models',
  },
  fairwater: {
    title: 'Microsoft, Fairwater AI datacenters',
    url: 'https://blogs.microsoft.com/blog/2025/11/12/infinite-scale-the-architecture-behind-the-azure-ai-superfactory/',
  },
  leakDetection: RACK.leakDetection,
  productPage: RACK.productPage,
  userGuide: RACK.userGuide,
} satisfies Record<string, Source>

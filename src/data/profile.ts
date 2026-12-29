export type Certification = {
  name: string
  issuer: string
  issued: string
  href?: string
}

export const profile = {
  name: 'dela',
  handle: 'd3LA',
  headline:
    'AI Infra @ AWS | ex-Intel | AI Hardware & Data Center Ops | Silicon to Tokens',
  github: 'https://github.com/d3LA',
  x: 'https://x.com/w0rlanyo',
  linkedin: 'https://www.linkedin.com/in/vworlanyo',
  resume: '/resume.pdf',
  degree: {
    name: 'M.S. Mechanical Engineering',
    school: 'Arizona State University, 2019',
  },
  /** Newest first. Keep titles and dates the same as on LinkedIn and in the resume. */
  jobs: [
    {
      label: 'Now',
      company: 'Amazon Web Services',
      title: 'Data Center Operations Tech IV',
      dates: 'Jun 2026 to now',
      short: 'NVIDIA H200, GB200 NVL72 and AWS Trainium',
      detail:
        'Investigate repeat failures that part replacements alone did not resolve, using event logs and repair history to isolate the underlying fault. Joined on contract, repairing and validating GB200 NVL72 and H200 servers, and moved to full-time as Tech IV in Nov 2026.',
    },
    {
      label: 'Before',
      company: 'Intel',
      title: 'Quality and Reliability Engineer',
      dates: 'Mar 2022 to Aug 2025',
      short: 'Xeon server processors',
      detail:
        'Three years in assembly and test manufacturing, then package-level assembly with R&D. Led root cause investigations across design, manufacturing, test and customer teams, deployed real-time process monitoring and gave go or no-go recommendations during high-risk events.',
    },
  ],
  certifications: [
    {
      name: 'AI Infrastructure and Operations Fundamentals',
      issuer: 'NVIDIA',
      issued: 'Apr 2026',
      href: 'https://coursera.org/account/accomplishments/records/RGSKO26L8UUG',
    },
    {
      name: 'Introduction to Networking',
      issuer: 'NVIDIA Academy',
      issued: 'Mar 2026',
      href: 'https://github.com/d3LA/certifications/blob/main/Introduction%20to%20Networking_Introduction%20to%20Networking%20-%20Course%20Completion%20Certificate.pdf',
    },
    {
      name: 'ML with PyTorch',
      issuer: "O'Reilly Media",
      issued: 'Mar 2025',
      href: 'https://www.credly.com/badges/00496866-f2af-4d71-ac9d-5663bde58fca',
    },
    {
      name: 'NFPA 70E (2024): Electrical Safety in the Workplace',
      issuer: '360training',
      issued: 'Feb 2026',
      href: 'https://verify.360training.com/qrcode-certificate-validation?enrollmentId=40931838&s_fname=Victor&s_mname=&s_lname=Worlanyo&course=NFPA+70E+2024:+Standard+for+Electrical+Safety+in+the+Workplace&issued=02/25/2026',
    },
    {
      name: 'AI Fluency: Framework & Foundations',
      issuer: 'Anthropic',
      issued: 'Mar 2026',
      href: 'https://verify.skilljar.com/c/yo2it5vcfohd',
    },
    {
      name: 'Claude 101',
      issuer: 'Anthropic',
      issued: 'Mar 2026',
      href: 'https://verify.skilljar.com/c/4ypo38i466f3',
    },
    {
      name: 'Google AI Essentials',
      issuer: 'Google',
      issued: 'Feb 2026',
      href: 'https://www.coursera.org/account/accomplishments/specialization/PSJVX6E0IQS8',
    },
  ] satisfies Certification[],
  focusAreas: [
    'AI Infra Ops / Supercompute Ops',
    'GPU Cluster Reliability',
    'Forward Deployed Hardware Engineering',
  ],
} as const

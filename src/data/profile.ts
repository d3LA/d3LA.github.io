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
  ] satisfies Certification[],
  focusAreas: [
    'AI Infra Ops / Supercompute Ops',
    'GPU Cluster Reliability',
    'Forward Deployed Hardware Engineering',
  ],
} as const

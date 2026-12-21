/**
 * Recognitions and milestones for Ashraful Islam.
 */
export type Achievement = {
  id: string;
  number: string;
  level: string;
  award: string;
  displayLines: [string, string];
  subtitle: string;
  issuer: string;
  date: string;
  spotlight: string;
  detail: string;
  context: string;
  photo: string;
  proof: string;
  photoAlt: string;
  photoWidth: number;
  photoHeight: number;
  externalUrl: string;
  note: string;
};

export const achievements: Achievement[] = [
  {
    id: 'ieee-research',
    number: '01',
    level: 'SCHOLARLY DISTINCTION',
    award: '7 Peer-Reviewed Research Publications',
    displayLines: ['7 RESEARCH', 'PUBLICATIONS.'],
    subtitle: '5 Accepted · IEEE & International Venues · 2026',
    issuer: 'IEEE ICDSBS, IEEE OMLET, ICCPCT & IEEE QPAIN',
    date: '2026',
    spotlight: '5 research papers accepted across IEEE and international conferences (plus 1 under review and 1 working manuscript) spanning Vision Transformers, RAG watermarking, and IoT cyber security.',
    detail: 'Authored and co-authored 7 papers (3 as first author) under faculty supervision at CUET — including CCMK-RAG for passage-level watermarking in LLMs, DeiT Vision Transformers for currency authentication, and XAI ensembles for IoT network defense.',
    context: 'Consistent undergraduate research output at Chittagong University of Engineering & Technology (CUET).',
    photo: '/assets/achievements/research-papers.webp',
    proof: '/assets/achievements/research-papers.webp',
    photoAlt: 'Typographic card: 7 papers across ICDSBS, IEEE OMLET, ICCPCT, IEEE QPAIN and iCONEECT 2026',
    photoWidth: 1050,
    photoHeight: 778,
    externalUrl: '#research',
    note: 'Full publication list, abstracts & conference records on this page',
  },
  {
    id: 'codeforces-profile',
    number: '02',
    level: 'COMPETITIVE PROGRAMMING',
    award: 'Codeforces — The_phoenix (Max Rating: 1133 · 335+ Solved)',
    displayLines: ['500+ PROBLEMS', 'SOLVED.'],
    subtitle: 'Codeforces (The_phoenix) · Max Rating 1133 · 335+ Solved',
    issuer: 'Codeforces · LeetCode · HackerRank',
    date: '2024 — 2026',
    spotlight: 'Solved 500+ algorithmic problems across Codeforces (The_phoenix, Max Rating: 1133, 335+ solved), LeetCode (120+ solved), and HackerRank.',
    detail: 'Built strong foundations in data structures, dynamic programming, graph algorithms, and mathematical problem solving through consistent competitive programming contests and practice.',
    context: 'Algorithmic rigor supporting AI/ML experimentation, efficient Python/C++ implementations, and technical mentoring.',
    photo: '/assets/achievements/codeforces-profile.webp',
    proof: '/assets/achievements/codeforces-profile.webp',
    photoAlt: 'Typographic card: Codeforces handle The_phoenix, Max Rating 1133, 335+ solved, 500+ total problems solved',
    photoWidth: 1050,
    photoHeight: 778,
    externalUrl: 'https://codeforces.com/profile/The_phoenix',
    note: 'Official Codeforces Profile: The_phoenix',
  },
  {
    id: 'synesis-attachment',
    number: '03',
    level: 'INDUSTRY EXCELLENCE',
    award: 'Industrial Attachment — Synesis IT PLC',
    displayLines: ['INDUSTRY', 'ATTACHMENT.'],
    subtitle: 'AI & Software Engineering · NoteCheck Project',
    issuer: 'Synesis IT PLC',
    date: 'SEP 2026',
    spotlight: 'Spearheaded research and production development of an automated AI banknote authentication system.',
    detail: 'Delivered NoteCheck: a high-throughput DeiT-Tiny Vision Transformer backend coupled with OpenCV 4-point homography warping, achieving ~97.88% authentication accuracy.',
    context: 'Selected for intensive industrial training and production microservice delivery at Synesis IT PLC.',
    photo: '/assets/achievements/notecheck-synesis.webp',
    proof: '/assets/achievements/notecheck-synesis.webp',
    photoAlt: 'NoteCheck banknote authentication interface built during the Synesis IT PLC attachment',
    photoWidth: 1400,
    photoHeight: 620,
    externalUrl: 'https://notecheck-frontend.onrender.com/',
    note: 'Delivered NoteCheck production deployment and technical report',
  },
];

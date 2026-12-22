/**
 * Experience content for Ashraful Islam.
 */
export type ExperienceOrganization = {
  id: 'datapulse' | 'boraq' | 'robotics' | 'poridhi' | 'synesis' | 'cuet' | 'nextgen';
  name: string;
  short: string;
  eyebrow: string;
  role: string;
  arrangement: string;
  dates: string;
  location: string;
  introduction: string;
  background: string;
  accent: string;
  url?: { label: string; href: string };
  projects: { name: string; note: string; label?: string }[];
  progression?: { position: string; period: string }[];
};

export const experienceOrganizations: ExperienceOrganization[] = [
  {
    id: 'datapulse',
    name: 'Poridhi.io',
    short: 'PORIDHI.IO',
    eyebrow: '01 / INDUSTRY EXPERIENCE',
    role: 'Machine Learning & DataOps Intern',
    arrangement: 'HYBRID / ONSITE',
    dates: 'AUG 2026 — PRESENT',
    location: 'DHAKA, BANGLADESH',
    introduction: 'Engineering scalable DataOps pipelines for automated data ingestion, quality validation, and feature preprocessing while architecting containerized FastAPI inference microservices and Agentic AI workflows.',
    background: '/assets/experience/poridhi.webp',
    accent: '#42DED1',
    projects: [
      { name: 'Automated ML Ingestion Pipelines', note: 'Data validation, preprocessing and feature engineering' },
      { name: 'Containerized AI Microservices', note: 'FastAPI + Docker inference endpoints with CI/CD', label: 'PRODUCTION' },
      { name: 'Agentic LLM Workflows', note: 'Dynamic tool execution and LangChain / LangGraph pipelines' },
      { name: 'MLOps Experiment Tracking', note: 'Reproducible Docker runtime environments & automation' },
    ],
    progression: [
      { position: 'MLOps & Pipeline Research', period: 'AUG 2026' },
      { position: 'Containerized AI Endpoints', period: 'SEP 2026' },
      { position: 'Agentic AI & Production Pipelines', period: 'OCT 2026 — PRESENT' },
    ],
  },
  {
    id: 'boraq',
    name: 'Synesis IT PLC',
    short: 'SYNESIS IT',
    eyebrow: '02 / INDUSTRIAL ATTACHMENT',
    role: 'AI & Software Engineering Trainee',
    arrangement: 'ON-SITE',
    dates: 'SEP 2026',
    location: 'DHAKA, BANGLADESH',
    introduction: 'Completed intensive industrial training researching and developing NoteCheck — an AI-powered counterfeit Bangladeshi banknote authentication system using fine-tuned Vision Transformers and real-time computer vision.',
    background: '/assets/experience/synesis.webp',
    accent: '#F36A35',
    projects: [
      { name: 'NoteCheck ViT Engine', note: 'DeiT-Tiny Vision Transformer achieving ~97.88% accuracy', label: 'FLAGSHIP' },
      { name: 'OpenCV Perspective Rectification', note: 'Canny edges, Otsu gradients & 4-point homography warping' },
      { name: 'CLAHE Lighting Normalization', note: 'LAB color space shadow equalization for harsh ambient light' },
      { name: 'Asynchronous FastAPI Microservice', note: 'High-throughput REST backend with interactive React dashboard' },
    ],
  },
  {
    id: 'robotics',
    name: 'CUET Research & Academic Mentoring',
    short: 'CUET LABS',
    eyebrow: '03 / ACADEMIC RESEARCH & MENTORING',
    role: 'Undergraduate AI Researcher & ML Instructor',
    arrangement: 'UNIVERSITY · CUET',
    dates: 'JAN 2023 — PRESENT',
    location: 'CHATTOGRAM, BANGLADESH',
    introduction: 'Conducting supervised AI/ML research with Dr. Mahfuzul Hoq Chowdhury and multi-author student teams across Computer Vision, RAG architectures, Explainable AI, and cybersecurity — authoring 6 papers (3 published in IEEE Xplore, 2 accepted, 3 first-author) while teaching ML at IEEE Student Chapter, CUET and leading academic mentoring.',
    background: '/assets/experience/cuet.webp',
    accent: '#69E49C',
    projects: [
      { name: 'ML Instructor — IEEE Student Chapter, CUET', note: 'Nov 2026 — Present · Conducting hands-on ML sessions & technical mentoring', label: 'INSTRUCTOR' },
      { name: '6 Research Papers (3 IEEE Xplore · 2 Accepted)', note: 'Published at IEEE ICDSBS, ICCPCT & QPAIN; accepted at IEEE OMLET (×2) 2026', label: '3 PUBLISHED' },
      { name: 'Undergraduate Thesis: BondhuAI-BN', note: 'Culturally-aware Bengali mental health support via Scoped Multi-Agent RAG & LoRA', label: 'THESIS' },
      { name: 'Academic Mentoring & Tech Seminars', note: 'General Secretary (Cox’s Bazar Student Forum, CUET) — seminars & peer mentoring', label: 'MENTORING' },
    ],
    progression: [
      { position: 'B.Sc. CSE Undergraduate', period: 'JAN 2023' },
      { position: 'General Secretary & Peer Mentor', period: '2024 — PRESENT' },
      { position: 'Lead Undergraduate AI Researcher', period: '2025 — PRESENT' },
    ],
  },
  {
    id: 'nextgen',
    name: 'NextGen AI — Open-Source Bengali Curriculum',
    short: 'NEXTGEN AI',
    eyebrow: '04 / TEACHING & TECHNICAL AUTHORING',
    role: 'Founder, Technical Author & Educator',
    arrangement: 'OPEN-SOURCE · BANGLA / EN',
    dates: '2025 — PRESENT',
    location: 'ONLINE · OPEN ACCESS',
    introduction: 'Created and maintain NextGen AI Docs — a structured Bengali learning platform designed to help aspiring engineers and student researchers master modern AI/ML, RAG, Agentic AI, MLOps, and backend development through clear conceptual breakdowns and working code.',
    background: '/assets/experience/cuet.webp',
    accent: '#dfaa8d',
    url: { label: 'Explore NextGen AI Docs', href: '/NextGen-AI/' },
    projects: [
      { name: 'LLM & Orchestration Guides', note: 'Hands-on comparisons & code tutorials for LangChain, LlamaIndex, and LangGraph', label: 'GENAI' },
      { name: 'RAG & MLOps Curriculum', note: 'Step-by-step architecture guides from retrieval fundamentals to Dockerized pipelines' },
      { name: 'Django REST Project Track', note: 'End-to-end API engineering walkthrough from APIView to ModelViewSet' },
      { name: 'AI/ML Interview & Concept Prep', note: 'Structured Q&A modules covering ML fundamentals, RAG, and Agentic workflows', label: 'EDUCATION' },
    ],
  },
];

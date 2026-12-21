/** Public portfolio skill taxonomy for Ashraful Islam. */
export type SkillGroup = {
  id: string;
  short: string;
  title: string;
  subtitle: string;
  note: string;
  skills: string[];
  kind: 'cv';
};

export const skillGroups: SkillGroup[] = [
  {
    id: 'ai-ml',
    short: 'AI / ML',
    title: 'Machine Learning & Research',
    subtitle: 'From experimental design and ablation studies to production pipelines.',
    note: 'Deep Learning, computer vision, explainability, and rigorous research methodology.',
    skills: ['PyTorch', 'Vision Transformer (ViT)', 'OpenCV', 'Scikit-Learn', 'TensorFlow', 'XGBoost', 'Optuna', 'SMOTE-Tomek', 'SHAP (Explainable AI)', 'Ablation & Error Analysis', 'LaTeX / IEEE Writing', 'Pandas', 'NumPy'],
    kind: 'cv'
  },
  {
    id: 'genai',
    short: 'GENAI & RAG',
    title: 'Generative AI & Agentic Systems',
    subtitle: 'Intelligent reasoning, grounded retrieval, fine-tuning, and LLM automation.',
    note: 'Architectures for autonomous agents, LoRA fine-tuning, and retrieval-augmented generation.',
    skills: ['LangChain', 'LangGraph', 'LoRA Fine-Tuning', 'Hugging Face', 'RAG Pipelines', 'FAISS / Chroma', 'Gemini API', 'Prompt Engineering', 'Passage Attribution', 'Multi-Agent Workflows'],
    kind: 'cv'
  },
  {
    id: 'backend',
    short: 'BACKEND & CLOUD',
    title: 'Backend Engineering & MLOps',
    subtitle: 'Low-latency APIs, experiment tracking, and cloud infrastructure.',
    note: 'Microservices, MLflow tracking, database concurrency, and containerized deployments.',
    skills: ['FastAPI', 'Django & DRF', 'Docker', 'MLflow', 'PostgreSQL', 'AWS CloudFront', 'AWS S3', 'Redis', 'CI/CD Pipelines', 'REST API Design', 'JWT Security'],
    kind: 'cv'
  },
  {
    id: 'languages',
    short: 'LANGUAGES',
    title: 'Programming Languages',
    subtitle: 'Algorithmic efficiency and software design.',
    note: 'Primary languages for machine learning, systems, and full-stack builds.',
    skills: ['Python', 'C++', 'C', 'JavaScript', 'TypeScript', 'C#', 'SQL'],
    kind: 'cv'
  },
  {
    id: 'frontend',
    short: 'FRONTEND',
    title: 'Frontend Engineering',
    subtitle: 'High-performance interactive interfaces.',
    note: 'Modern component architectures and responsive client platforms.',
    skills: ['React.js', 'Vite', 'Tailwind CSS', 'HTML5', 'CSS3', 'Responsive Design'],
    kind: 'cv'
  },
  {
    id: 'tools',
    short: 'TOOLS',
    title: 'Developer Tools & Platforms',
    subtitle: 'Productivity, version control, and collaboration.',
    note: 'Essential workflow tooling supporting production software engineering.',
    skills: ['Git', 'GitHub', 'VS Code', 'Postman', 'Linux / Bash', 'Jupyter', 'Render', 'Streamlit'],
    kind: 'cv'
  },
];

export const projectLevelTools = [
  'FastAPI', 'PyTorch', 'DeiT', 'LangChain', 'LangGraph',
  'Docker', 'PostgreSQL', 'AWS CloudFront', 'GSAP', 'Lenis',
  'Tailwind CSS', 'React 19', 'Django REST', 'SUMO'
] as const;

import { defineConfig } from 'vitepress'
import { withMermaid } from "vitepress-plugin-mermaid";

export default withMermaid(
  defineConfig({
    base: '/NextGen-AI/',
    outDir: '../public/NextGen-AI',
    title: "NextGen-AI",
    description: "NextGen AI is a comprehensive guide to the latest advancements in artificial intelligence, providing insights, tutorials, and resources for developers and enthusiasts.",
    ignoreDeadLinks: true,

    markdown: {
      attrs: {
        disable: true
      }
    },

    themeConfig: {
      nav: [
        { text: '← Portfolio', link: '/' },
        { text: 'Home', link: '/' },
        {
          text: 'Languages & Frameworks',
          items: [
            { text: 'Django Rest Framework', link: '/drf/' },
            { text: 'FastAPI', link: '/fastapi/' },
          ]
        },
        {
          text: 'LLM Engineering',
          items: [
            { text: 'Prompt Engineering', link: '/prompt-engineering/' },
            {
              text: 'RAG',
              items: [
                { text: 'Beginner RAG', link: '/rag-beginner/' },
                { text: 'Advanced RAG', link: '/rag-advanced/' }
              ]
            },
            { text: 'Fine-tuning (LoRA/QLoRA, PEFT)', link: '/fine-tuning/' },
            { text: 'Function Calling / Tool Use', link: '/tool-use/' },
            { text: 'Evaluation & Guardrails', link: '/evaluation/' }
          ]
        },
        {
          text: 'Orchestration Frameworks',
          items: [
            { text: 'Overview', link: '/orchestration/' },
            { text: 'LangChain', link: '/langchain/' },
            { text: 'LlamaIndex', link: '/llamaindex/' },
            { text: 'LangGraph', link: '/langgraph/' },
            { text: 'CrewAI', link: '/orchestration/crewai' },
          ]
        },
        {
          text: 'MLOps/LLMOps',
          items: [
            { text: 'Overview', link: '/mlops/' },
            { text: 'Linux Fundamentals', link: '/linux-fundamentals/' },
            { text: 'Networking Fundamentals', link: '/networking-fundamentals/what-is-a-network' },
            { text: 'MLflow', link: '/mlflow/' },
            { text: 'Docker', link: '/docker/' },
            { text: 'AWS', link: '/aws/' },
            
            // { text: 'Feast (Feature Store)', link: '/mlops/dockerizing-feast-local-feature-store-lab' }
          ]
        },
        {
          text: 'AI Interview',
          items: [
            { text: 'AI/ML Fundamentals', link: '/fundamentals/math-stats' },
            { text: 'RAG', link: '/Rag/rag' },
            { text: 'Agentic AI', link: '/Agentic_ai/' }
          ]
        }
      ],

      sidebar: {
        '/langchain/': [
          {
            text: 'LangChain',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/langchain/' },
              { text: 'What is LangChain?', link: '/langchain/what-is-langchain' },
              { text: 'Installation', link: '/langchain/installation' },
              { text: 'LangChain Expression Language (LCEL)', link: '/langchain/langchain-expression-language' },
              { text: 'Core Components Overview', link: '/langchain/langchain-components' },
              { text: 'Component: Models', link: '/langchain/models' },
              { text: 'Chat Models', link: '/langchain/chat-models' },
              { text: 'Embeddings', link: '/langchain/embeddings' },
              { text: 'Component: Prompts', link: '/langchain/prompt' },
              { text: 'Structured Output', link: '/langchain/structured-output' },
              { text: 'Output Parsers', link: '/langchain/output-parsers_1' },
              { text: 'Component: Chains', link: '/langchain/chains' },
              { text: 'What are Runnables?', link: '/langchain/runnables' },
              { text: 'Component: Indexes', link: '/langchain/indexes' },
              { text: 'Document Loaders', link: '/langchain/document-loaders' },
              { text: 'Text Splitters', link: '/langchain/text-splitters' },
              { text: 'Vector Stores', link: '/langchain/vector-stores' },
              { text: 'Retrievers', link: '/langchain/retrievers' },
              { text: 'Component: Memory', link: '/langchain/memory' },
              { text: 'Intro to RAG (Retrieval-Augmented Generation)', link: '/langchain/rag' },
              { text: 'Tools', link: '/langchain/tools' },
              { text: 'Tool Calling', link: '/langchain/tool-calling' },
              { text: 'Component: Agents', link: '/langchain/agents' },
              { text: 'Callbacks', link: '/langchain/callbacks' },
              { text: 'LangSmith', link: '/langchain/langsmith' },
              { text: 'LangServe', link: '/langchain/langserve' },
              { text: 'Projects', link: '/langchain/projects' }
            ]
          }
        ],

        '/llamaindex/': [
          {
            text: 'LlamaIndex',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/llamaindex/' },
              { text: 'What is LlamaIndex?', link: '/llamaindex/what-is-llamaindex' },
              { text: 'Installation', link: '/llamaindex/installation' },
              { text: 'Data Loaders', link: '/llamaindex/data-loaders' },
              { text: 'Indexes', link: '/llamaindex/indexes' },
              { text: 'Query Engines', link: '/llamaindex/query-engines' },
              { text: 'Retrievers', link: '/llamaindex/retrievers' },
              { text: 'Node Post-Processors', link: '/llamaindex/node-post-processors' },
              { text: 'Response Synthesis', link: '/llamaindex/response-synthesis' },
              { text: 'Agents', link: '/llamaindex/agents' },
              { text: 'Evaluation', link: '/llamaindex/evaluation' },
              { text: 'Projects', link: '/llamaindex/projects' }
            ]
          }
        ],

        '/langgraph/': [
          {
            text: 'কোর্স ওভারভিউ (Overview)',
            collapsed: false,
            items: [
              { text: 'মাস্টারক্লাস পরিচিতি ও সিলেবাস', link: '/langgraph/' }
            ]
          },
          {
            text: 'Module 1 — Foundations of Agentic AI',
            collapsed: false,
            items: [
              { text: '১. GenAI থেকে Agentic AI এর বিবর্তন', link: '/langgraph/evolution-from-genai-to-agentic-ai' }
            ]
          },
          {
            text: 'Module 2 — LangGraph Fundamentals',
            collapsed: true,
            items: []
          },
          {
            text: 'Module 3 — Advanced LangGraph Concepts',
            collapsed: true,
            items: []
          },
          {
            text: 'Module 4 — Building AI Agents',
            collapsed: true,
            items: []
          },
          {
            text: 'Module 5 — Agentic RAG Applications',
            collapsed: true,
            items: []
          },
          {
            text: 'Module 6 — Production & Deployment',
            collapsed: true,
            items: []
          }
        ],

        '/orchestration/': [
          {
            text: 'Orchestration Frameworks',
            collapsed: true,
            items: [
              { text: 'Overview', link: '/orchestration/' },
              { text: 'Choosing the Right Framework', link: '/orchestration/comparison' },
              { text: 'CrewAI', link: '/orchestration/crewai' }
            ]
          }
        ],

        '/rag-beginner/': [
          {
            text: 'Beginner RAG — Complete Tutorial',
            collapsed: false,
            items: [
              { text: 'কোর্স ওভারভিউ (Overview)', link: '/rag-beginner/' },
              { text: '১. RAG কী এবং কেন? (Introduction)', link: '/rag-beginner/what-is-rag' },
              { text: '২. Vector Embeddings ও Architecture', link: '/rag-beginner/vector-embeddings-and-architecture' },
              { text: '৩. Data Ingestion Pipeline তৈরি', link: '/rag-beginner/data-ingestion-pipeline' },
              { text: '৪. LangChain দিয়ে Document Retrieval', link: '/rag-beginner/document-retrieval-langchain' },
              { text: '৫. Cosine Similarity ও Vector Search', link: '/rag-beginner/cosine-similarity-vector-search' },
              { text: '৬. প্রথম RAG অ্যাপ তৈরি', link: '/rag-beginner/first-rag-application' },
              { text: '৭. Conversational RAG ও Chat History', link: '/rag-beginner/conversational-rag-chat-history' },
              { text: '৮. Text Chunking Strategies', link: '/rag-beginner/chunking-strategies' },
              { text: '৯. Advanced Text Splitting (LangChain)', link: '/rag-beginner/advanced-text-splitting' },
              { text: '১০. Semantic Chunking পদ্ধতি', link: '/rag-beginner/semantic-chunking' },
              { text: '১১. AI Agent-ভিত্তিক Chunking', link: '/rag-beginner/agentic-chunking' },
              { text: '১২. Multi-Modal RAG (ইমেজ ও ডক)', link: '/rag-beginner/multimodal-rag' },
              { text: '১৩. Advanced Retrieval Techniques', link: '/rag-beginner/advanced-retrieval-techniques' },
              { text: '১৪. Multi-Query RAG ও Search Expansion', link: '/rag-beginner/multi-query-rag' },
              { text: '১৫. Reciprocal Rank Fusion (RRF)', link: '/rag-beginner/reciprocal-rank-fusion' },
              { text: '১৬. Hybrid Search (Vector + Keyword)', link: '/rag-beginner/hybrid-search' },
              { text: '১৭. RAG Reranking ও পরবর্তী ধাপ', link: '/rag-beginner/rag-reranking' }
            ]
          }
        ],

        '/rag-advanced/': [
          {
            text: 'Advanced RAG — Course Outline',
            collapsed: true,
            items: [
              { text: 'Course Overview & Prerequisites', link: '/rag-advanced/' },
              { text: 'Module 1: RAG Fundamentals and Architecture', link: '/rag-advanced/module-1-fundamentals' },
              { text: 'Module 2: Document Processing and Chunking', link: '/rag-advanced/module-2-chunking' },
              { text: 'Module 3: Embeddings and Vector Representations', link: '/rag-advanced/module-3-embeddings' },
              { text: 'Module 4: Vector Stores', link: '/rag-advanced/module-4-vector-stores' },
              { text: 'Module 5: Basic Retrieval Techniques', link: '/rag-advanced/module-5-basic-retrieval' },
              { text: 'Module 6: Advanced Retrieval Techniques', link: '/rag-advanced/module-6-advanced-retrieval' },
              { text: 'Module 7: Advanced RAG Patterns', link: '/rag-advanced/module-7-advanced-patterns' },
              { text: 'Module 8: Agentic RAG with LangGraph', link: '/rag-advanced/module-8-agentic-rag' },
              { text: 'Module 9: RAG Evaluation (RAGAS)', link: '/rag-advanced/module-9-ragas-evaluation' },
              { text: 'Module 10: Capstone Project', link: '/rag-advanced/module-10-capstone' },
              { text: 'Production RAG', link: '/rag-advanced/production-rag' }
            ]
          }
        ],

        '/fastapi/': [
          {
            text: '🟢 Level 1 — Beginner',
            collapsed: true,
            items: [
              { text: '১. FastAPI পরিচিতি', link: '/fastapi/' },
              { text: '২. Routing & Endpoints', link: '/fastapi/routing' },
              { text: '৩. Pydantic Models', link: '/fastapi/pydantic' },
              { text: '৪. Response Handling', link: '/fastapi/response-handling' },
              { text: '৫. Request Data', link: '/fastapi/request-data' },
            ]
          },
          {
            text: '🔄 Migration & Comparison',
            collapsed: true,
            items: [
              { text: 'DRF to FastAPI Guide', link: '/fastapi/drf-vs-fastapi' },
            ]
          },
          {
            text: '🟡 Level 2 — Intermediate',
            collapsed: true,
            items: [
              { text: '৬. Path Configuration', link: '/fastapi/path-configuration' },
              { text: '৭. Dependency Injection', link: '/fastapi/dependencies' },
              { text: '৮. Security & Auth (JWT)', link: '/fastapi/security' },
              { text: '৯. Database (SQLAlchemy)', link: '/fastapi/database' },
              { text: '১০. Middlewares', link: '/fastapi/middleware' },
              { text: '১১. Error Handling', link: '/fastapi/error-handling' },
            ]
          },
          {
            text: '🟠 Level 3 — Advanced',
            collapsed: true,
            items: [
              { text: '১২. Pydantic Advanced', link: '/fastapi/pydantic-advanced' },
              { text: '১৩. Testing', link: '/fastapi/testing' },
              { text: '১৪. Performance', link: '/fastapi/performance' },
              { text: '১৫. WebSockets', link: '/fastapi/websockets' },
            ]
          },
          {
            text: '🔴 Level 4 — Expert',
            collapsed: true,
            items: [
              { text: '১৬. Architecture Patterns', link: '/fastapi/architecture' },
              { text: '১৭. Deployment', link: '/fastapi/deployment' },
              { text: '১৮. Best Practices', link: '/fastapi/best-practices' },
            ]
          },
          {
            text: '🏆 Capstone Real Project & Workflow',
            collapsed: true,
            items: [
              { text: '১৯. Expense Tracker API', link: '/fastapi/project' },
              { text: '২০. Todo App API (Full Capstone Architecture)', link: '/fastapi/todo-app' },
              { text: '২১. Step-by-Step API Building Blueprint', link: '/fastapi/step-by-step-api-guide' },
            ]
          }
        ],

        '/drf/': [
          {
            text: 'Django Rest Framework',
            collapsed: true,
            items: [
              { text: 'Section 1: Introduction', link: '/drf/' },
              { text: 'Section 2: Project Setup', link: '/drf/project-setup' },
              { text: 'Section 3: Models', link: '/drf/models' },
              { text: 'Section 4: APIView', link: '/drf/apiview' },
              { text: 'Section 5: Serializer', link: '/drf/serializer' },
              { text: 'Section 6: GenericAPIView', link: '/drf/genericapiview' },
              { text: 'Section 7: Mixins', link: '/drf/mixins' },
              { text: 'Section 8: Generic Views', link: '/drf/generic-views' },
              { text: 'Section 9: ViewSets', link: '/drf/viewsets' },
              { text: 'Section 10: Authentication', link: '/drf/authentication' },
              { text: 'Section 11: Permissions', link: '/drf/permissions' },
              { text: 'Section 12: Filtering', link: '/drf/filtering' },
              { text: 'Section 13: Pagination', link: '/drf/pagination' },
              { text: 'Section 14: Relations', link: '/drf/relations' },
              { text: 'Section 15: Validation', link: '/drf/validation' },
              { text: 'Section 16: Upload', link: '/drf/upload' },
              { text: 'Section 17: Performance', link: '/drf/performance' },
              { text: 'Section 18: Versioning', link: '/drf/versioning' },
              { text: 'Section 19: Throttling', link: '/drf/throttling' },
              { text: 'Section 20: Caching', link: '/drf/caching' },
              { text: 'Section 21: Testing', link: '/drf/testing' },
              { text: 'Section 22: Deployment', link: '/drf/deployment' },
              { text: 'Section 23: Security', link: '/drf/security' },
              { text: 'Section 24: Interview Questions', link: '/drf/interview-questions' },
              { text: 'Section 25: Project Review', link: '/drf/project-review' },
              { text: 'Docker: DRF + React Full Stack', link: '/drf/docker-fullstack' },
              { text: 'DRF to FastAPI Guide 🚀', link: '/fastapi/drf-vs-fastapi' }
            ]
          }
        ],

        '/mlops/': [
          {
            text: '🚀 MLOps & LLMOps Platform',
            collapsed: false,
            items: [
              { text: 'MLOps & LLMOps Roadmap 2026', link: '/mlops/' },
              { text: 'MLflow Experiment Tracking & Registry', link: '/mlflow/' },
              { text: 'Docker for MLOps & AI Infrastructure', link: '/docker/' },
              { text: 'Full-Stack ML Docker + AWS Deployment', link: '/docker/fullstack-ml-aws' },
              { text: 'Dockerizing Feast Feature Store Lab', link: '/mlops/dockerizing-feast-local-feature-store-lab' },
            ]
          }
        ],
        '/mlflow/': [
          {
            text: 'MLflow',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/mlflow/' },
              { text: 'Experiment Tracking', link: '/mlflow/experiment-tracking' },
              { text: 'Model Registry', link: '/mlflow/model-registry' },
              { text: 'MLflow Autologging', link: '/mlflow/mlflow-autologging' },
              { text: 'Serving with FastAPI', link: '/mlflow/mlflow-model-serving-fastapi' },
              { text: 'Model Evaluation', link: '/mlflow/mlflow-model-evaluation' }
            ]
          }
        ],
        '/networking-fundamentals/': [
          {
            text: 'Networking Fundamentals',
            collapsed: false,
            items: [
              { text: 'What is a Network?', link: '/networking-fundamentals/what-is-a-network' },
              { text: 'Network Devices', link: '/networking-fundamentals/network-devices' },
              { text: 'OSI Model', link: '/networking-fundamentals/osi-model' },
              { text: 'Transport Layer & Encapsulation', link: '/networking-fundamentals/transport-layer-and-encapsulation' },
              { text: 'Foreign Network Communication', link: '/networking-fundamentals/foreign-network-communication' },
              { text: 'Linux Container Networking From Scratch', link: '/networking-fundamentals/linux-container-networking' }
            ]
          }
        ],
        '/aws/': [
          {
            text: 'Course Outline',
            collapsed: true,
            items: [
              { text: 'Day 0: Course Outline', link: '/aws/' }
            ]
          },
          {
            text: 'Phase 1 — Cloud & AWS Foundations',
            collapsed: true,
            items: [
              { text: 'Day 01: Cloud Computing Basics', link: '/aws/day-01-cloud-computing-basics' },
              { text: 'Day 02: AWS Introduction', link: '/aws/day-02-aws-introduction' },
              { text: 'Day 03: IAM Deep Dive', link: '/aws/day-03-iam-deep-dive' },
              { text: 'Day 04: AWS CLI Setup', link: '/aws/day-04-aws-cli-setup' },
              { text: 'Day 05: EC2, Key Pairs, Security Groups', link: '/aws/day-05-ec2-key-pairs-security-groups' },
              { text: 'Day 06: EBS', link: '/aws/day-06-ebs' },
              { text: 'Day 07: EFS Hands-on', link: '/aws/day-07-efs-hands-on' },
              { text: 'Day 08: AMI', link: '/aws/day-08-ami' }
            ]
          },
          {
            text: 'Phase 2 — Networking',
            collapsed: true,
            items: [
              { text: 'Day 09: VPC Fundamentals', link: '/aws/day-09-vpc-fundamentals' },
              { text: 'AWS Basic Networking Lab', link: '/aws/aws-basic-networking-lab' },
              { text: 'Day 10: Firewall & Elastic IP', link: '/aws/day-10-firewall-elastic-ip' },
              { text: 'Day 11: VPC Peering', link: '/aws/day-11-vpc-peering' },
              { text: 'Day 12: Load Balancer (ALB, NLB)', link: '/aws/day-12-load-balancer' }
            ]
          },
          {
            text: 'Phase 3 — Storage & Databases',
            collapsed: true,
            items: [
              { text: 'Day 13: S3 Deep Dive', link: '/aws/day-13-s3-deep-dive' },
              { text: 'Day 14: S3 Static Website Hosting', link: '/aws/day-14-s3-static-website' },
              { text: 'Day 15: RDS Introduction', link: '/aws/day-15-rds-introduction' },
              { text: 'Day 16: MySQL on EC2', link: '/aws/day-16-mysql-on-ec2' },
              { text: 'Day 17: EFS Hands-on (Advanced)', link: '/aws/day-17-efs-advanced' }
            ]
          },
          {
            text: 'Phase 4 — High Availability & Scaling',
            collapsed: true,
            items: [
              { text: 'Day 18: Auto Scaling Groups', link: '/aws/day-18-auto-scaling-groups' },
              { text: 'Day 19: Launch Templates, Multi-AZ', link: '/aws/day-19-launch-templates-multi-az' },
              { text: 'Day 20: SNS', link: '/aws/day-20-sns' },
              { text: 'Day 21: CloudWatch Alarms', link: '/aws/day-21-cloudwatch-alarms' },
              { text: 'Day 22: SQS', link: '/aws/day-22-sqs' }
            ]
          },
          {
            text: 'Phase 5 — Serverless & Modern AWS',
            collapsed: true,
            items: [
              { text: 'Day 23: Lambda Introduction', link: '/aws/day-23-lambda-introduction' },
              { text: 'Day 24: API Gateway + Lambda', link: '/aws/day-24-api-gateway-lambda' },
              { text: 'Day 25: Project — S3 → Lambda → SNS', link: '/aws/day-25-s3-lambda-sns-project' },
              { text: 'Day 26: Elastic Beanstalk', link: '/aws/day-26-elastic-beanstalk' }
            ]
          },
          {
            text: 'Phase 6 — DNS & Traffic Management',
            collapsed: true,
            items: [
              { text: 'Day 27: Route 53', link: '/aws/day-27-route-53' }
            ]
          },
          {
            text: 'Phase 7 — Containers & Kubernetes',
            collapsed: true,
            items: [
              { text: 'Day 28: Docker Basics', link: '/aws/day-28-docker-basics' },
              { text: 'Day 29: ECR & ECS', link: '/aws/day-29-ecr-ecs' },
              { text: 'Day 30: Deploy to ECS Fargate + ALB + Auto Scaling', link: '/aws/day-30-ecs-fargate-deploy' },
              { text: 'Day 31: EKS Introduction & Deploy', link: '/aws/day-31-eks-introduction' }
            ]
          },
          {
            text: 'Phase 8 — DevOps on AWS',
            collapsed: true,
            items: [
              { text: 'Day 32: CI/CD Basics & AWS DevOps Services', link: '/aws/day-32-cicd-basics-aws-devops' },
              { text: 'Day 33: CodeCommit', link: '/aws/day-33-codecommit' },
              { text: 'Day 34: CodeBuild', link: '/aws/day-34-codebuild' },
              { text: 'Day 35: CodePipeline', link: '/aws/day-35-codepipeline' },
              { text: 'Day 36: CodeDeploy', link: '/aws/day-36-codedeploy' },
              { text: 'Day 37: Blue-Green Deployment', link: '/aws/day-37-blue-green-deployment' }
            ]
          },
          {
            text: 'Phase 9 — Infrastructure as Code',
            collapsed: true,
            items: [
              { text: 'Day 38: CloudFormation', link: '/aws/day-38-cloudformation' },
              { text: 'Day 39: Terraform on AWS', link: '/aws/day-39-terraform-on-aws' },
              { text: 'Day 40: Deploy Full Infra Using Terraform', link: '/aws/day-40-terraform-full-infra' }
            ]
          },
          {
            text: 'Phase 10 — Real-World Capstone',
            collapsed: true,
            items: [
              { text: 'Capstone: 3-Tier Project (Terraform + Jenkins + Docker)', link: '/aws/capstone-3-tier-project' }
            ]
          }
        ],

        '/docker/': [
          {
            text: '🟢 Level 1: Foundation',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/docker/' },
              { text: 'Containerization Fundamentals', link: '/docker/basics' },
              { text: 'Docker Introduction', link: '/docker/intro' },
              { text: 'Docker Architecture', link: '/docker/architecture' },
              { text: 'Docker Installation', link: '/docker/installation' },
              { text: 'Docker CLI Basics', link: '/docker/cli-basics' },
              { text: 'Working with Docker Images', link: '/docker/images' },
              { text: 'Docker Image Commands', link: '/docker/image-commands' },
              { text: 'Running Containers', link: '/docker/containers' },
              { text: 'Container Lifecycle', link: '/docker/lifecycle' },
              { text: 'Container Management', link: '/docker/container-management' },
              { text: 'Container Interaction', link: '/docker/interaction' },
              { text: 'Port Mapping', link: '/docker/ports' },
              { text: 'Environment Variables', link: '/docker/env-vars' },
              { text: 'Docker Hub', link: '/docker/hub' },
            ]
          },
          {
            text: '🟡 Level 2: Intermediate',
            collapsed: true,
            items: [
              { text: 'Dockerfile Basics', link: '/docker/dockerfile-basics' },
              { text: 'Dockerfile Instructions 1', link: '/docker/dockerfile-instructions-p1' },
              { text: 'Dockerfile Instructions 2', link: '/docker/dockerfile-instructions-p2' },
              { text: 'Building Images', link: '/docker/build-images' },
              { text: 'Multi-Stage Builds', link: '/docker/multi-stage-builds' },
              { text: 'Docker Volumes', link: '/docker/volumes' },
              { text: 'Volume Commands', link: '/docker/volume-commands' },
              { text: 'Bind Mounts', link: '/docker/bind-mounts' },
              { text: 'Docker Networks', link: '/docker/networks' },
              { text: 'Network Commands', link: '/docker/network-commands' },
              { text: 'Container Networking', link: '/docker/container-networking' },
              { text: 'Docker Compose Basics', link: '/docker/compose-basics' },
              { text: 'Compose File Structure', link: '/docker/compose-file' },
              { text: 'Multi-Container with Compose', link: '/docker/compose-multi' },
              { text: 'Compose Commands', link: '/docker/compose-commands' },
              { text: 'Compose Services Deep Dive', link: '/docker/compose-services' },
              { text: 'Compose Networks & Volumes', link: '/docker/compose-networks-volumes' },
              { text: 'Compose Advanced Features', link: '/docker/compose-advanced' },
              { text: 'Container Logs & Debugging', link: '/docker/container-logs' },
              { text: 'Resource Management', link: '/docker/resource-management' },
            ]
          },
          {
            text: '🔴 Level 3: Real-World Capstone & AWS Deployment',
            collapsed: false,
            items: [
              { text: 'Full-Stack ML & AI Dockerization + AWS Deploy', link: '/docker/fullstack-ml-aws' },
            ]
          }
        ],


        '/prompt-engineering/': [
          {
            text: 'Prompt Engineering',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/prompt-engineering/' }
            ]
          }
        ],

        '/fine-tuning/': [
          {
            text: 'Series Overview',
            collapsed: false,
            items: [
              { text: 'LLM Fine-Tuning মাস্টারক্লাস পরিচিতি', link: '/fine-tuning/' }
            ]
          },
          {
            text: 'Part I: LLM & Training Foundation',
            collapsed: false,
            items: [
              { text: 'Chapter 1: Introduction to LLMs', link: '/fine-tuning/ch01-introduction-to-llms' },
              { text: 'Chapter 2: How LLMs Are Trained', link: '/fine-tuning/ch02-how-llms-are-trained' },
              { text: 'Chapter 3: The Three Stages of LLM Development', link: '/fine-tuning/ch03-three-stages-of-llm-development' }
            ]
          },
          {
            text: 'Part II: Fine-Tuning Fundamentals',
            collapsed: false,
            items: [
              { text: 'Chapter 4: What Is Fine-Tuning?', link: '/fine-tuning/ch04-what-is-fine-tuning' },
              { text: 'Chapter 5: Fine-Tuning vs RAG vs Prompting', link: '/fine-tuning/ch05-fine-tuning-vs-rag-vs-prompting' },
              { text: 'Chapter 6: Types of Fine-Tuning', link: '/fine-tuning/ch06-types-of-fine-tuning' }
            ]
          },
          {
            text: 'Part III: Fine-Tuning Math & PEFT',
            collapsed: false,
            items: [
              { text: 'Chapter 7: Mathematical Foundation', link: '/fine-tuning/ch07-mathematical-foundation' },
              { text: 'Chapter 8: Parameter-Efficient Fine-Tuning (PEFT)', link: '/fine-tuning/ch08-peft-overview' },
              { text: 'Chapter 9: LoRA — Low-Rank Adaptation', link: '/fine-tuning/ch09-lora-low-rank-adaptation' },
              { text: 'Chapter 10: QLoRA and Quantization', link: '/fine-tuning/ch10-qlora-and-quantization' },
              { text: 'Chapter 11: Other PEFT Techniques', link: '/fine-tuning/ch11-other-peft-techniques' }
            ]
          },
          {
            text: 'Part IV: Data Engineering',
            collapsed: false,
            items: [
              { text: 'Chapter 12: Dataset Preparation', link: '/fine-tuning/ch12-dataset-preparation' },
              { text: 'Chapter 13: Instruction Dataset & Chat Templates', link: '/fine-tuning/ch13-instruction-dataset-chat-templates' },
              { text: 'Chapter 14: Tokenization & Sequence Processing', link: '/fine-tuning/ch14-tokenization-sequence-processing' }
            ]
          },
          {
            text: 'Part V: Implementation Ecosystem',
            collapsed: false,
            items: [
              { text: 'Chapter 15: Hugging Face Ecosystem', link: '/fine-tuning/ch15-huggingface-ecosystem' },
              { text: 'Chapter 16: Environment & Model Selection', link: '/fine-tuning/ch16-environment-model-selection' },
              { text: 'Chapter 17: Fine-Tuning with Transformers & PEFT', link: '/fine-tuning/ch17-finetuning-transformers-peft' }
            ]
          }
        ],

        '/tool-use/': [
          {
            text: 'Function Calling / Tool Use',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/tool-use/' }
            ]
          }
        ],

        '/evaluation/': [
          {
            text: 'Evaluation & Guardrails',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/evaluation/' }
            ]
          }
        ],

        '/fundamentals/': [
          {
            text: 'AI/ML Fundamentals',
            collapsed: true,
            items: [
              { text: 'Math & Statistics', link: '/fundamentals/math-stats' }
            ]
          }
        ],

        '/Rag/': [
          {
            text: 'RAG Interview',
            collapsed: true,
            items: [
              { text: 'RAG', link: '/Rag/rag' }
            ]
          }
        ],

        '/Agentic_ai/': [
          {
            text: 'Agentic AI',
            collapsed: true,
            items: [
              { text: 'Introduction', link: '/Agentic_ai/' }
            ]
          }
        ],

        '/linux-fundamentals/': [
          {
            text: 'Linux Fundamentals',
            collapsed: false,
            items: [
              { text: 'File System Navigation', link: '/linux-fundamentals/' },
              { text: 'User and Group Management', link: '/linux-fundamentals/user-group-management' },
              { text: 'User Account Management', link: '/linux-fundamentals/user-account-management' },
              { text: 'Sudo Access Management', link: '/linux-fundamentals/sudo-access-management' },
              { text: 'Understanding /etc/skel/', link: '/linux-fundamentals/etc-skel' },
              { text: 'User Modification', link: '/linux-fundamentals/user-modification' },
              { text: 'File Permissions', link: '/linux-fundamentals/file-permissions' },
              { text: 'Performance Analysis', link: '/linux-fundamentals/performance-analysis' },
              { text: 'Logging and Monitoring', link: '/linux-fundamentals/logging-monitoring' }
            ]
          }
        ]
      },

      socialLinks: [
        { icon: 'github', link: 'https://github.com/ashraf1600' },
        { icon: 'linkedin', link: 'https://linkedin.com/in/ashraful-islam-a31268226/' },
        { icon: 'youtube', link: 'https://youtube.com/@riponahmed2201' }
      ],

      footer: {
        message: 'Released under the MIT License.',
        copyright: '© 2026 - Ashraful Islam'
      }
    }
  })
);
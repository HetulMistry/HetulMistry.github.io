// Central portfolio content and project metadata, synced with GitHub (@HetulMistry).

export type ArchitectureLayer =
  | "frontend"
  | "backend"
  | "database"
  | "authentication"
  | "storage"
  | "infrastructure";

export type Project = {
  id: string;
  title: string;
  filename: string;
  tagline: string;
  description: string;
  stack: string[];
  architecture?: Partial<Record<ArchitectureLayer, string[]>>;
  repo?: string;
  demo?: string;
  status: "live" | "working" | "soon";
  featured?: boolean;
};

export type ProjectCategory = {
  id: string;
  label: string;
  projects: Project[];
};

export interface SkillCategory {
  title: string;
  iconName: "LayoutTemplate" | "Database" | "Braces" | "GitBranch";
  description: string;
  skills: string[];
  accentColor: string;
}

const projectCategories: ProjectCategory[] = [
  {
    id: "featured",
    label: "featured",
    projects: [
      {
        id: "portfolio-website",
        title: "Portfolio Website",
        filename: "portfolio.tsx",
        tagline: "React · TypeScript · Three.js · Tailwind CSS",
        description:
          "Developer-environment portfolio built with React, TypeScript, Vite, Tailwind CSS, and Three.js. Features performance-aware 3D rendering and Vercel serverless endpoints for live GitHub commit telemetry.",
        stack: [
          "React",
          "TypeScript",
          "Vite",
          "Tailwind CSS",
          "Three.js",
          "Framer Motion",
          "Radix UI",
        ],
        architecture: {
          frontend: ["React", "TypeScript", "Vite", "Tailwind CSS"],
          infrastructure: ["Vercel", "Vercel Functions", "GitHub API"],
        },
        repo: "https://github.com/HetulMistry/HetulMistry.github.io",
        demo: "https://hetulmistry.tech/",
        status: "live",
        featured: true,
      },
      {
        id: "subscription-tracker",
        title: "Subscription Tracker",
        filename: "subscription-tracker.js",
        tagline: "Express · MongoDB · Arcjet · Upstash Workflow",
        description:
          "Node.js and Express backend API for user management, JWT authentication, subscription CRUD, and renewal tracking, powered by MongoDB (Mongoose), Arcjet rate limiting, Upstash Workflow email reminders via Nodemailer, and Swagger docs.",
        stack: [
          "Node.js",
          "Express",
          "MongoDB",
          "Mongoose",
          "JWT",
          "Arcjet",
          "Upstash Workflow",
          "Nodemailer",
          "Swagger",
        ],
        architecture: {
          backend: ["Node.js", "Express", "Mongoose", "Nodemailer"],
          database: ["MongoDB"],
          authentication: ["JWT", "bcryptjs"],
          infrastructure: ["Arcjet", "Upstash Workflow", "Swagger / OpenAPI"],
        },
        repo: "https://github.com/HetulMistry/subscription-tracker",
        demo: "https://subscription-tracker.hetulmistry.tech/",
        status: "live",
        featured: true,
      },
    ],
  },
  {
    id: "web",
    label: "web",
    projects: [
      {
        id: "notion-clone",
        title: "Notion Clone",
        filename: "notion-clone.tsx",
        tagline: "Next.js · Convex · Clerk · BlockNote",
        description:
          "Real-time collaborative workspace built with Next.js and BlockNote rich-text editing, backed by Convex real-time sync, Clerk authentication, EdgeStore media storage, and Zustand client state.",
        stack: [
          "Next.js",
          "TypeScript",
          "Tailwind CSS",
          "Convex",
          "Clerk",
          "EdgeStore",
          "BlockNote",
          "Zustand",
          "Zod",
        ],
        architecture: {
          frontend: ["Next.js", "Tailwind CSS", "BlockNote", "Zustand"],
          backend: ["Convex"],
          database: ["Convex"],
          authentication: ["Clerk"],
          storage: ["EdgeStore"],
          infrastructure: ["Vercel"],
        },
        repo: "https://github.com/HetulMistry/notion-clone",
        demo: "https://notionclone.hetulmistry.tech/",
        status: "live",
      },
      {
        id: "url-shortener",
        title: "URL Shortener",
        filename: "url-shortener.tsx",
        tagline: "Express · PostgreSQL · Redis · Analytics",
        description:
          "Full-stack URL shortener with JWT authentication, custom aliases, Redis-backed redirect caching, click analytics, QR code generation, CSV export, rate limiting, and Swagger documentation.",
        stack: [
          "React",
          "TypeScript",
          "Express",
          "PostgreSQL",
          "Redis",
          "JWT",
          "QR Code",
          "Swagger",
        ],
        architecture: {
          frontend: ["React", "TypeScript", "Vite", "Tailwind CSS"],
          backend: ["Express", "JWT", "Rate Limiting"],
          database: ["PostgreSQL"],
          authentication: ["JWT"],
          infrastructure: ["Redis", "Swagger / OpenAPI", "Vercel"],
        },
        repo: "https://github.com/HetulMistry/URL-Shortener",
        demo: "https://url-shortener.hetulmistry.tech",
        status: "live",
      },
    ],
  },
  {
    id: "config",
    label: "config",
    projects: [
      {
        id: "test",
        title: "GitHub Profile Config",
        filename: "README.md",
        tagline: "GitHub · Workflows · SVG Telemetry",
        description:
          "Profile README and automated GitHub Actions workflows generating activity graphs, language stats, and contribution visualizations for @HetulMistry.",
        stack: ["Markdown", "GitHub Actions", "SVG"],
        architecture: {
          infrastructure: ["GitHub Profile", "GitHub Actions"],
        },
        repo: "https://github.com/HetulMistry/HetulMistry",
        status: "working",
      },
    ],
  },
];

const skillCategories: SkillCategory[] = [
  {
    title: "Web & Mobile",
    iconName: "LayoutTemplate",
    description:
      "Responsive web interfaces and cross-platform mobile apps with modern React ecosystems.",
    skills: [
      "React",
      "Next.js",
      "React Native",
      "TypeScript",
      "Tailwind CSS",
      "Three.js",
    ],
    accentColor: "#38bdf8",
  },
  {
    title: "Backend & Databases",
    iconName: "Database",
    description:
      "REST APIs, relational & document stores, caching, auth, and workflow automation.",
    skills: [
      "Node.js",
      "Express",
      "REST APIs",
      "MongoDB",
      "PostgreSQL",
      "Redis",
      "Supabase",
      "Firebase",
    ],
    accentColor: "#34d399",
  },
  {
    title: "Languages & AI/ML",
    iconName: "Braces",
    description:
      "Core programming across web and data science workflows, numerical computing, and ML models.",
    skills: [
      "TypeScript",
      "JavaScript",
      "Python",
      "NumPy",
      "Pandas",
      "TensorFlow",
      "scikit-learn",
    ],
    accentColor: "#a78bfa",
  },
  {
    title: "Tools & DevOps",
    iconName: "GitBranch",
    description:
      "Version control, containerization, API documentation, and serverless deployments.",
    skills: ["Git", "GitHub", "Docker", "Vite", "Vercel", "GitHub Actions"],
    accentColor: "#f59e0b",
  },
];

const allProjects = projectCategories.flatMap((c) => c.projects);

export const portfolioData = {
  personal: {
    name: "Hetul Mistry",
    title: "Software & Product Engineering",
    focus:
      "Software & Product Engineering | Building full-stack products and exploring AI/ML.",
    location: "Gandhinagar, Gujarat, India",
    githubUsername: "HetulMistry",
    githubProfileUrl: "https://github.com/HetulMistry",
    linkedinUrl: "https://www.linkedin.com/in/hetulmistry/",
    email: "contact@hetulmistry.tech",
    website: "https://hetulmistry.tech",
    experience: {
      projects: allProjects.length,
      liveApps: allProjects.filter((p) => p.status === "live").length,
      repositories: 11,
    },
  },
  about: {
    expertise: [
      "React, Next.js & React Native",
      "Node.js, Express & REST APIs",
      "MongoDB, PostgreSQL & Redis",
      "Supabase, Firebase & Convex",
      "Python, TensorFlow & scikit-learn",
    ],
    currentInterests: [
      "Full-stack product engineering",
      "Applied AI/ML & data science",
      "Backend architecture & caching",
      "Developer tooling & automation",
    ],
    learning: [
      "ML deployment & model pipelines",
      "Distributed backend systems",
      "Cross-platform mobile patterns",
    ],
    education: {
      degree: "B.Tech Computer Science & Engineering",
      institution: "Silver Oak University",
      focus: "Full-Stack Systems & AI/ML",
    },
    workStyle: {
      approach: "Product-minded, type-safe engineering",
      philosophy: "Ship practical software",
      values: ["Clarity", "Performance", "Reliability"],
    },
  },
  hero: {
    statusBadge: "Software & Product Engineering · Gandhinagar, IN",
    tagline:
      "Building full-stack web products, backend APIs, and exploring AI/ML & data science.",
    cta: {
      primary: { text: "Explore Projects", link: "#projects" },
      secondary: { text: "Get in Touch", link: "#contact" },
    },
    focusAreas: [
      {
        kicker: "01 / Full-Stack",
        title: "Web & Mobile Products",
        desc: "Building responsive interfaces and apps with React, Next.js, React Native, and TypeScript.",
      },
      {
        kicker: "02 / Backend",
        title: "APIs, Data & Workflows",
        desc: "Express services backed by MongoDB, PostgreSQL, Redis, Supabase, and Firebase.",
      },
      {
        kicker: "03 / AI & ML",
        title: "Data Science & Modeling",
        desc: "Exploring machine learning and data workflows with Python, NumPy, Pandas, TensorFlow, and scikit-learn.",
      },
    ],
  },
  skillsSection: {
    title: "Skills",
    subtitle: "Stack across web, backend, data, and AI/ML.",
    description:
      "Technologies from my GitHub workspace across frontend, backend APIs, databases, and machine learning.",
    categories: skillCategories,
  },
  projectsSection: {
    title: "Projects",
    subtitle: "Workspace & shipped repositories.",
    description:
      "Select a file in the explorer to inspect live previews, stack architecture, and recent git history.",
    categories: projectCategories,
    viewAllReposText: "View all 11 repositories",
  },
  contact: {
    title: "Contact",
    heading: "Let's build something together.",
    description:
      "Open to internships, full-stack engineering roles, and collaborations around web products, backend systems, and AI/ML.",
  },
  footer: {
    builtWith: "React, TypeScript, Tailwind CSS, and Three.js",
  },
};

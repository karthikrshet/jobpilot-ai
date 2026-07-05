// Canonical skill dictionary tuned to the target roles (Full Stack / Frontend / Backend / SDE1).
// Extend this list as needed — it drives fast, free keyword tagging at ingestion time.
const SKILL_DICTIONARY: string[] = [
  "React", "Next.js", "JavaScript", "TypeScript", "Node.js", "Express.js", "Express",
  "MongoDB", "PostgreSQL", "MySQL", "Redis", "GraphQL", "REST", "REST APIs",
  "Git", "GitHub", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "CI/CD",
  "Tailwind CSS", "Tailwind", "HTML", "CSS", "Sass", "Redux", "Zustand",
  "Python", "Django", "Flask", "FastAPI", "Java", "Spring Boot", "Go", "Golang",
  "Vue.js", "Angular", "Svelte", "Prisma", "Sequelize", "Mongoose",
  "Microservices", "WebSockets", "gRPC", "Kafka", "RabbitMQ", "Elasticsearch",
  "Jest", "Cypress", "Playwright", "Testing Library", "CI", "Jenkins",
  "Linux", "Bash", "Nginx", "System Design", "Agile", "Scrum",
];

export function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();

  for (const skill of SKILL_DICTIONARY) {
    const pattern = new RegExp(`\\b${escapeRegex(skill.toLowerCase())}\\b`, "i");
    if (pattern.test(lower)) found.add(normalizeSkill(skill));
  }

  return Array.from(found);
}

function normalizeSkill(skill: string): string {
  const aliasMap: Record<string, string> = {
    "Express": "Express.js",
    "Tailwind": "Tailwind CSS",
    "Golang": "Go",
  };
  return aliasMap[skill] ?? skill;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

import { getDb } from "./client";
import { createOpportunity, listOpportunities } from "./opportunities";
import { createEvent } from "./events";
import { upsertBenefitByName } from "./benefits";

const BENEFITS = [
  "IMSS",
  "Aguinaldo",
  "Vacaciones",
  "Home office",
  "Horario flexible",
  "Vales de despensa",
];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

const SEED_OPPORTUNITIES = [
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-frontend",
    location: "Ciudad de México, MX",
    salary_amount: 25000,
    salary_period: "monthly" as const,
    status: "hired" as const,
    applied_at: daysAgo(40),
    benefits: ["IMSS", "Aguinaldo", "Vacaciones"],
    requirements: ["3+ años con React", "TypeScript", "Inglés B2"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-backend",
    location: "Remoto, MX",
    salary_amount: 1800,
    salary_period: "weekly" as const,
    status: "applied" as const,
    applied_at: daysAgo(12),
    benefits: ["IMSS", "Home office"],
    requirements: ["Node.js", "PostgreSQL", "Docker"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://linkedin.com/jobs/dx-software-devops",
    location: "Guadalajara, JAL",
    salary_amount: 22000,
    salary_period: "monthly" as const,
    status: "interview" as const,
    applied_at: daysAgo(6),
    benefits: ["IMSS", "Vales de despensa"],
    requirements: ["AWS", "Kubernetes", "CI/CD"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-fullstack",
    location: "Ciudad de México, MX",
    salary_amount: 28000,
    salary_period: "monthly" as const,
    status: "rejected" as const,
    applied_at: daysAgo(20),
    benefits: ["IMSS", "Aguinaldo"],
    requirements: ["React", "Rust o Go", "SQL"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://linkedin.com/jobs/dx-software-ux",
    location: "Remoto, MX",
    salary_amount: 1900,
    salary_period: "weekly" as const,
    status: "offer" as const,
    applied_at: daysAgo(2),
    benefits: ["IMSS", "Horario flexible"],
    requirements: ["Figma", "Design system", "Prototipado"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-qa",
    location: "Monterrey, NL",
    salary_amount: 1600,
    salary_period: "weekly" as const,
    status: "rejected" as const,
    applied_at: daysAgo(30),
    benefits: ["IMSS"],
    requirements: ["Playwright", "CI", "Testing manual"],
  },
  {
    type: "job" as const,
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-mobile",
    location: "Ciudad de México, MX",
    salary_amount: 26000,
    salary_period: "monthly" as const,
    status: "saved" as const,
    applied_at: daysAgo(1),
    benefits: ["IMSS", "Aguinaldo", "Vacaciones"],
    requirements: ["React Native", "Expo", "APIs REST"],
  },
  {
    type: "freelance" as const,
    company_name: "Nortia Labs",
    source_url: "https://workana.com/job/nortia-landing",
    location: "Remoto",
    salary_amount: 15000,
    salary_period: "project" as const,
    status: "technical_test" as const,
    applied_at: daysAgo(3),
    benefits: [],
    requirements: ["Landing page", "Next.js", "SEO básico"],
  },
];

export async function seedDevData(): Promise<void> {
  const db = await getDb();
  const existing = await db.select<{ count: number }[]>(
    "SELECT COUNT(*) AS count FROM opportunities",
  );
  if ((existing[0]?.count ?? 0) > 0) return;

  for (const name of BENEFITS) await upsertBenefitByName(name);

  for (const opp of SEED_OPPORTUNITIES) {
    await createOpportunity({ ...opp, salary_currency: "MXN" });
  }

  const recent = await listOpportunities({ limit: 2 });
  if (recent[0]) {
    await createEvent({
      opportunity_id: recent[0].id,
      title: "Entrevista técnica",
      starts_at: inDays(1),
      ends_at: new Date(new Date(inDays(1)).getTime() + 3_600_000).toISOString(),
      location: recent[0].location,
    });
  }
  if (recent[1]) {
    await createEvent({
      opportunity_id: recent[1].id,
      title: "Reunión inicial",
      starts_at: inDays(3),
      location: recent[1].location,
    });
  }
}

export async function seedSameDayPair(): Promise<void> {
  const db = await getDb();
  const flag = await db.select<{ value: string }[]>(
    "SELECT value FROM settings WHERE key = 'seedSameDayPair'",
  );
  if (flag[0]) return;

  const day = new Date();
  day.setHours(10, 0, 0, 0);
  const appliedAt = day.toISOString();

  await createOpportunity({
    type: "job",
    company_name: "Dx Software",
    source_url: "https://occ.com/job/dx-software-data",
    location: "Ciudad de México, MX",
    salary_amount: 24000,
    salary_period: "monthly",
    status: "saved",
    applied_at: appliedAt,
    benefits: ["IMSS", "Aguinaldo"],
    requirements: ["SQL", "Python", "Power BI"],
    salary_currency: "MXN",
  });
  await createOpportunity({
    type: "freelance",
    company_name: "Pixel Forge",
    source_url: "https://workana.com/job/pixelforge-dashboard",
    location: "Remoto",
    salary_amount: 9000,
    salary_period: "project",
    status: "saved",
    applied_at: appliedAt,
    benefits: [],
    requirements: ["Dashboard", "React", "API REST"],
    salary_currency: "MXN",
  });

  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('seedSameDayPair', '1') ON CONFLICT(key) DO UPDATE SET value = '1'",
  );
}

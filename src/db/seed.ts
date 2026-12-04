import { appDataDir, join } from "@tauri-apps/api/path";
import { mkdir, writeTextFile } from "@tauri-apps/plugin-fs";
import { getDb } from "./client";
import { createOpportunity, listOpportunities, updateOpportunity } from "./opportunities";
import { createEvent } from "./events";
import { upsertBenefitByName } from "./benefits";
import { addActivity } from "./activity";
import { addContact } from "./contacts";
import { ensureTag, setOpportunityTags } from "./tags";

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

  const ids: string[] = [];
  for (const opp of SEED_OPPORTUNITIES) {
    ids.push(await createOpportunity({ ...opp, salary_currency: "MXN" }));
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
  // Evento recurrente de ejemplo (Tarea 3): retrospectiva semanal.
  if (recent[0]) {
    await createEvent({
      opportunity_id: recent[0].id,
      title: "Daily standup",
      starts_at: inDays(1),
      ends_at: new Date(new Date(inDays(1)).getTime() + 900_000).toISOString(),
      recurrence_rule: "FREQ=WEEKLY",
    });
  }

  // --- Datos de enriquecimiento de ejemplo (Tarea 2) ---
  // ids[4] = oferta "offer" (Dx Software UX), ids[2] = "interview" (DevOps),
  // ids[7] = freelance Nortia.
  const offerId = ids[4];
  const interviewId = ids[2];
  const freelanceId = ids[7];
  if (!offerId || !interviewId || !freelanceId) return;

  // Favorito + etiquetas
  await updateOpportunity({ id: offerId, is_favorite: true });
  const tagPriority = await ensureTag("Prioridad", "#f59e0b");
  const tagRemote = await ensureTag("Remoto", "#3b82f6");
  const tagInterview = await ensureTag("Entrevista", "#8b5cf6");
  await setOpportunityTags(offerId, [tagPriority, tagRemote]);
  await setOpportunityTags(interviewId, [tagInterview]);
  await setOpportunityTags(freelanceId, [tagRemote]);

  // Historial
  await addActivity({
    opportunity_id: offerId,
    kind: "status_change",
    meta: JSON.stringify({ from: "interview", to: "offer" }),
    occurred_at: daysAgo(1),
  });
  await addActivity({
    opportunity_id: offerId,
    kind: "call",
    body: "Llamada con reclutamiento: me contaron del equipo de diseño y el proceso final.",
    occurred_at: daysAgo(2),
  });
  await addActivity({
    opportunity_id: offerId,
    kind: "email",
    body: "Envié el caso de estudio que me pidieron. Esperar respuesta en 48 h.",
    occurred_at: daysAgo(3),
  });
  await addActivity({
    opportunity_id: interviewId,
    kind: "note",
    body: "Repasar Kubernetes y preparar preguntas sobre el cluster de producción.",
    occurred_at: daysAgo(1),
  });
  await addActivity({
    opportunity_id: freelanceId,
    kind: "other",
    body: "Me pidieron una prueba técnica con deadline el viernes.",
    occurred_at: daysAgo(2),
  });

  // Contactos
  await addContact({
    opportunity_id: offerId,
    name: "Mariana Solís",
    role: "Head of Talent",
    email: "mariana@dxsoftware.example",
    phone: "+52 55 1234 5678",
    linkedin_url: "https://linkedin.com/in/mariana-solis",
    notes: "Muy amable, prefiere WhatsApp para lo urgente.",
  });
  await addContact({
    opportunity_id: interviewId,
    name: "Diego Ferrer",
    role: "Engineering Manager",
    email: "diego@dxsoftware.example",
    notes: "Él conduce la entrevista técnica.",
  });

  // Adjunto de ejemplo: archivo de texto real en <appData>/attachments/<opp>/
  const dir = await join(await appDataDir(), "attachments", offerId);
  await mkdir(dir, { recursive: true });
  const demoName = "portafolio-resumen.txt";
  const demoContent =
    "Portafolio de ejemplo — woop dev seed.\n\n" +
    "Proyectos destacados, métricas y enlaces.\n";
  await writeTextFile(await join(dir, demoName), demoContent);
  await getDb().then((db) =>
    db.execute(
      `INSERT INTO attachments
        (id, opportunity_id, kind, label, file_path, original_name, size_bytes)
       VALUES (?, ?, 'other', 'Portafolio', ?, ?, ?)`,
      [
        crypto.randomUUID(),
        offerId,
        `attachments/${offerId}/${demoName}`,
        demoName,
        new TextEncoder().encode(demoContent).length,
      ],
    ),
  );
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

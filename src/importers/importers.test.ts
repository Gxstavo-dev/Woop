// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { extractOffer } from "./index";
import genericJsonLd from "./fixtures/generic-jsonld.html?raw";
import indeedOg from "./fixtures/indeed-og.html?raw";
import linkedinBasic from "./fixtures/linkedin-basic.html?raw";
import barePage from "./fixtures/bare-page.html?raw";

describe("extractOffer", () => {
  it("extrae JobPosting de JSON-LD (capa 1)", () => {
    const r = extractOffer(genericJsonLd, "https://acme.example/jobs/1");
    expect(r.title).toBe("Frontend Developer");
    expect(r.company).toBe("Acme Corp");
    expect(r.location).toBe("Madrid, ES");
    // YEAR se normaliza a mensual (45000/12)
    expect(r.salary_amount).toBe(3750);
    expect(r.salary_period).toBe("monthly");
    expect(r.description).toContain("React");
    expect(r.url).toBe("https://acme.example/jobs/1");
  });

  it("cae a Open Graph cuando no hay JSON-LD (capa 2)", () => {
    const r = extractOffer(indeedOg, "https://es.indeed.com/viewjob?jk=abc");
    expect(r.title).toBe("Backend Engineer");
    expect(r.company).toBe("Globex");
    expect(r.description).toContain("Python");
  });

  it("linkedin usa OG y limpia el título", () => {
    const r = extractOffer(linkedinBasic, "https://www.linkedin.com/jobs/view/123");
    expect(r.title).toBe("Senior React Developer");
    expect(r.company).toBe("Initech");
  });

  it("último recurso: <title> del documento", () => {
    const r = extractOffer(barePage, "https://example.com/page");
    expect(r.title).toBe("Pagina sin metadatos de empleo");
    expect(r.company).toBeUndefined();
    expect(r.url).toBe("https://example.com/page");
  });

  it("HTML inválido devuelve solo la URL", () => {
    const r = extractOffer("<html><body>roto", "https://x.example");
    expect(r.url).toBe("https://x.example");
    expect(r.title ?? "").toBe("");
  });
});

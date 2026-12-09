import { describe, expect, it } from "vitest";
import { guessMapping, rowsToOpportunities } from "./csvImport";
import { parseCsv } from "./csv";

describe("guessMapping", () => {
  it("mapea encabezados en español", () => {
    const m = guessMapping(["Empresa", "Link", "Sueldo", "Estado", "Notas"]);
    expect(m[0]).toBe("company_name");
    expect(m[1]).toBe("source_url");
    expect(m[2]).toBe("salary_amount");
    expect(m[3]).toBe("status");
    expect(m[4]).toBe("notes");
  });

  it("mapea encabezados en inglés", () => {
    const m = guessMapping(["Company", "URL", "Salary", "Location"]);
    expect(m[0]).toBe("company_name");
    expect(m[1]).toBe("source_url");
    expect(m[2]).toBe("salary_amount");
    expect(m[3]).toBe("location");
  });
});

describe("rowsToOpportunities", () => {
  it("convierte filas válidas", () => {
    const rows = parseCsv("Empresa,Sueldo,Periodo,Estado\nAcme,50000,anual,Entrevista\nGlobex,30,hora,Postulada");
    const headers = rows[0];
    const body = rows.slice(1);
    const mapping = guessMapping(headers);
    const res = rowsToOpportunities(body, mapping);
    expect(res).toHaveLength(2);
    expect(res[0].input?.company_name).toBe("Acme");
    expect(res[0].input?.status).toBe("interview");
    expect(res[0].input?.salary_amount).toBe(50000);
    expect(res[1].input?.status).toBe("applied");
    expect(res[1].input?.salary_period).toBe("hourly");
  });

  it("reporta errores por fila sin bloquear las demás", () => {
    const rows = parseCsv("Empresa,Estado\n,Postulada\nAcme,EstadoRaro");
    const res = rowsToOpportunities(rows.slice(1), guessMapping(rows[0]));
    expect(res[0].error?.key).toBe("csvf.errNoCompany");
    expect(res[1].error?.key).toBe("csvf.errUnknownStatus");
    expect(res[1].error?.vars?.status).toBe("EstadoRaro");
    expect(res[0].input).toBeUndefined();
  });
});

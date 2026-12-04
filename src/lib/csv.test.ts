import { describe, expect, it } from "vitest";
import { parseCsv, toCsv, CSV_BOM } from "./csv";

describe("parseCsv", () => {
  it("parsea filas simples", () => {
    expect(parseCsv("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("maneja comillas, comas y saltos de línea escapados", () => {
    const text = 'name,desc\n"Acme, Inc","Línea 1\nLínea 2 con ""comillas"""';
    expect(parseCsv(text)).toEqual([
      ["name", "desc"],
      ["Acme, Inc", 'Línea 1\nLínea 2 con "comillas"'],
    ]);
  });

  it("soporta CRLF y BOM", () => {
    expect(parseCsv("﻿a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("ignora líneas vacías", () => {
    expect(parseCsv("a\n\n\nb")).toEqual([["a"], ["b"]]);
  });
});

describe("toCsv", () => {
  it("escapa comillas y añade BOM manualmente", () => {
    const out = toCsv([["a", 'b"c'], ["x,y", "linea\nsiguiente"]]);
    expect(out).toBe('a,"b""c"\r\n"x,y","linea\nsiguiente"\r\n');
    expect(CSV_BOM.charCodeAt(0)).toBe(0xfeff);
  });

  it("roundtrip con parseCsv", () => {
    const rows = [["h1", "h2"], ["va,lor", 'com"illas'], ["", "fin"]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

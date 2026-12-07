import { describe, expect, it } from "vitest";
import {
  backupFileName,
  isEncryptedBackup,
  shouldRunBackup,
} from "./backup";

describe("backupFileName", () => {
  it("genera el formato woop-backup-AAAAMMDD-HHMM", () => {
    const d = new Date(2026, 0, 5, 9, 7); // 5 ene 2026 09:07 local
    expect(backupFileName(d)).toBe("woop-backup-2026-01-05-0907.json");
    expect(backupFileName(d, true)).toBe("woop-backup-2026-01-05-0907.json.enc");
  });
});

describe("shouldRunBackup", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  it("off nunca corre", () => {
    expect(shouldRunBackup("", "off", now)).toBe(false);
    expect(shouldRunBackup("2020-01-01", "off", now)).toBe(false);
  });
  it("onclose nunca corre desde el tick (lo maneja el evento)", () => {
    expect(shouldRunBackup("", "onclose", now)).toBe(false);
  });
  it("daily sin respaldo previo corre; con reciente no", () => {
    expect(shouldRunBackup("", "daily", now)).toBe(true);
    expect(shouldRunBackup("2026-06-15T11:00:00Z", "daily", now)).toBe(false);
    expect(shouldRunBackup("2026-06-14T11:00:00Z", "daily", now)).toBe(true);
  });
  it("weekly exige 7 días", () => {
    expect(shouldRunBackup("", "weekly", now)).toBe(true);
    expect(shouldRunBackup("2026-06-10T12:00:00Z", "weekly", now)).toBe(false);
    expect(shouldRunBackup("2026-06-08T12:00:00Z", "weekly", now)).toBe(true);
  });
  it("fecha inválida cuenta como pendiente", () => {
    expect(shouldRunBackup("no-es-fecha", "daily", now)).toBe(true);
  });
});

describe("isEncryptedBackup", () => {
  it("detecta el envelope cifrado", () => {
    expect(
      isEncryptedBackup(
        JSON.stringify({ woop_backup: 1, enc: "AES-GCM", kdf: "PBKDF2-SHA256", iter: 1, salt: "", iv: "", data: "" }),
      ),
    ).toBe(true);
    expect(isEncryptedBackup('{"version":2,"opportunities":[]}')).toBe(false);
    expect(isEncryptedBackup("no json")).toBe(false);
  });
});

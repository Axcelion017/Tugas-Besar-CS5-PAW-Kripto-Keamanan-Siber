import { describe, test, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, acc);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      acc.push(full);
    }
  }
  return acc;
}

describe("Fase 4 Quality Gates — WCAG 2.1 AA, Progressive Disclosure, Print Isolation & DevOps Hygiene", () => {
  const root = process.cwd();

  test("1. app/globals.css bebas konflik OS Dark Mode (WCAG 1.4.3), mendukung reduced-motion (WCAG 2.3.3), & mengisolasi cetak A4", () => {
    const css = fs.readFileSync(path.join(root, "app", "globals.css"), "utf-8");
    expect(css).not.toContain("prefers-color-scheme: dark");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("@media print");
    expect(css).toContain("#jagamedis-print-portal");
  });

  test("2. Seluruh kode aplikasi (app/, features/, components/) bebas 100% dari dialog pemblokir window.alert() dan window.confirm()", () => {
    const files = [
      ...walkSourceFiles(path.join(root, "app")),
      ...walkSourceFiles(path.join(root, "features")),
      ...walkSourceFiles(path.join(root, "components")),
    ];

    const offenders: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf-8");
      if (/\b(?:window\.)?(?:alert|confirm)\s*\(/.test(content)) {
        offenders.push(path.relative(root, file));
      }
    }

    expect(offenders).toEqual([]);
  });

  test("3. Komponen Modal.tsx, ToastBanner.tsx, LogoutModal.tsx, layout.tsx, error.tsx, & PrintableMedicalResume.tsx mematuhi standar WCAG 2.1 AA", () => {
    const modalSrc = fs.readFileSync(path.join(root, "components", "ui", "Modal.tsx"), "utf-8");
    expect(modalSrc).toContain('role="dialog"');
    expect(modalSrc).toContain('aria-modal="true"');
    expect(modalSrc).toContain("Escape");

    const toastSrc = fs.readFileSync(path.join(root, "components", "ui", "ToastBanner.tsx"), "utf-8");
    expect(toastSrc).toContain('role={isError ? "alert" : "status"}');
    expect(toastSrc).toContain("aria-live");

    const layoutSrc = fs.readFileSync(path.join(root, "app", "(dashboard)", "layout.tsx"), "utf-8");
    expect(layoutSrc).toContain('href="#main-content"');
    expect(layoutSrc).toContain('id="main-content"');
    expect(layoutSrc).toContain("lg:sticky lg:top-0");

    const errorSrc = fs.readFileSync(path.join(root, "app", "(dashboard)", "error.tsx"), "utf-8");
    expect(errorSrc).toContain("error.digest");
    expect(errorSrc).not.toContain('typeof window !== "undefined" ? getUserSession()');

    const profilSrc = fs.readFileSync(
      path.join(root, "features", "auth", "profile", "PatientKycTab.tsx"),
      "utf-8"
    );
    expect(profilSrc).toContain('className="sr-only"');

    const rmePasienSrc = fs.readFileSync(
      path.join(root, "features", "medical-records", "patient-history", "PatientRecordCard.tsx"),
      "utf-8"
    );
    expect(rmePasienSrc).toContain("Rekam Medis Terlindungi");
    expect(rmePasienSrc).toContain("<details");

    const printSrc = fs.readFileSync(
      path.join(root, "components", "clinical", "PrintableMedicalResume.tsx"),
      "utf-8"
    );
    expect(printSrc).toContain("createPortal");
    expect(printSrc).toContain('id="jagamedis-print-portal"');
    expect(printSrc).not.toContain("ACTION BAR BAWAH");
  });

  test("4. DevOps Hardening (F4.3): Dockerfile memakai node:24-alpine + USER node + HEALTHCHECK & docker-compose.yml bebas password hardcode", () => {
    const dockerfile = fs.readFileSync(path.join(root, "Dockerfile"), "utf-8");
    expect(dockerfile).toContain("FROM node:24-alpine AS builder");
    expect(dockerfile).toContain("FROM node:24-alpine AS runner");
    expect(dockerfile).toContain("USER node");
    expect(dockerfile).toContain("COPY features ./features");
    expect(dockerfile).toContain("postcss.config.mjs");
    expect(dockerfile).toContain("proxy.ts");
    expect(dockerfile).toContain("HEALTHCHECK");

    const dockerignorePath = path.join(root, ".dockerignore");
    expect(fs.existsSync(dockerignorePath)).toBe(true);
    const dockerignore = fs.readFileSync(dockerignorePath, "utf-8");
    expect(dockerignore).toContain("node_modules");
    expect(dockerignore).toContain(".env");

    const compose = fs.readFileSync(path.join(root, "docker-compose.yml"), "utf-8");
    expect(compose).not.toContain("ResilioHealth2026SecurePass!");
    expect(compose).toContain("${POSTGRES_PASSWORD");
    expect(compose).toContain("cap_drop:");
    expect(compose).toContain("no-new-privileges:true");

    expect(fs.existsSync(path.join(root, ".env.example"))).toBe(true);
  });

  test("5. Audit Aksesibilitas Label & Landmark (PAW Tugas 1) + Batas Modularitas features/ <= 350 Baris", () => {
    const loginSrc = fs.readFileSync(
      path.join(root, "features", "auth", "login", "LoginWorkspace.tsx"),
      "utf-8"
    );
    expect(loginSrc).toContain("<main");
    expect(loginSrc).toContain('htmlFor="login-identifier"');
    expect(loginSrc).toContain('id="login-identifier"');
    expect(loginSrc).toContain('htmlFor="login-password"');
    expect(loginSrc).toContain('id="login-password"');
    expect(loginSrc).toContain("aria-invalid");
    expect(loginSrc).toContain("aria-describedby");

    const tsxFiles = [
      ...walkSourceFiles(path.join(root, "app")),
      ...walkSourceFiles(path.join(root, "features")),
      ...walkSourceFiles(path.join(root, "components")),
    ].filter((f) => f.endsWith(".tsx"));

    const orphanLabels: string[] = [];
    const labelBlockRegex = /<label\b([^>]*)>([\s\S]*?)<\/label>/g;
    for (const file of tsxFiles) {
      const content = fs.readFileSync(file, "utf-8");
      let match: RegExpExecArray | null;
      while ((match = labelBlockRegex.exec(content)) !== null) {
        const attrs = match[1] || "";
        const inner = match[2] || "";
        const hasHtmlFor = /\bhtmlFor\s*=/.test(attrs);
        const wrapsControl = /<(?:input|select|textarea)\b/.test(inner);
        if (!hasHtmlFor && !wrapsControl) {
          orphanLabels.push(path.relative(root, file));
        }
      }
    }
    expect(orphanLabels).toEqual([]);

    // Verifikasi seluruh modul di features/ mematuhi batas maintainability <= 350 baris
    const featureFiles = walkSourceFiles(path.join(root, "features"));
    const oversized = featureFiles
      .map((f) => ({
        file: path.relative(root, f),
        lines: fs.readFileSync(f, "utf-8").split("\n").length,
      }))
      .filter((item) => item.lines > 350);
    expect(oversized).toEqual([]);
  });

  test("6. Tugas 3 Hygiene: Halaman praktikum tak terhubung dihapus, /nakes/kunci-digital terhubung, & 36 API v1 modular 1-metode-1-berkas", () => {
    const removedPages = [
      path.join(root, "app", "(auth)", "masuk", "page.tsx"),
      path.join(root, "app", "(auth)", "daftar", "page.tsx"),
      path.join(root, "app", "dasbor", "page.tsx"),
      path.join(root, "app", "katalog", "[id]", "page.tsx"),
    ];
    for (const p of removedPages) {
      expect(fs.existsSync(p)).toBe(false);
    }

    // Pastikan modul layanan & action yang diuji tetap dipertahankan
    expect(fs.existsSync(path.join(root, "app", "dasbor", "actions.ts"))).toBe(true);
    expect(fs.existsSync(path.join(root, "lib", "layanan", "katalog-item.ts"))).toBe(true);

    // Pastikan /nakes/kunci-digital terhubung di konfigurasi navigasi RoleNav & /beranda di top navbar
    const navSrc = fs.readFileSync(path.join(root, "components", "shared", "nav-config.ts"), "utf-8");
    expect(navSrc).toContain("/nakes/kunci-digital");
    const dashLayoutSrc = fs.readFileSync(
      path.join(root, "app", "(dashboard)", "layout.tsx"),
      "utf-8"
    );
    expect(dashLayoutSrc).toContain('href="/beranda"');

    // Pastikan seluruh 36 route /api/v1/* adalah thin re-export ke lib/api/handlers/
    const v1RouteFiles = walkSourceFiles(path.join(root, "app", "api", "v1")).filter((f) =>
      f.endsWith("route.ts")
    );
    expect(v1RouteFiles.length).toBe(36);
    for (const routeFile of v1RouteFiles) {
      const src = fs.readFileSync(routeFile, "utf-8");
      expect(src).toContain("@/lib/api/handlers/");
    }
  });
});

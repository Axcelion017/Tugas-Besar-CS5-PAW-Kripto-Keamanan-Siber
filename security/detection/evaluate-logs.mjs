#!/usr/bin/env node
/**
 * Mesin Evaluasi Aturan Deteksi SIEM JagaMedis (KKS Tugas 3 — sec-0.3)
 * Membaca log terstruktur JSONL (UTC) dan mengevaluasi aturan dari security/detection/rules.json
 * dalam mode pre-tuning vs post-tuning untuk menghitung True Positive (TP) & False Positive (FP).
 *
 * Penggunaan:
 *   node security/detection/evaluate-logs.mjs --self-test
 *   node security/detection/evaluate-logs.mjs --input logs/jagamedis-security.jsonl
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rulesPath = path.join(__dirname, "rules.json");
const defaultSamplePath = path.join(__dirname, "sample-events.jsonl");

function parseArgs(argv) {
  let inputPath = defaultSamplePath;
  let selfTest = false;
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === "--self-test") {
      selfTest = true;
    } else if (argv[i] === "--input" && argv[i + 1]) {
      inputPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { inputPath, selfTest };
}

function loadEvents(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .sort((a, b) => Date.parse(a.timestampUtc) - Date.parse(b.timestampUtc));
}

function evaluateRules(events, rules, mode) {
  const alerts = [];

  for (const rule of rules) {
    const threshold =
      mode === "preTuning" ? rule.preTuningThreshold : rule.postTuningThreshold;
    const windowMs = rule.windowSeconds * 1000;
    const buckets = new Map();

    for (const ev of events) {
      if (!rule.matchActions.includes(ev.action)) continue;
      const key = String(ev[rule.groupBy] ?? "unknown");
      const ts = Date.parse(ev.timestampUtc);
      const list = (buckets.get(key) || []).filter((item) => ts - item.ts <= windowMs);
      list.push({ ts, ev });
      buckets.set(key, list);

      if (list.length === threshold) {
        const labels = list.map((x) => x.ev.label || "UNKNOWN");
        const isTruePositive = labels.some(
          (l) => l.startsWith("ATTACK_") || l.startsWith("INCIDENT_")
        );
        alerts.push({
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          groupKey: key,
          count: list.length,
          triggeredAtUtc: ev.timestampUtc,
          classification: isTruePositive ? "TRUE_POSITIVE" : "FALSE_POSITIVE",
          playbook: rule.playbook,
        });
      }
    }
  }

  return alerts;
}

function summarize(alerts) {
  const tp = alerts.filter((a) => a.classification === "TRUE_POSITIVE").length;
  const fp = alerts.filter((a) => a.classification === "FALSE_POSITIVE").length;
  const precision = tp + fp === 0 ? 100 : Math.round((tp / (tp + fp)) * 100);
  return { total: alerts.length, tp, fp, precision };
}

const { inputPath, selfTest } = parseArgs(process.argv);
const ruleConfig = JSON.parse(fs.readFileSync(rulesPath, "utf8"));
const events = loadEvents(inputPath);

const preAlerts = evaluateRules(events, ruleConfig.rules, "preTuning");
const postAlerts = evaluateRules(events, ruleConfig.rules, "postTuning");
const preStats = summarize(preAlerts);
const postStats = summarize(postAlerts);

console.log("============================================================");
console.log(` SIEM DETECTION ENGINE — ${ruleConfig.service} (${ruleConfig.rules.length} Rules)`);
console.log(` Input: ${path.relative(process.cwd(), inputPath)} (${events.length} UTC events)`);
console.log("============================================================");
console.log(
  `Pre-Tuning  : total=${preStats.total} | TP=${preStats.tp} | FP=${preStats.fp} | Precision=${preStats.precision}%`
);
console.log(
  `Post-Tuning : total=${postStats.total} | TP=${postStats.tp} | FP=${postStats.fp} | Precision=${postStats.precision}%`
);
console.log("\nAlerts (Post-Tuning):");
for (const alert of postAlerts) {
  console.log(
    `  [${alert.severity}] ${alert.ruleId} (${alert.ruleName}) | key=${alert.groupKey} | count=${alert.count} | ${alert.classification} | ${alert.triggeredAtUtc}`
  );
}

if (selfTest) {
  if (preStats.fp < 2) {
    console.error("[FAIL] Self-test mengharapkan >=2 False Positive sebelum tuning.");
    process.exit(1);
  }
  if (postStats.fp !== 0 || postStats.tp !== 4) {
    console.error(
      `[FAIL] Self-test pasca-tuning tidak sesuai (diharapkan TP=4, FP=0; aktual TP=${postStats.tp}, FP=${postStats.fp}).`
    );
    process.exit(1);
  }
  console.log("\n[PASS] Self-test evaluasi SIEM lulus (TP=4, FP turun dari 2 -> 0, Precision=100%).");
}

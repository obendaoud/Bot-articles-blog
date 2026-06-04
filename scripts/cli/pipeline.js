#!/usr/bin/env node
/**
 * Pont CLI entre les skills Claude et les modules ESM de scripts/.
 *
 * Les skills (.claude/skills/) appellent ce dispatcher pour executer les
 * fonctions deterministes du pipeline (dedup, scoring, brief, validation...)
 * sans avoir a reimplementer la logique deja testee dans scripts/.
 *
 * Usage :
 *   node scripts/cli/pipeline.js <command> [--in fichier.json] [--config niche.yml]
 *   echo '<json>' | node scripts/cli/pipeline.js <command>
 *
 * Commandes :
 *   merge      Fusionne + normalise des tableaux de sources           in: { sourceArrays, minSources }
 *   dedup      Retire les doublons (Jaccard + cosine TF-IDF)          in: { items, existingTitles, existingTexts }
 *   score      Score et classe les items par pertinence               in: { items }            --config requis
 *   brief      Genere un brief editorial a partir du top item         in: { topItem, items }   --config requis
 *   prompt     Construit le prompt de redaction                       in: { brief }            --config requis
 *   validate   Lance les 13 quality gates sur un article HTML         in: { article }          --config requis
 *
 * La sortie est toujours du JSON sur stdout. Code de sortie != 0 en cas d'erreur.
 */
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';

import {
  mergeSourceItems,
  deduplicateByUrl,
  ensureMinSources,
  sortByRelevance,
} from '../collector/merge-normalize.js';
import { filterDuplicates, filterDuplicatesSemantic } from '../analyzer/dedup-checker.js';
import { rankItems } from '../analyzer/content-scorer.js';
import { generateBrief } from '../analyzer/brief-generator.js';
import { buildPrompt } from '../writer/article-writer.js';
import { validateArticle } from '../validator/quality-gates.js';

function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function loadInput(args) {
  const inIdx = args.indexOf('--in');
  const raw = inIdx !== -1 ? readFileSync(args[inIdx + 1], 'utf8') : readStdin();
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function loadConfig(args) {
  const cfgIdx = args.indexOf('--config');
  if (cfgIdx === -1) return {};
  const doc = parseYaml(readFileSync(args[cfgIdx + 1], 'utf8'));
  return doc.niche || doc;
}

function out(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2) + '\n');
}

const [, , command, ...args] = process.argv;
const input = loadInput(args);

switch (command) {
  case 'merge': {
    const merged = deduplicateByUrl(mergeSourceItems(input.sourceArrays || []));
    const sorted = sortByRelevance(merged);
    let ok = true;
    let reason = null;
    try {
      ensureMinSources(sorted, input.minSources || 5);
    } catch (err) {
      ok = false;
      reason = err.message;
    }
    out({ ok, reason, items: sorted });
    break;
  }
  case 'dedup': {
    let items = input.items || [];
    if (input.existingTitles) items = filterDuplicates(items, input.existingTitles);
    if (input.existingTexts) {
      items = filterDuplicatesSemantic(items, input.existingTexts);
    }
    out({ items, kept: items.length });
    break;
  }
  case 'score': {
    const cfg = loadConfig(args);
    out({ ranked: rankItems(input.items || [], cfg.keywords || [], input.topN || 5) });
    break;
  }
  case 'brief': {
    const cfg = loadConfig(args);
    out({ brief: generateBrief(input.topItem, input.items || [], cfg) });
    break;
  }
  case 'prompt': {
    const cfg = loadConfig(args);
    out({ prompt: buildPrompt(input.brief, cfg) });
    break;
  }
  case 'validate': {
    const cfg = loadConfig(args);
    out(validateArticle(input.article, cfg));
    break;
  }
  default:
    process.stderr.write(
      `Commande inconnue: ${command || '(aucune)'}\n` +
        'Commandes: merge | dedup | score | brief | prompt | validate\n'
    );
    process.exit(1);
}

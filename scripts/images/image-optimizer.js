import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, statSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename, extname } from 'node:path';

const execFileAsync = promisify(execFile);
const MAX_SIZE_BYTES = 150 * 1024;

export async function optimizeImage(inputPath, outputDir, options = {}) {
  const quality = options.quality || 80;
  const maxWidth = options.maxWidth || 1200;
  const name = basename(inputPath, extname(inputPath));
  const outputPath = join(outputDir, `${name}.webp`);

  if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

  try {
    await execFileAsync('cwebp', [
      '-q', String(quality),
      '-resize', String(maxWidth), '0',
      inputPath,
      '-o', outputPath,
    ]);

    const stats = statSync(outputPath);
    if (stats.size > MAX_SIZE_BYTES && quality > 40) {
      return optimizeImage(inputPath, outputDir, { ...options, quality: quality - 10 });
    }

    return {
      inputPath,
      outputPath,
      originalSize: statSync(inputPath).size,
      optimizedSize: stats.size,
      savings: Math.round((1 - stats.size / statSync(inputPath).size) * 100),
      format: 'webp',
    };
  } catch {
    return { inputPath, outputPath: inputPath, error: 'cwebp not available, returning original', format: extname(inputPath).slice(1) };
  }
}

export async function optimizeBatch(inputPaths, outputDir, options = {}) {
  const results = [];
  for (const inputPath of inputPaths) {
    results.push(await optimizeImage(inputPath, outputDir, options));
  }
  return results;
}

export function updateImageTags(html, imageMap) {
  let updated = html;
  for (const [original, optimized] of Object.entries(imageMap)) {
    updated = updated.replaceAll(original, optimized);
  }
  return updated;
}

export function extractImageUrls(html) {
  const urls = [];
  const regex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    urls.push(match[1]);
  }
  return urls;
}

export async function downloadAndOptimize(imageUrl, outputDir, options = {}) {
  const name = basename(new URL(imageUrl).pathname).replace(/[^a-z0-9.-]/gi, '_') || 'image';
  const tmpPath = join(outputDir, name);

  try {
    const res = await fetch(imageUrl);
    if (!res.ok) return { imageUrl, error: `HTTP ${res.status}` };
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
    writeFileSync(tmpPath, buffer);
    return optimizeImage(tmpPath, outputDir, options);
  } catch (err) {
    return { imageUrl, error: err.message };
  }
}

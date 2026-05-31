export function isDuplicate(newTitle, existingTitles, threshold = 0.6) {
  const newWords = tokenize(newTitle);
  for (const existing of existingTitles) {
    const existingWords = tokenize(existing);
    const similarity = jaccardSimilarity(newWords, existingWords);
    if (similarity >= threshold) return true;
  }
  return false;
}

export function filterDuplicates(items, existingTitles, threshold = 0.6) {
  return items.filter(item => !isDuplicate(item.title, existingTitles, threshold));
}

export function isDuplicateSemantic(newText, existingTexts, threshold = 0.85) {
  const newVec = tfidfVector(newText, existingTexts.concat(newText));
  for (const existing of existingTexts) {
    const existingVec = tfidfVector(existing, existingTexts.concat(newText));
    const sim = cosineSimilarity(newVec, existingVec);
    if (sim >= threshold) return { duplicate: true, similarity: sim, matchedText: existing };
  }
  return { duplicate: false, similarity: 0 };
}

export function filterDuplicatesSemantic(items, existingTexts, threshold = 0.85) {
  const corpus = existingTexts.concat(items.map(i => i.title + ' ' + (i.content || '')));
  return items.filter(item => {
    const text = item.title + ' ' + (item.content || '');
    const result = isDuplicateSemantic(text, existingTexts, threshold);
    return !result.duplicate;
  });
}

export function findNearDuplicates(items, softThreshold = 0.6, hardThreshold = 0.85) {
  const results = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const textA = items[i].title + ' ' + (items[i].content || '');
      const textB = items[j].title + ' ' + (items[j].content || '');
      const jaccardSim = jaccardSimilarity(tokenize(textA), tokenize(textB));
      const corpus = [textA, textB];
      const cosineSim = cosineSimilarity(tfidfVector(textA, corpus), tfidfVector(textB, corpus));

      if (cosineSim >= softThreshold || jaccardSim >= softThreshold) {
        results.push({
          itemA: items[i].title,
          itemB: items[j].title,
          jaccard: Math.round(jaccardSim * 100) / 100,
          cosine: Math.round(cosineSim * 100) / 100,
          level: cosineSim >= hardThreshold ? 'hard' : 'soft',
        });
      }
    }
  }
  return results;
}

function tokenize(text) {
  return new Set(
    text.toLowerCase()
      .replace(/[^a-z0-9àâäéèêëïîôùûüÿçœæ\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2)
  );
}

function tokenizeArray(text) {
  return text.toLowerCase()
    .replace(/[^a-z0-9àâäéèêëïîôùûüÿçœæ\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 2);
}

function jaccardSimilarity(setA, setB) {
  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return union.size === 0 ? 0 : intersection.size / union.size;
}

function buildVocabulary(corpus) {
  const vocab = new Map();
  let idx = 0;
  for (const doc of corpus) {
    for (const word of tokenizeArray(doc)) {
      if (!vocab.has(word)) vocab.set(word, idx++);
    }
  }
  return vocab;
}

function tfidfVector(text, corpus) {
  const vocab = buildVocabulary(corpus);
  const words = tokenizeArray(text);
  const tf = new Map();
  for (const w of words) tf.set(w, (tf.get(w) || 0) + 1);

  const vec = new Float64Array(vocab.size);
  const totalWords = words.length || 1;
  const totalDocs = corpus.length || 1;

  for (const [word, idx] of vocab) {
    const termFreq = (tf.get(word) || 0) / totalWords;
    const docsWithTerm = corpus.filter(doc => tokenizeArray(doc).includes(word)).length || 1;
    // smoothed IDF to avoid log(1)=0 when all docs contain the term
    const idf = Math.log(1 + totalDocs / docsWithTerm);
    vec[idx] = termFreq * idf;
  }
  return vec;
}

function cosineSimilarity(vecA, vecB) {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    magA += vecA[i] * vecA[i];
    magB += vecB[i] * vecB[i];
  }
  const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
  return magnitude === 0 ? 0 : dot / magnitude;
}

const use = require('@tensorflow-models/universal-sentence-encoder');
const tf = require('@tensorflow/tfjs');

let model;

// Load model once
async function loadModel() {
  if (!model) model = await use.load();
  return model;
}

// Generate embedding
async function embedText(text) {
  const model = await loadModel();
  const embeddings = await model.embed([text]);
  return embeddings.arraySync()[0];
}

// Cosine similarity
function cosineSimilarity(vecA, vecB) {
  const dotProduct = tf.tensor1d(vecA).dot(tf.tensor1d(vecB)).arraySync();
  const normA = Math.sqrt(vecA.reduce((sum, x) => sum + x * x, 0));
  const normB = Math.sqrt(vecB.reduce((sum, x) => sum + x * x, 0));
  return dotProduct / (normA * normB);
}

// Recommend resources
async function recommendResources(feedbackText, resources) {
  const feedbackVec = await embedText(feedbackText);

  const scoredResources = await Promise.all(
    resources.map(async (res) => {
      const combinedText = `${res.title} ${res.description ?? ''}`;
      const resVec = await embedText(combinedText);
      const score = cosineSimilarity(feedbackVec, resVec);
      return { ...res, score };
    })
  );

  return scoredResources.sort((a, b) => b.score - a.score).slice(0, 5);
}

module.exports = { recommendResources };

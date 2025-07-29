const axios = require("axios");

exports.generateAIResponse = async (prompt) => {
  const response = await axios.post("http://localhost:11434/api/generate", {
    model: "mistral",
    prompt: prompt,
    stream: false,
  });

  return response.data.response;
};
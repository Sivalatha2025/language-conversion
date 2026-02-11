// server.js
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const bodyParser = require('body-parser');


const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = 3000;
const HOST = '172.22.9.28';

app.post('/bulk-translate', async (req, res) => {
  const { texts, targetLang } = req.body;

  if (!Array.isArray(texts) || !targetLang) {
    return res.status(400).json({ error: 'Invalid input' });
  }

  try {
    const results = await Promise.all(
      texts.map(async (text) => {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${targetLang}&dt=t&q=${encodeURIComponent(
          text
        )}`;
        const response = await axios.get(url);
        return response.data[0][0][0]; // get translated text
      })
    );

    const responseObj = {};
    texts.forEach((t, i) => (responseObj[t] = results[i]));

    res.json(responseObj);
  } catch (err) {
    console.error('Bulk Translation Error:', err.message);
    res.status(500).json({ error: 'Translation failed' });
  }
});


app.listen(PORT, HOST, () => {
  console.log(`🚀 Translation proxy running at http://${HOST}:${PORT}`);
});
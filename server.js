require('dotenv').config();
const express = require('express');
const axios = require('axios');

const app = express();

const {
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI,
  SITE_URL,
  GUILD_ID,
  BOT_TOKEN,
  BOT_API // 🔥 aggiunto per collegare il bot
} = process.env;

app.get('/', (req, res) => {
  res.send("Backend running");
});

app.get('/login', (req, res) => {
  const url = `https://discord.com/api/oauth2/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=identify%20guilds.join`;
  res.redirect(url);
});

app.get('/callback', async (req, res) => {
  try {
    const code = req.query.code;

    // 🔐 prendi IP utente
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    const tokenRes = await axios.post('https://discord.com/api/oauth2/token',
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_URI
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    const accessToken = tokenRes.data.access_token;

    const userRes = await axios.get('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    const user = userRes.data;

    console.log("User:", user.username, "| IP:", ip);

    // 🔥 aggiunge user al server
    await axios.put(
      `https://discord.com/api/guilds/${GUILD_ID}/members/${user.id}`,
      { access_token: accessToken },
      {
        headers: {
          Authorization: `Bot ${BOT_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    // 🔥 INVIA DATI AL BOT (LOG)
    try {
      await axios.post(`${BOT_API}/verify-log`, {
        userId: user.id,
        username: user.username,
        ip: ip
      });
    } catch (e) {
      console.log("Bot log error:", e.message);
    }

    // 🔁 redirect finale
    res.redirect(`${SITE_URL}/?result=success`);

  } catch (err) {
    console.error(err.response?.data || err.message);
    res.redirect(`${SITE_URL}/?error=true`);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on " + PORT));

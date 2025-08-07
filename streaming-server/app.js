// app.js
// streaming rtmp 서버
// Author: Junghyun Park
// Date: 2025-08-07

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Stream Server is running!');
});

const PORT = process.env.PORT || 5002;
app.listen(PORT, () => {
  console.log(`🚀 Stream server running on port ${PORT}`);
});

const streamRouter = require('./routes/stream');
app.use('/stream', streamRouter);
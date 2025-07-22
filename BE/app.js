const express = require('express');
const routes = require('./routes');

const app = express();

// JSON 파싱을 위한 미들웨어
app.use(express.json());

// 라우트 설정
app.use('/', routes);

module.exports = app; 
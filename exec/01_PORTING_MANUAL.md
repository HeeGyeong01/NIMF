## 1. 운영환경(스택) 명세

| 구성요소      | 기술/프레임워크                  | 버전                           | 주요 포트                    | 비고                                           |
| ----------- | --------------------------- | ------------------------------ | -------------------------- | ---------------------------------------------- |
| Frontend  | React.js                  | `19.1.1`                  | `localhost:5173` | -                       |
| Backend  | node.js          | `22.17.1` | `localhost:3000`              | ASGI 서버 `uvicorn`                       |
| AI | FastAPI      | ` 0.104.1`           | `localhost:8000`              | -                  |
| streaming | node.js      | `22.17.1`           | `localhost:5002`              | -                  |
| Database  | MongoDB                   | `8.0`                   | -             | -      |
| CI/CD     | Jenkins                   | `2.516.1`                 | -              | `Pipeline`                     |
| Infra/OS  | EC2 / Ubuntu | `Ubuntu 22.04.4 LTS`                  | -                        | 리전/인스턴스 타입 `ap-northeast-2 (서울) / t2.xlarge` |
| IDE  | VScode | `1.103.0`                  | -                        | - |
<br>


## 2. 빌드/실행 환경변수 사양
### 🔹 Frontend
```python print
# .env

VITE_API_BASE_URL=http://localhost:3000
VITE_AI_BASE_URL=http://localhost:5002
```
<br>

### 🔹 Backend
```python print
# .env

# JWT 설정
JWT_SECRET=''

# 서버 설정
PORT=3000

# 데이터베이스 설정
MONGO_HOSTS=ac-s8dedff-shard-00-00.hrt9dbj.mongodb.net:27017,ac-s8dedff-shard-00-01.hrt9dbj.mongodb.net:27017,ac-s8dedff-shard-00-02.hrt9dbj.mongodb.net:27017
MONGO_USER=bears081887
MONGO_PASS=''
MONGO_REPLICA=atlas-uvm0yd-shard-0
MONGO_APP_NAME=nimf
MONGO_DATABASE_NAME=nimf_db

# 구글 OAuth 설정
GOOGLE_LOGIN_ENDPOINT=https://accounts.google.com/o/oauth2/v2/auth
GOOGLE_CLIENT_ID=''
GOOGLE_CLIENT_SECRET=''
REDIRECT_URI=http://localhost:3000/auth/google/callback

# BASE URL
SERVER_BASE_URL=http://localhost:3000
CLIENT_BASE_URL=http://localhost:5173
AI_BASE_URL=ws://localhost:8000/ws


# Twilio
ACCOUNT_SID=''
AUTH_TOKEN=''
YOUTUBE_REDIRECT_URI=http://localhost:3000/auth/youtube/callback
```
<br>

### 🔹 streaming-server
```python print
# .env

AI_ORIGIN=http://localhost:8000
CLIENT_ORIGIN=http://localhost:5173
PORT=5002
```
<br>


## 3. DB/ERD 및 설정 파일 목록
BE/models/live-session.js  
BE/models/User.js
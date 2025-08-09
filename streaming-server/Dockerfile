# Node.js 18 Alpine 이미지 사용 (가벼운 버전)
FROM node:18-alpine

# 작업 디렉토리 설정
WORKDIR /app

# FFmpeg 설치 (스트리밍에 필수)
RUN apk add --no-cache ffmpeg

# package.json과 package-lock.json 복사
COPY package*.json ./

# 의존성 설치
RUN npm ci --only=production

# 애플리케이션 코드 복사
COPY . .

# 포트 노출
EXPOSE 5002

# 애플리케이션 실행
CMD ["npm", "start"]

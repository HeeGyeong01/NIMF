# Node.js 18 Ubuntu 베이스 이미지 사용 (wrtc 호환성)
FROM node:18-bullseye-slim

# 작업 디렉토리 설정
WORKDIR /app

# 시스템 패키지 업데이트 및 필요한 도구 설치
RUN apt-get update && apt-get install -y \
    ffmpeg \
    python3 \
    make \
    g++ \
    gcc \
    build-essential \
    git \
    pkg-config \
    libnss3-dev \
    && rm -rf /var/lib/apt/lists/*

# package.json과 package-lock.json 복사
COPY package*.json ./

# 캐시 삭제 후 의존성 강제 재설치 (wrtc 소스 컴파일)
RUN npm cache clean --force && \
    rm -rf node_modules package-lock.json && \
    npm install --build-from-source

# 애플리케이션 코드 복사
COPY . .

# 포트 노출
EXPOSE 5002

# 애플리케이션 실행
CMD ["npm", "start"]

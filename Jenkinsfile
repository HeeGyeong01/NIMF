pipeline {
    agent any
    
    environment {        
        // Git 관련
        GIT_REPO = credentials('gitlab-repo-url')
        GIT_BRANCH = 'master'
        
        // Docker 이미지 이름
        BE_IMAGE = 'backend-app'
        FE_IMAGE = 'frontend-app'
        DOCKER_TAG = "${env.BUILD_NUMBER}"
        
        // 포트 설정
        BE_PORT = '3000'
        FE_PORT = '3001'

        MONGO_HOSTS = credentials('mongo-hosts')
        MONGO_DATABASE_NAME = credentials('mongo-database')
        MONGO_REPLICA = credentials('mongo-replica')
        MONGO_USER = credentials('mongo-user')
        MONGO_PASS = credentials('mongo-password')
        MONGO_APP_NAME = credentials('mongo-app-name')
        JWT_SECRET = credentials('jwt-secret')
    }
    
    stages {
        stage('Checkout') {
            steps {
                // 환경변수 파일 로드
                
                // GitLab에서 코드 체크아웃
                checkout([
                    $class: 'GitSCM',
                    branches: [[name: "*/${GIT_BRANCH}"]],
                    doGenerateSubmoduleConfigurations: false,
                    extensions: [],
                    submoduleCfg: [],
                    userRemoteConfigs: [[
                        credentialsId: 'gitlab-credentials',
                        url: "${GIT_REPO}"
                    ]]
                ])
                
                // 현재 커밋 정보 출력
                sh 'git log --oneline -1'
            }
        }
        
        stage('Build Backend') {
            steps {
                dir('BE') {
                    // 백엔드 Docker 이미지 빌드
                    sh "docker build -t ${BE_IMAGE}:${DOCKER_TAG} ."
                    sh "docker tag ${BE_IMAGE}:${DOCKER_TAG} ${BE_IMAGE}:latest"
                    
                    // 이미지 크기 확인
                    sh "docker images ${BE_IMAGE}:${DOCKER_TAG}"
                }
            }
        }
        
        stage('Build Frontend') {
            steps {
                dir('FE') {
                    // 프론트엔드 Docker 이미지 빌드
                    sh "docker build -t ${FE_IMAGE}:${DOCKER_TAG} ."
                    sh "docker tag ${FE_IMAGE}:${DOCKER_TAG} ${FE_IMAGE}:latest"
                    
                    // 이미지 크기 확인
                    sh "docker images ${FE_IMAGE}:${DOCKER_TAG}"
                }
            }
        }
        
        stage('Deploy') {
            steps {
                script {
                    // 같은 서버에서 직접 컨테이너 배포
                    sh """
                        # 기존 컨테이너 중지 및 제거
                        docker stop backend frontend || true
                        docker rm backend frontend || true
                        
                        # 백엔드 컨테이너 시작
                        docker run -d \\
                            --name backend \\
                            --restart unless-stopped \\
                            -p ${BE_PORT}:${BE_PORT} \\
                            -e PORT=${BE_PORT} \\
                            -e MONGO_HOSTS="\$MONGO_HOSTS" \\
                            -e MONGO_DATABASE_NAME="\$MONGO_DATABASE_NAME" \\
                            -e MONGO_REPLICA="\$MONGO_REPLICA" \\
                            -e MONGO_USER="\$MONGO_USER" \\
                            -e MONGO_PASS="\$MONGO_PASS" \\
                            -e MONGO_APP_NAME="\$MONGO_APP_NAME" \\
                            -e JWT_SECRET="\$JWT_SECRET" \\
                            ${BE_IMAGE}:${DOCKER_TAG}
                        
                        # 프론트엔드 컨테이너 시작
                        docker run -d \\
                            --name frontend \\
                            --restart unless-stopped \\
                            -p ${FE_PORT}:3000 \\
                            -e PORT=3000 \\
                            ${FE_IMAGE}:${DOCKER_TAG}
                        
                        # 오래된 이미지 정리
                        docker image prune -f
                        
                        # 컨테이너 상태 확인
                        docker ps
                    """
                }
            }
        }
    }
    
    post {
        always {
            // 워크스페이스 정리 (디스크 공간 절약)
            cleanWs()
            
            // Docker 이미지 정리 (디스크 공간 절약)
            sh "docker image prune -f || true"
        }
    }
} 
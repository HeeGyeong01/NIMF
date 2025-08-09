const wrtc = require('@roamhq/wrtc');
const {spawn} = require('child_process');
const { sessionToPeers, sessionToStream } = require('./handler');

const handleStream = (sessionId, streamKey, platform) => {
    console.log(`📡 스트리밍 요청 수신: ${sessionId} → ${platform}`);
    
    const streamInfo = sessionToStream.get(sessionId);
    
    if (!streamInfo) {
        console.error(`❌ 세션 정보 없음: ${sessionId}`);
        return { success: false, message: '세션을 찾을 수 없습니다' };
    }
    
    if (!streamInfo.isStreamReady) {
        console.error(`❌ 스트림 준비 안됨: ${sessionId}`);
        return { success: false, message: 'WebRTC 스트림이 준비되지 않았습니다' };
    }
    
    if (streamInfo.isStreaming) {
        console.warn(`⚠️  이미 스트리밍 중: ${sessionId}`);
        return { success: false, message: '이미 스트리밍 중입니다' };
    }
    
    // FFmpeg 스트리밍 시작
    console.log(`🚀 FFmpeg 스트리밍 시작: ${sessionId}`);
    const ffmpegProcess = startFFmpegStreaming(sessionId, streamKey, 1280, 720);
    
    if (ffmpegProcess) {
        // 저장된 트랙을 사용하여 FFmpeg와 연결
        handleTracks(ffmpegProcess, streamInfo.videoTrack, streamInfo.audioTrack, 1280, 720);
        
        // 스트림 정보 업데이트
        streamInfo.streamKey = streamKey;
        streamInfo.platform = platform;
        streamInfo.ffmpegProcess = ffmpegProcess;
        streamInfo.isStreaming = true;
        sessionToStream.set(sessionId, streamInfo);
        
        console.log(`✅ 스트리밍 시작 완료: ${sessionId} → ${platform}`);
        return { success: true, message: '스트리밍이 시작되었습니다' };
    } else {
        console.error(`❌ FFmpeg 시작 실패: ${sessionId}`);
        return { success: false, message: 'FFmpeg 시작에 실패했습니다' };
    }
};

function startFFmpegStreaming(sessionId, streamKey, width, height) {
    const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;

    const ffmpegProcess = spawn('ffmpeg', [
        // 비디오 입력
        '-f', 'rawvideo',
        '-pix_fmt', 'yuv420p',
        '-s', `${width}x${height}`, // 해상도 맞추기
        '-r', '30',
        '-i', 'pipe:3',

        // 오디오 입력
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '2',
        '-i', 'pipe:4',

        // 인코딩 옵션
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-c:a', 'aac',
        '-b:a', '128k',

        // 출력
        '-f', 'flv',
        rtmpUrl
    ], {
        stdio: ['ignore', 'inherit', 'inherit', 'pipe', 'pipe']
    });

    return ffmpegProcess;
}

function handleTracks(ffmpegProcess, videoTrack, audioTrack, width, height) {
    console.log(`⚠️  WebRTC → FFmpeg 직접 연결은 @roamhq/wrtc에서 지원하지 않음`);
    console.log(`📝 대안 방법 필요: Canvas, MediaRecorder, 또는 GStreamer 사용`);
    console.log(`🔧 현재는 FFmpeg 프로세스만 실행 상태`);
    
    // 임시로 FFmpeg 프로세스 상태 확인
    ffmpegProcess.stderr.on('data', (data) => {
        console.log(`FFmpeg 로그: ${data}`);
    });
    
    ffmpegProcess.on('close', (code) => {
        console.log(`FFmpeg 종료: 코드 ${code}`);
    });
    
    ffmpegProcess.on('error', (err) => {
        console.error(`FFmpeg 에러:`, err);
    });
    
    // 트랙 종료 이벤트
    videoTrack.onended = () => {
        console.log(`비디오 트랙 종료`);
        if (ffmpegProcess && !ffmpegProcess.killed) {
            ffmpegProcess.kill('SIGINT');
        }
    };
    
    audioTrack.onended = () => {
        console.log(`오디오 트랙 종료`);
        if (ffmpegProcess && !ffmpegProcess.killed) {
            ffmpegProcess.kill('SIGINT');
        }
    };
}

module.exports = { handleStream, startFFmpegStreaming };
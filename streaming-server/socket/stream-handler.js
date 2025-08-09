const wrtc = require('@roamhq/wrtc');
const { nonstandard : {RTCVideoSink, RTCAudioSink} } = require('@roamhq/wrtc');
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
    
    // FFmpeg 스트리밍 시작 (실제 프레임 크기 사용)
    console.log(`🚀 FFmpeg 스트리밍 시작: ${sessionId}`);
    const ffmpegProcess = startFFmpegStreaming(sessionId, streamKey, 640, 360);
    
    if (ffmpegProcess) {
        // 저장된 트랙을 사용하여 FFmpeg와 연결
        handleTracks(ffmpegProcess, streamInfo.videoTrack, streamInfo.audioTrack, 640, 360);
        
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
        // 전역 옵션
        '-loglevel', 'verbose',
        
        // 비디오 입력 (더 유연한 설정)
        '-f', 'rawvideo',
        '-pix_fmt', 'yuv420p',  // 일반적인 포맷으로 변경
        '-s', `${width}x${height}`,
        '-r', '30',
        '-fflags', '+genpts',    // 타임스탬프 생성
        '-i', 'pipe:3',

        // 오디오 입력
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '2',
        '-i', 'pipe:4',

        // 비디오 인코딩 옵션 (더 안정적인 설정)
        '-c:v', 'libx264',
        '-preset', 'veryfast',    // 더 빠른 인코딩
        '-tune', 'zerolatency',
        '-b:v', '1500k',          // 더 낮은 비트레이트
        '-maxrate', '2000k',
        '-bufsize', '3000k',
        '-pix_fmt', 'yuv420p',
        '-g', '60',               // GOP 크기
        '-keyint_min', '60',      // 최소 키프레임 간격
        
        // 오디오 인코딩 옵션
        '-c:a', 'aac',
        '-b:a', '128k',

        // 출력 옵션
        '-f', 'flv',
        '-flvflags', 'no_duration_filesize',
        rtmpUrl
    ], {
        stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe']
    });

    return ffmpegProcess;
}

function handleTracks(ffmpegProcess, videoTrack, audioTrack, width, height) {
    const videoSink = new RTCVideoSink(videoTrack);
    const audioSink = new RTCAudioSink(audioTrack);
    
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

    // 비디오 프레임 처리
    let frameCount = 0;
    videoSink.onframe = ({frame}) => {
        frameCount++;
        
        // 처음 5프레임 정보 로깅
        if (frameCount <= 5) {
            console.log(`📹 프레임 #${frameCount}:`, {
                width: frame.width,
                height: frame.height,
                format: frame.format,
                dataLength: frame.data ? frame.data.length : 'N/A',
                expectedDataLength: frame.width * frame.height * 1.5 // YUV420P 기준
            });
        }
        
        // 프레임 카운터 로깅 (10초마다)
        if (frameCount % 300 === 0) {
            console.log(`📊 프레임 전송 상태: ${frameCount}프레임 전송됨`);
        }
        
        // frame.data가 Buffer가 아니면 변환
        const videoBuffer = Buffer.isBuffer(frame.data) ? frame.data : Buffer.from(frame.data);
        ffmpegProcess.stdio[3].write(videoBuffer);
    }

    // 오디오 데이터 처리
    audioSink.ondata = (data) => {
        // Int16Array를 Buffer로 변환
        const audioBuffer = Buffer.from(data.samples.buffer, data.samples.byteOffset, data.samples.byteLength);
        ffmpegProcess.stdio[4].write(audioBuffer);
    }
    
    // 트랙 종료 이벤트
    videoTrack.onended = () => {
        videoSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[3].end();
    };
    
    audioTrack.onended = () => {
        audioSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[4].end();
    };
}

module.exports = { handleStream, startFFmpegStreaming };
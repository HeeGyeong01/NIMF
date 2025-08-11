const wrtc = require('wrtc');
const { nonstandard : {RTCVideoSink, RTCAudioSink} } = require('wrtc');
const {spawn} = require('child_process');

const { sessionToPeers, sessionToStream } = require('./handler');
const FrameBuffer = require('./frame-buffer');
const FrameProcessor = require('./frame-processor');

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
        handleTracks(ffmpegProcess, streamInfo.videoTrack, streamInfo.audioTrack);
        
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
        '-y',
        // 비디오 입력
        '-f', 'rawvideo',
        '-pix_fmt', 'yuv420p',
        '-s', '1280x720',
        '-r', '30',
        '-re',                    // ✅ 추가: 실시간 읽기 강제
        '-i', 'pipe:3',
        
        // 오디오 입력  
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '1',
        '-i', 'pipe:4',
        
        // 인코딩 옵션
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-pix_fmt', 'yuv420p',
        '-g', '60',               // GOP 크기를 다시 늘려보세요
        '-keyint_min', '1',       // 최소 키프레임 간격 줄임
        '-sc_threshold', '0',
        '-bufsize', '1000k',      // 버퍼 크기 조금 늘림
        '-maxrate', '2500k',
        '-b:v', '2000k',
        '-vsync', 'cfr',          // ✅ 변경: Constant Frame Rate 사용
        
        // 오디오
        '-c:a', 'aac', 
        '-b:a', '128k', 
        '-ar', '48000',
        
        '-f', 'flv', 
        rtmpUrl
        ]
    , {
        stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe']
    });

    return ffmpegProcess;
}

function handleTracks(ffmpegProcess, videoTrack, audioTrack) {
    const videoSink = new RTCVideoSink(videoTrack);
    const audioSink = new RTCAudioSink(audioTrack);

    // 프레임 버퍼 인스턴스 생성
    const frameBuffer = new FrameBuffer(ffmpegProcess, {
        maxSize: 20,
        minFrames: 10,
    });

    // 모니터링 설정
    const monitoringInterval = setInterval(() => {
        console.log(`📊 [Buffer] Status:`, frameBuffer.getStatus());
    }, 10000);
    
    // FFmpeg 프로세스 상태 및 에러 모니터링
    let logCount = 0;
    let ffmpegExited = false;
    
    ffmpegProcess.stderr.on('data', (data) => {
        const logStr = data.toString();
        
        // 에러 메시지 체크
        if (logStr.toLowerCase().includes('error') || logStr.toLowerCase().includes('failed')) {
            console.error(`❌ FFmpeg 에러 로그: ${logStr.trim()}`);
        }
        
        // 성능 지표 주기적 로깅
        if (logStr.includes('fps=') && logCount % 10 === 0) {
            console.log(`📊 FFmpeg 성능: ${logStr.trim()}`);
        }
        logCount++;
    });
    
    ffmpegProcess.on('close', (code, signal) => {
        frameBuffer.notifyFFmpegExit();
        clearInterval(monitoringInterval);
        ffmpegExited = true;
        console.log(`🛑 FFmpeg 종료: 코드 ${code}, 시그널: ${signal}`);
        if (code !== 0 && code !== null) {
            console.error(`❌ FFmpeg 비정상 종료: 코드 ${code}`);
        }
    });
    
    ffmpegProcess.on('error', (err) => {
        ffmpegExited = true;
        console.error(`❌ FFmpeg 프로세스 에러:`, err);
    });
    
    // 파이프 에러 핸들링
    const handlePipeError = (err, pipeName) => {
        if (err.code === 'EPIPE' && ffmpegExited) {
            console.log(`📡 ${pipeName} 파이프 정상 종료 (FFmpeg 종료됨)`);
        } else {
            console.error(`❌ ${pipeName} 파이프 에러:`, err);
        }
    };
    
    ffmpegProcess.stdio[3].on('error', (err) => handlePipeError(err, '비디오'));
    ffmpegProcess.stdio[4].on('error', (err) => handlePipeError(err, '오디오'));
    
    // 비디오 프레임 - 버퍼 시스템 적용 코드
    let frameCount = 0;  // 프레임 카운터 초기화
    videoSink.onframe = ({frame}) => {
        try {
            // 프레임 정보 상세 로깅
            if (frameCount % 30 === 0) {
                console.log(`🔍 [Frame Debug] 정보:`, {
                    width: frame.width,
                    height: frame.height,
                    hasData: !!frame.data,
                    dataLength: frame.data ? frame.data.length : 0,
                    hasY: !!frame.y,
                    hasU: !!frame.u, 
                    hasV: !!frame.v,
                    strideY: frame.strideY,
                    strideU: frame.strideU,
                    strideV: frame.strideV,
                    timestamp: frame.timestamp,
                    type: frame.constructor.name
                });
            }

            let processedFrame;
            
            // 프레임 처리
            if (frame && frame.data) {
                processedFrame = FrameProcessor.processSimpleFrame(frame);
                console.log(`📊 [Simple] 처리된 프레임 크기: ${processedFrame.length} bytes`);
            } else {
                processedFrame = FrameProcessor.processYUVFrame(frame);
                console.log(`📊 [YUV] 처리된 프레임 크기: ${processedFrame.length} bytes, 해상도: ${frame.width}x${frame.height}`);
            }
            
            // 버퍼에 추가 (FFmpeg로 즉시 전송하지 않음!)
            frameBuffer.addFrame(processedFrame);
            frameCount++;
            
        } catch (e) {
            console.error(`프레임 처리 에러:`, e);
        }
    };

    // 오디오 데이터 처리 - 안전한 파이프 쓰기
    audioSink.ondata = (data) => {
        // FFmpeg 프로세스와 파이프가 살아있는지 확인
        if (!ffmpegExited && ffmpegProcess.stdio[4] && !ffmpegProcess.stdio[4].destroyed) {
            try {
                const audioBuffer = Buffer.from(data.samples.buffer, data.samples.byteOffset, data.samples.byteLength);
                ffmpegProcess.stdio[4].write(audioBuffer);
            } catch (err) {
                if (err.code !== 'EPIPE') {
                    console.error(`❌ 오디오 데이터 쓰기 에러:`, err);
                }
            }
        }
    }
    
    // 트랙 종료 이벤트
    videoTrack.onended = () => {
        frameBuffer.cleanup();
        videoSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[3].end();
    };
    
    audioTrack.onended = () => {
        audioSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[4].end();
    };
}

module.exports = { handleStream, startFFmpegStreaming };
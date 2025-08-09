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
        // 전역 옵션 - 안정성과 성능 균형
        '-loglevel', 'info',        // 성능 정보 포함
        '-threads', '0',            // 모든 CPU 코어 활용
        '-thread_type', 'frame',    // 프레임 단위 멀티스레딩
        '-y',                       // 출력 파일 덮어쓰기 확인
        
        // 비디오 입력 - 실시간 처리 최적화
        '-f', 'rawvideo',
        '-pix_fmt', 'yuv420p',
        '-s', `${width}x${height}`,
        '-r', '30',
        '-fflags', '+genpts+flush_packets',
        '-use_wallclock_as_timestamps', '1',
        '-i', 'pipe:3',

        // 오디오 입력 - 샘플레이트 일치
        '-f', 's16le',
        '-ar', '44100',
        '-ac', '2',
        '-i', 'pipe:4',

        // 비디오 인코딩 - 안정성 우선 설정
        '-c:v', 'libx264',
        '-preset', 'ultrafast',     // 최고 속도 우선
        '-tune', 'zerolatency',
        '-profile:v', 'main',       // 더 나은 압축률
        '-level', '3.1',
        '-b:v', '600k',             // 훨씬 낮은 비트레이트
        '-maxrate', '800k',
        '-bufsize', '1200k',
        '-pix_fmt', 'yuv420p',
        '-g', '15',                 // 매우 짧은 GOP (부하 분산)
        '-keyint_min', '15',
        '-sc_threshold', '0',       // 씬 변경 감지 비활성화
        '-refs', '1',               // 참조 프레임 최소화
        '-me_method', 'dia',        // 빠른 모션 추정
        '-subq', '0',               // 서브픽셀 모션 추정 비활성화 (극한 최적화)
        '-trellis', '0',            // Trellis 최적화 비활성화
        '-flags', '+global_header', // 글로벌 헤더
        
        // 오디오 인코딩 - 최소 지연
        '-c:a', 'aac',
        '-b:a', '64k',              // 최소 오디오 비트레이트
        '-ar', '44100',             // 표준 샘플레이트

        // 출력 최적화 - 실시간 스트리밍
        '-f', 'flv',
        '-flvflags', 'no_duration_filesize',
        '-flush_packets', '1',      // 패킷 즉시 플러시
        '-fpsmax', '30',            // 최대 fps 제한
        '-avoid_negative_ts', 'make_zero',
        rtmpUrl
    ], {
        stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe']
    });

    return ffmpegProcess;
}

function handleTracks(ffmpegProcess, videoTrack, audioTrack, width, height) {
    const videoSink = new RTCVideoSink(videoTrack);
    const audioSink = new RTCAudioSink(audioTrack);
    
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

    // 비디오 프레임 처리 - 성능 저하 방지 프레임 드롭
    let frameCount = 0;
    let processedFrames = 0;
    let lastFrameTime = Date.now();
    
    videoSink.onframe = ({frame}) => {
        frameCount++;
        
        // 프레임 드롭 로직 (성능 저하 시 프레임 건너뛰기)
        const now = Date.now();
        const timeDiff = now - lastFrameTime;
        
        // 25ms(40fps) 미만이면 프레임 스킵하여 부하 감소
        if (timeDiff < 25) {
            return;
        }
        lastFrameTime = now;
        processedFrames++;
        
        // 처음 3프레임만 정보 로깅 (성능 개선)
        if (processedFrames <= 3) {
            console.log(`📹 프레임 #${processedFrames}:`, {
                width: frame.width,
                height: frame.height,
                format: frame.format,
                dataLength: frame.data ? frame.data.length : 'N/A',
                expectedDataLength: frame.width * frame.height * 1.5,
                dropRate: `${((frameCount - processedFrames) / frameCount * 100).toFixed(1)}%`
            });
        }
        
        // 프레임 카운터 로깅 (15초마다로 빈도 감소)
        if (processedFrames % 450 === 0) {
            console.log(`📊 프레임 상태: 수신=${frameCount}, 처리=${processedFrames}, 드롭률=${((frameCount - processedFrames) / frameCount * 100).toFixed(1)}%`);
        }
        
        // FFmpeg 프로세스와 파이프가 살아있는지 확인
        if (!ffmpegExited && ffmpegProcess.stdio[3] && !ffmpegProcess.stdio[3].destroyed) {
            try {
                const videoBuffer = Buffer.isBuffer(frame.data) ? frame.data : Buffer.from(frame.data);
                ffmpegProcess.stdio[3].write(videoBuffer);
            } catch (err) {
                if (err.code !== 'EPIPE') {
                    console.error(`❌ 비디오 프레임 쓰기 에러:`, err);
                }
            }
        }
    }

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
        videoSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[3].end();
    };
    
    audioTrack.onended = () => {
        audioSink.stop();
        if (ffmpegProcess) ffmpegProcess.stdio[4].end();
    };
}

module.exports = { handleStream, startFFmpegStreaming };
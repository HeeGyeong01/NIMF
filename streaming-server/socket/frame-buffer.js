// socket/frame-buffer.js - 프레임 버퍼링 전용 모듈

class FrameBuffer {
  constructor(ffmpegProcess, options = {}) {
      this.ffmpegProcess = ffmpegProcess;
      
      // 버퍼 설정 (고정값)
      this.frames = [];
      this.maxSize = options.maxSize || 8;
      this.minFrames = options.minFrames || 3;
      this.isOutputting = false;
      this.outputTimer = null;
      this.ffmpegExited = false;
      this.lastLoggedFps = null;      // 로그 중복 방지용
      
      // 통계
      this.stats = {
          inputCount: 0,
          outputCount: 0,
          droppedCount: 0,
          startTime: Date.now()
      };
  }
  
  // 프레임 추가
  addFrame(processedFrame) {
      if (this.frames.length >= this.maxSize) {
          this.frames.shift();
          this.stats.droppedCount++;
          console.warn(`[FrameBuffer] Overflow - dropped frame (${this.frames.length}/${this.maxSize})`);
      }
      
      this.frames.push(processedFrame);
      this.stats.inputCount++;
      
      if (!this.isOutputting && this.frames.length >= this.minFrames) {
          this.startOutput();
      }
  }

  // ✅ 버퍼 레벨에 따른 출력 간격 계산
  getAdaptiveInterval() {
    const bufferLevel = this.frames.length;
    const utilization = bufferLevel / this.maxSize;
    
    let targetFps;
    let description;
    
    if (utilization <= 0.25) {          // 25% 이하 (긴급!)
        targetFps = 20;                 // 20fps (매우 느리게)
        description = "SLOW";
    } else if (utilization <= 0.5) {    // 50% 이하 (부족)
        targetFps = 25;                 // 25fps (느리게)  
        description = "REDUCED";
    } else if (utilization <= 0.75) {   // 75% 이하 (정상)
        targetFps = 30;                 // 30fps (정상)
        description = "NORMAL";
    } else {                            // 75% 초과 (넘침)
        targetFps = 35;                 // 35fps (빠르게)
        description = "FAST";
    }
    
    const interval = 1000 / targetFps;
    
    // 상태 변화 로깅 (너무 자주 로그 찍지 않도록)
    if (!this.lastLoggedFps || this.lastLoggedFps !== targetFps) {
        console.log(`[FrameBuffer] Adaptive FPS: ${targetFps} (${description}) - Buffer: ${bufferLevel}/${this.maxSize}`);
        this.lastLoggedFps = targetFps;
    }
    
    return interval;
  }
  
  // 30fps 출력 시작
  startOutput() {
      if (this.isOutputting) return;
      
      this.isOutputting = true;
      console.log(`🎬 [FrameBuffer] Starting adaptive fps output`);
      
      let expectedTime = Date.now();

      // ✅ 적응적 출력 함수
      const adaptiveOutput = () => {
        expectedTime += this.getAdaptiveInterval();
        
        if (this.frames.length > 0) {
            const frame = this.frames.shift();
            this._writeFrame(frame);
        } else {
            console.warn(`[FrameBuffer] Underrun - waiting for frames (buffer: ${this.frames.length})`);
        }
        
        this._checkDrift(expectedTime);
        
        // 다음 실행 예약 (동적 간격)
        if (this.isOutputting) {
            this.outputTimer = setTimeout(adaptiveOutput, this.getAdaptiveInterval());
        }
      };

      this.outputTimer = setTimeout(adaptiveOutput, this.getAdaptiveInterval());
  }
  
  // 출력 중지
  stopOutput() {
      if (this.outputTimer) {
        clearTimeout(this.outputTimer);
        this.outputTimer = null;
        this.isOutputting = false;
        this.lastLoggedFps = null;
        console.log(`🛑 [FrameBuffer] Output stopped`);
      }
  }
  
  // FFmpeg에 프레임 전송
  _writeFrame(frame) {
      try {
          if (!this.ffmpegExited && 
              this.ffmpegProcess.stdio[3] && 
              !this.ffmpegProcess.stdio[3].destroyed) {
              this.ffmpegProcess.stdio[3].write(frame);
              this.stats.outputCount++;
          }
      } catch (err) {
          if (err.code !== 'EPIPE') {
              console.error(`[FrameBuffer] Write error:`, err);
          }
      }
  }
  
  // 드리프트 체크
  _checkDrift(expectedTime) {
      const drift = Date.now() - expectedTime;
      if (Math.abs(drift) > 10) {
          console.warn(`[FrameBuffer] Drift: ${drift.toFixed(1)}ms`);
      }
  }
  
  // 상태 조회
  getStatus() {
      const runtime = (Date.now() - this.stats.startTime) / 1000;
      return {
          level: `${this.frames.length}/${this.maxSize}`,
          utilization: `${(this.frames.length / this.maxSize * 100).toFixed(1)}%`,
          inputFps: runtime > 0 ? (this.stats.inputCount / runtime).toFixed(1) : '0',
          outputFps: runtime > 0 ? (this.stats.outputCount / runtime).toFixed(1) : '0',
          dropRate: this.stats.inputCount > 0 ? 
              `${(this.stats.droppedCount / this.stats.inputCount * 100).toFixed(1)}%` : '0%'
      };
  }
  
  // FFmpeg 종료 알림
  notifyFFmpegExit() {
      this.ffmpegExited = true;
      this.stopOutput();
  }
  
  // 정리
  cleanup() {
      this.stopOutput();
      this.frames = [];
  }
}

module.exports = FrameBuffer;
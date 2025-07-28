// --- 의존성 require ---
const WebSocket = require('ws'); 

/**
 * WebRTC 시그널링 관리 클래스
 * @class WebRTCManager
 * @author joon hyeok
 * @date 2025-07-25
 */
class WebRTCManager {
  constructor() {
    this.socket = null;             // 클라이언트 소켓
    this.videoServerSocket = null;  // 비디오 서버 웹소켓
    this.audioServerSocket = null;  // 오디오 서버 웹소켓
    this.sessionId = null;          // 담당 세션 아이디
    this.isInitialized = false;     // 초기화 여부
    this.connectedServers = new Set(); // 연결 완료된 서버 추적
  }

  /**
   * WebRTC 시그널링 매니저 초기화
   * @param {Object} socket - 클라이언트 Socket.IO 소켓
   * @param {string} sessionId - 세션 ID
   * @param {Object} videoServerSocket - 비디오 서버 WebSocket 연결
   * @param {Object} audioServerSocket - 오디오 서버 WebSocket 연결
   * @returns {Promise<boolean>} 초기화 성공 여부
   * @throws {Error} 초기화에 실패한 경우
   */
  async initialize(socket, sessionId, videoServerSocket, audioServerSocket) {
    try {
      this.socket = socket;
      this.sessionId = sessionId;
      this.videoServerSocket = videoServerSocket;
      this.audioServerSocket = audioServerSocket;
      this.isInitialized = true;
      
      console.log('✅ WebRTC 시그널링 매니저 초기화 완료');
      console.log(`담당 세션 정보: ${sessionId}`);
      
      return true;
    } catch (error) {
      console.error('❌ WebRTC 시그널링 매니저 초기화 실패:', error);
      throw error;
    }
  }

  /**
   * 클라이언트로부터 offer 처리 및 GPU 서버로 전달
   * @param {Object} offer - RTCSessionDescription offer
   */
  handleClientOffer(offer, serverType) {
    try {
      console.log('📥 클라이언트 offer 수신:', offer);
      console.log('📥 현재 sessionId:', this.sessionId);

      const message = {
        type: 'webrtc_offer',
        sessionId: this.sessionId,
        offer: offer,
      };
      
      console.log('📥 전송할 메시지:', message);
      
      // GPU 서버로 전송 -> 해당하는 서버에만 보내기
      this.sendToGpuServers(message, serverType);
      
    } catch (error) {
      console.error('❌ 클라이언트 offer 처리 실패:', error);
    }
  }

  /**
   * 클라이언트로부터 ICE candidate 처리 및 GPU 서버로 전달
   * @param {Object} candidate - RTCIceCandidate
   */
  handleClientIceCandidate(candidate, serverType) {
    try {
      console.log('🧊 클라이언트 ICE candidate 수신:', candidate);

      const message = {
        type: 'ice_candidate',
        sessionId: this.sessionId,
        candidate: candidate,
      };
      
      // GPU 서버로 전송 -> 해당하는 서버에만 보내기
      this.sendToGpuServers(message, serverType);
      
    } catch (error) {
      console.error('❌ 클라이언트 ICE candidate 처리 실패:', error);
    }
  }

  /**
   * GPU 서버로 메시지 전송
   * @param {Object} message - 전송할 메시지
   * @param {string} serverType - 서버 타입 ("video" | "audio")
   */
  sendToGpuServers(message, serverType) {
    let serverSocket = null;

    // serverType에 따른 분기
    if(serverType === "video"){
      serverSocket = this.videoServerSocket;
    }else if(serverType === "audio"){
      serverSocket = this.audioServerSocket;
    }

    // 서버 소켓에 메세지 전송
    if (serverSocket && serverSocket.readyState === WebSocket.OPEN) {
      try {
        const messageStr = JSON.stringify(message);
        serverSocket.send(messageStr);
        console.log(`✅ ${serverType} 서버로 메시지 전송:`, message.type);
      } catch (error) {
        console.error(`❌ ${serverType} 메시지 전송 실패:`, error);
      }
    } else {
      console.log(`❌ ${serverType} 서버 연결 안됨`);
    }
  }

  /**
   * GPU 서버로부터 메시지 수신 및 클라이언트로 전달
   * @param {Object} message - GPU 서버로부터 받은 메시지
   * @param {string} serverType - 서버 타입 ("video" | "audio")
   */
  handleGpuServerMessage(message, serverType) {
    try {
      console.log(`📨 ${serverType} 메시지 수신:`, message);
      
      // 세션 ID 확인
      if (message.sessionId !== this.sessionId) {
        console.warn('⚠️ 다른 세션의 메시지 무시:', message.sessionId);
        return;
      }
      
      // 메시지 타입에 따른 처리
      switch (message.type) {
          
        // answer 수신 -> 클라이언트에 전달
        case 'webrtc_answer':
          this.socket.emit('webrtc_answer', {
            answer: message.answer,
            serverType: serverType,
          });
          console.log(`📤 ${serverType} 서버의 answer를 클라이언트로 전달`);
          break;
          
        // ice candidate 수신 -> 클라이언트에 전달
        case 'ice_candidate':
          this.socket.emit('ice_candidate', {
            candidate: message.candidate,
            serverType: serverType,
          });
          console.log(`🧊 📤 ${serverType} 서버의 ICE candidate를 클라이언트로 전달`);
          break;

        // WebRTC 연결 완료 메세지 수신 -> 클라이언트에 전달
        case 'webrtc_connected':
          // 연결 완료된 서버 추가
          this.connectedServers.add(serverType);
          console.log(`✅ ${serverType} 서버 WebRTC 연결 완료 (${this.connectedServers.size}/2)`);
          
          // 모든 서버 연결 완료 시에만 클라이언트에 이벤트 발생
          if (this.connectedServers.size >= 2) {
            console.log('🎉 모든 서버와의 WebRTC 연결 완료!');
            this.socket.emit('webrtc_connected', {
              sessionId: this.sessionId,
              message: '모든 서버와의 WebRTC 연결이 완료되었습니다.'
            });

            // 시그널링 완료 후 웹소켓 연결 해제
            setTimeout(() => {
              console.log('�� 시그널링 완료 - 웹소켓 연결 해제');
              this.disconnectSignalingServer();
            }, 1000); // 1초 후 연결 해제 (클라이언트가 메시지를 받을 시간 확보)
          }
          break;
          
        default:
          console.log('❌ 알 수 없는 GPU 서버의 메시지 타입:', message.type);
      }
      
    } catch (error) {
      console.error(`❌ ${serverType} 메시지 처리 실패:`, error);
      this.socket.emit('signaling_error', {
        error: `${serverType} 메시지 처리 중 오류가 발생했습니다.`,
        sessionId: this.sessionId
      });
    }
  }


  /**
   * 클라이언트 소켓과 GPU 서버 이벤트리스너 등록
   */
  webRTCEventHandler() {
    // 1. socket이 offer 수신
    this.socket.on('webrtc_offer', (data) => {
      console.log('�� 클라이언트 offer 수신');

      // GPU Server에 offer 전달
      this.handleClientOffer(data.offer, data.serverType);
    });
    

    // 2. serverSocket이 answer 수신
    this.videoServerSocket.on('message', (data) => {
      console.log('📨 video 서버로부터 메시지 수신');
      
      try {
        const message = JSON.parse(data.toString());

        // this.socket에 메세지 전달
        this.handleGpuServerMessage(message, "video");
      } catch (error) {
        console.error('❌ video 서버의 메시지 파싱 실패:', error);
      }
    });

    this.audioServerSocket.on('message', (data) => {
      console.log('📨 audio 서버로부터 메시지 수신');
      
      try {
        const message = JSON.parse(data.toString());

        // this.socket에 메세지 전달
        this.handleGpuServerMessage(message, "audio");
      } catch (error) {
        console.error('❌ audio 서버의 메시지 파싱 실패:', error);
      }
    });

    // 3. socket이 ice candidate 수신
    this.socket.on('ice_candidate', (data) => {
      console.log('🧊 클라이언트 ICE candidate 수신');

      // GPU 서버에 ice candidate 전달
      this.handleClientIceCandidate(data.candidate, data.serverType);
    });
    
    

    // 4. WebRTC 연결 완료 이벤트
    this.socket.on('webrtc_connected', (data) => {
      console.log('🔗 클라이언트 WebRTC 연결 완료 수신');
      
      // GPU 서버로 연결 완료 메시지 전달
      this.sendToGpuServers({
        type: 'webrtc_connected',
        sessionId: this.sessionId,
        message: data.message
      }, "video");
      
      this.sendToGpuServers({
        type: 'webrtc_connected',
        sessionId: this.sessionId,
        message: data.message
      }, "audio");
    });
  }


  /**
   * 시그널링 서버 연결 해제
   */
  disconnectSignalingServer() {
    try {
      console.log('🔌 시그널링 서버 연결 해제 시작');
      
      // 잠시 후 실제 연결 해제
      setTimeout(() => {
        // 클라이언트 소켓 연결 해제
        if (this.socket) {
          this.socket.disconnect();
          console.log('✅ 클라이언트 시그널링 연결 해제 완료');
        }
        
        // GPU 서버 연결 해제
        if (this.videoServerSocket) {
          this.videoServerSocket.close();
          console.log('✅ video 서버 연결 해제 완료');
        }

        if (this.audioServerSocket) {
          this.audioServerSocket.close();
          console.log('✅ audio 서버 연결 해제 완료');
        }
        
        // 리소스 정리
        this.cleanup();
        
      }, 500);
      
    } catch (error) {
      console.error('❌ 시그널링 서버 연결 해제 중 에러:', error);
    }
  }

  /**
   * 연결 정리 및 리소스 해제
   */
  cleanup() {
    try {
      console.log('�� WebRTC 시그널링 매니저 정리 시작');

      // 이벤트 리스너 제거
      if (this.socket) {
        this.socket.removeAllListeners('webrtc_offer');
        this.socket.removeAllListeners('ice_candidate');
        this.socket.removeAllListeners('webrtc_connected');
        console.log('✅ 소켓 이벤트 리스너 제거 완료');
      }
      
      // GPU 서버 소켓 리스너 제거
      if (this.videoServerSocket) {
        this.videoServerSocket.removeAllListeners('message');
        console.log('✅ video 소켓 이벤트 리스너 제거 완료');
      }

      if (this.audioServerSocket) {
        this.audioServerSocket.removeAllListeners('message');
        console.log('✅ audio 소켓 이벤트 리스너 제거 완료');
      }
      
      // 변수 초기화
      this.socket = null;
      this.videoServerSocket = null;
      this.audioServerSocket = null;
      this.sessionId = null;
      this.isInitialized = false;
      this.connectedServers.clear();
      
      console.log('✅ WebRTC 시그널링 매니저 정리 완료');
    } catch (error) {
      console.error('❌ WebRTC 시그널링 매니저 정리 중 에러:', error);
    }
  }
}

module.exports = WebRTCManager;
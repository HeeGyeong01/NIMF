const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws'); // 추가

class WebRTCManager {
  constructor() {
    this.socket = null;           // 클라이언트 소켓
    this.fastApiSocket = null;    // FastAPI 웹소켓
    this.sessionId = null;
    this.isInitialized = false;
  }

  /**
   * WebRTC 시그널링 매니저 초기화
   * @param {Object} socket - 클라이언트 Socket.IO 소켓
   * @param {string} sessionId - 세션 ID
   * @param {Object} fastApiSocket - FastAPI WebSocket 연결
   */
  async initialize(socket, sessionId, fastApiSocket) {
    try {
      this.socket = socket;
      this.sessionId = sessionId;
      this.fastApiSocket = fastApiSocket;
      this.isInitialized = true;
      
      console.log('✅ WebRTC 시그널링 매니저 초기화 완료');
      console.log(`�� 세션 정보: ${sessionId}`);
      
      return true;
    } catch (error) {
      console.error('❌ WebRTC 시그널링 매니저 초기화 실패:', error);
      throw error;
    }
  }

  /**
   * 클라이언트로부터 offer 처리 및 FastAPI로 전달
   * @param {Object} offer - RTCSessionDescription offer
   */
  handleClientOffer(offer) {
    try {
      console.log('📥 클라이언트 offer 수신:', offer);
      
      const message = {
        type: 'webrtc_offer',
        sessionId: this.sessionId,
        offer: offer,
      };
      
      // fastAPI 서버로 전송 
      this.sendToFastApi(message);
      
    } catch (error) {
      console.error('❌ 클라이언트 offer 처리 실패:', error);
    }
  }

  /**
   * 클라이언트로부터 ICE candidate 처리 및 FastAPI로 전달
   * @param {Object} candidate - RTCIceCandidate
   */
  handleClientIceCandidate(candidate) {
    try {
      console.log('🧊 클라이언트 ICE candidate 수신:', candidate);
      
      const message = {
        type: 'ice_candidate',
        sessionId: this.sessionId,
        candidate: candidate,
      };
      
      // fastAPI 서버로 전송 
      this.sendToFastApi(message);
      
    } catch (error) {
      console.error('❌ 클라이언트 ICE candidate 처리 실패:', error);
    }
  }

  /**
   * FastAPI 서버로 메시지 전송
   * @param {Object} message - 전송할 메시지
   */
  sendToFastApi(message) {
    if (this.fastApiSocket && this.fastApiSocket.readyState === WebSocket.OPEN) {
      try {
        const messageStr = JSON.stringify(message);
        this.fastApiSocket.send(messageStr);
        console.log('�� FastAPI 서버로 메시지 전송:', message.type);
      } catch (error) {
        console.error('❌ FastAPI 메시지 전송 실패:', error);
      }
    } else {
      console.log('❌ FastAPI 서버 연결 안됨');
    }
  }

  /**
   * FastAPI로부터 메시지 수신 및 클라이언트로 전달
   * @param {string} data - FastAPI로부터 받은 메시지
   */
  handleFastApiMessage(message) {
    try {
      console.log('📨 FastAPI 메시지 수신:', message);
      
      // 세션 ID 확인
      if (message.sessionId !== this.sessionId) {
        console.warn('⚠️ 다른 세션의 메시지 무시:', message.sessionId);
        return;
      }
      
      // 메시지 타입에 따른 처리
      switch (message.type) {
          
        case 'webrtc_answer':
          this.socket.emit('webrtc_answer', {
            answer: message.answer
          });
          console.log('📤 FastAPI answer를 클라이언트로 전달');
          break;
          
        case 'ice_candidate':
          this.socket.emit('ice_candidate', {
            candidate: message.candidate
          });
          console.log('🧊 FastAPI ICE candidate를 클라이언트로 전달');
          break;

        case 'webrtc_connected':
          console.log('🔗 WebRTC 연결 완료! 시그널링 서버 연결 해제');
          this.socket.emit('webrtc_connected', {
            sessionId: this.sessionId,
            message: 'WebRTC 연결이 완료되었습니다.'
          });
          
          // 잠시 후 연결 해제
          setTimeout(() => {
            this.disconnectSignalingServer();
          }, 1000);
          break;
          
        default:
          console.log('�� 알 수 없는 FastAPI 메시지 타입:', message.type);
          // 알 수 없는 메시지도 클라이언트로 전달
          this.socket.emit('fastapi_message', {
            data: message,
            sessionId: this.sessionId
          });
      }
      
    } catch (error) {
      console.error('❌ FastAPI 메시지 처리 실패:', error);
      this.socket.emit('signaling_error', {
        error: 'FastAPI 메시지 처리 중 오류가 발생했습니다.',
        sessionId: this.sessionId
      });
    }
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
        
        // FastAPI 연결 해제
        if (this.fastApiSocket) {
          this.fastApiSocket.close();
          console.log('✅ FastAPI 연결 해제 완료');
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
      
      // 변수 초기화
      this.socket = null;
      this.fastApiSocket = null;
      this.sessionId = null;
      this.isInitialized = false;
      
      console.log('✅ WebRTC 시그널링 매니저 정리 완료');
    } catch (error) {
      console.error('❌ WebRTC 시그널링 매니저 정리 중 에러:', error);
    }
  }
}

module.exports = WebRTCManager;
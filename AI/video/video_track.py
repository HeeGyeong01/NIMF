"""
비디오 에코 트랙 처리 모듈
@module video_track
@author joon hyeok
@date 2025-07-29
@description 클라이언트로부터 받은 비디오 트랙을 처리하고 에코 형태로 다시 전송하는 MediaStreamTrack 구현체입니다.
"""

from aiortc.contrib.media import MediaStreamTrack
from time import time

class VideoEchoTrack(MediaStreamTrack):
    """
    비디오 에코 트랙 클래스
    
    클라이언트로부터 받은 비디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "video"
    
    def __init__(self, track):
        """
        VideoEchoTrack 초기화
        
        @param {MediaStreamTrack} track - 원본 비디오 트랙
        """
        super().__init__()
        self.track = track
    
    async def recv(self):
        """
        비디오 프레임을 수신하고 처리합니다.
        
        @returns {VideoFrame} 처리된 비디오 프레임
        """
        frame = await self.track.recv()

        # timestamp 확인
        print(frame.pts)
        # time.sleep(3)  # 3초 딜레이
        return frame
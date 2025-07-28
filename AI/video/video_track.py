# 비디오 트랙 생성 (클라이언트에게 전송할 용도)
from aiortc.contrib.media import MediaStreamTrack

class VideoEchoTrack(MediaStreamTrack):
    kind = "video"
    
    def __init__(self, track):
        super().__init__()
        self.track = track
    
    async def recv(self):
        frame = await self.track.recv()
        return frame
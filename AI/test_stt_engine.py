"""
sherpa-onnx 스트리밍 음성 인식 테스트 스크립트
@description 마이크에서 실시간 음성을 받아 인식하는 테스트 프로그램입니다.
"""

import asyncio
import numpy as np
import pyaudio
import wave
from ai_audio.stt_engine import StreamingSpeechRecognizer

class MicrophoneStreamer:
    """
    마이크에서 실시간 오디오를 스트리밍하는 클래스
    """
    
    def __init__(self, sample_rate=16000, chunk_size=1024):
        """
        마이크 스트리머 초기화
        
        @param {int} sample_rate - 샘플링 레이트 (기본값: 16000)
        @param {int} chunk_size - 청크 크기 (기본값: 1024)
        """
        self.sample_rate = sample_rate
        self.chunk_size = chunk_size
        self.audio = pyaudio.PyAudio()
        self.stream = None
        self.is_recording = False
    
    def start_streaming(self):
        """
        마이크 스트리밍을 시작합니다.
        """
        self.stream = self.audio.open(
            format=pyaudio.paInt16,
            channels=1,
            rate=self.sample_rate,
            input=True,
            frames_per_buffer=self.chunk_size,
            stream_callback=self._audio_callback
        )
        self.is_recording = True
        self.stream.start_stream()
        print("마이크 스트리밍이 시작되었습니다. 말씀해주세요...")
    
    def stop_streaming(self):
        """
        마이크 스트리밍을 중지합니다.
        """
        if self.stream:
            self.is_recording = False
            self.stream.stop_stream()
            self.stream.close()
        if self.audio:
            self.audio.terminate()
        print("마이크 스트리밍이 중지되었습니다.")
    
    def _audio_callback(self, in_data, frame_count, time_info, status):
        """
        오디오 콜백 함수
        """
        if self.is_recording and hasattr(self, 'recognizer'):
            # 오디오 데이터를 numpy 배열로 변환
            audio_data = np.frombuffer(in_data, dtype=np.int16)
            
            # float32로 정규화
            audio_float = audio_data.astype(np.float32) / 32767.0
            
            # 음성 인식 처리
            self.recognizer.process_audio_chunk(audio_float)
        
        return (in_data, pyaudio.paContinue)
    
    def set_recognizer(self, recognizer):
        """
        음성 인식기를 설정합니다.
        
        @param {StreamingSpeechRecognizer} recognizer - 음성 인식기
        """
        self.recognizer = recognizer

async def test_speech_recognition():
    """
    음성 인식 테스트 함수
    """
    print("sherpa-onnx 스트리밍 음성 인식 테스트")
    print("=" * 50)
    
    # 음성 인식 결과를 저장할 리스트
    recognition_results = []
    
    def on_recognition_result(text: str):
        """완료된 세그먼트 결과 콜백"""
        if text.strip():
            segment_num = len(recognition_results) + 1
            recognition_results.append(text)
            print(f"🎤 세그먼트 {segment_num}: {text}")
    

    
    # 음성 인식기 생성
    print("음성 인식기를 초기화하는 중...")
    recognizer = StreamingSpeechRecognizer(on_result=on_recognition_result)
    
    # 모델이 없으면 에러 메시지
    if recognizer.recognizer is None:
        print("음성 인식기 초기화에 실패했습니다.")
        print("models 디렉토리에 모델 파일들을 배치해주세요.")
        return
    
    # 마이크 스트리머 생성
    streamer = MicrophoneStreamer()
    streamer.set_recognizer(recognizer)
    
    try:
        # 음성 인식 시작
        recognizer.start_recognition()
        
        # 마이크 스트리밍 시작
        streamer.start_streaming()
        
        print("\n음성 인식이 시작되었습니다!")
        print("마이크에 말씀하시면 세그먼트별로 인식됩니다.")
        print("1-2초 정도 말을 멈추면 세그먼트가 완료됩니다.")
        print("종료하려면 Ctrl+C를 누르세요.")
        print("-" * 50)
        
        # 무한 대기
        while True:
            await asyncio.sleep(1)
            
    except KeyboardInterrupt:
        print("\n\n음성 인식을 중지합니다...")
        
    finally:
        # 정리
        streamer.stop_streaming()
        recognizer.stop_recognition()
        
        # 최종 결과 출력
        final_result = recognizer.get_final_result()
        if final_result:
            print(f"\n🎯 최종 인식 결과: {final_result}")
        
        print(f"\n📝 전체 인식 결과 ({len(recognition_results)}개):")
        for i, result in enumerate(recognition_results, 1):
            print(f"  {i}. {result}")
        
        print("\n테스트가 완료되었습니다.")

# def test_with_audio_file(audio_file_path: str):
#     """
#     오디오 파일로 음성 인식을 테스트합니다.
    
#     @param {str} audio_file_path - 오디오 파일 경로
#     """
#     print(f"오디오 파일로 테스트: {audio_file_path}")
#     print("=" * 50)
    
#     recognition_results = []
    
#     def on_recognition_result(text: str):
#         if text.strip():
#             recognition_results.append(text)
#             print(f"🎤 인식 결과: {text}")
    
#     # 음성 인식기 생성
#     recognizer = StreamingSpeechRecognizer(on_result=on_recognition_result)
    
#     if recognizer.recognizer is None:
#         print("음성 인식기 초기화에 실패했습니다.")
#         print("models 디렉토리에 모델 파일들을 배치해주세요.")
#         return
    
#     try:
#         # 오디오 파일 읽기
#         import soundfile as sf
#         audio_data, sample_rate = sf.read(audio_file_path)
        
#         # 샘플링 레이트 변환 (필요한 경우)
#         if sample_rate != 16000:
#             print(f"샘플링 레이트 변환: {sample_rate} -> 16000")
#             # 여기서 리샘플링 로직을 추가할 수 있습니다.
        
#         # 음성 인식 시작
#         recognizer.start_recognition()
        
#         # 오디오 데이터를 청크 단위로 처리
#         chunk_size = 1024
#         for i in range(0, len(audio_data), chunk_size):
#             chunk = audio_data[i:i+chunk_size]
#             recognizer.process_audio_chunk(chunk)
        
#         # 음성 인식 중지
#         recognizer.stop_recognition()
        
#         # 최종 결과
#         final_result = recognizer.get_final_result()
#         if final_result:
#             print(f"\n🎯 최종 인식 결과: {final_result}")
        
#         print(f"\n📝 전체 인식 결과 ({len(recognition_results)}개):")
#         for i, result in enumerate(recognition_results, 1):
#             print(f"  {i}. {result}")
            
#     except Exception as e:
#         print(f"오디오 파일 처리 중 오류: {e}")

async def main():
    """
    메인 함수
    """
    print("sherpa-onnx 음성 인식 테스트")
    print("=" * 50)

    await test_speech_recognition()
    
    # while True:
    #     print("\n테스트 방법을 선택하세요:")
    #     print("1. 마이크 실시간 테스트")
    #     print("2. 오디오 파일 테스트")
    #     print("3. 종료")
        
    #     choice = input("\n선택 (1-3): ").strip()
        
    #     if choice == "1":
    #         await test_speech_recognition()
    #     elif choice == "2":
    #         audio_file = input("오디오 파일 경로를 입력하세요: ").strip()
    #         if audio_file:
    #             test_with_audio_file(audio_file)
    #         else:
    #             print("파일 경로를 입력해주세요.")
    #     elif choice == "3":
    #         print("테스트를 종료합니다.")
    #         break
    #     else:
    #         print("잘못된 선택입니다. 다시 선택해주세요.")

if __name__ == "__main__":
    asyncio.run(main()) 
"""
스트리밍 음성 인식 모듈
@module stt_engine
@author heegyeong
@date 2025-08-05
@description sherpa-onnx를 사용한 실시간 음성 인식 기능을 제공합니다.
"""

import os
import numpy as np
from typing import Optional, Callable
import sherpa_onnx

class StreamingSpeechRecognizer:
    """
    sherpa-onnx를 사용한 스트리밍 음성 인식기
    """
    
    def __init__(self, 
                 model_config: dict = None,
                 on_result: Optional[Callable[[str], None]] = None):
        """
        스트리밍 음성 인식기 초기화
        
        @param {dict} model_config - 모델 설정 (None이면 기본 한국어 모델 사용)
        @param {Callable} on_result - 인식 결과 콜백 함수
        """
        self.on_result = on_result
        self.recognizer = None
        self.stream = None
        self.is_running = False
        self.segment = 0
        
        # 기본 한국어 모델 설정
        if model_config is None:
            model_config = self._get_default_korean_config()
        
        self.model_config = model_config
        self._initialize_recognizer()
    
    def _get_default_korean_config(self) -> dict:
        """
        기본 한국어 모델 설정을 반환합니다.
        ㅣ
        @returns {dict} 모델 설정
        """
        # 모델 파일들이 저장될 디렉토리
        model_dir = os.path.join(os.path.dirname(__file__), "sherpa_onnx_model")
        
        return {
            "tokens": os.path.join(model_dir, "tokens.txt"),
            "encoder": os.path.join(model_dir, "encoder-epoch-99-avg-1.onnx"),
            "decoder": os.path.join(model_dir, "decoder-epoch-99-avg-1.onnx"),
            "joiner": os.path.join(model_dir, "joiner-epoch-99-avg-1.onnx"),
            "num_threads": 1,
            "provider": "cpu",
            "debug": False,
            # "sample_rate": 16000,
            "sample_rate": 48000,
            "feature_dim": 80,
            "decoding_method": "modified_beam_search",  # greedy_search -> modified_beam_search
            "enable_endpoint_detection": True,
            "rule1_min_trailing_silence": 1.0,  # “뒤에 붙은 무음 길이(초)”를 기준으로 끊음
            "rule2_min_trailing_silence": 1.5,  
            "rule3_min_utterance_length": 5,    # 5 초 이상 연속해서 음성이 들어오면 뒤에 침묵이 없더라도 한 번 구간을 끊음
        }
    
    def _initialize_recognizer(self):
        """
        sherpa-onnx 인식기를 초기화합니다.
        """
        try:
            # 모델 파일들이 존재하는지 확인
            if not self._check_model_files():
                print("모델 파일이 없습니다. models 디렉토리에 모델 파일들을 배치해주세요.")
                return
            
            # sherpa-onnx OnlineRecognizer 생성
            self.recognizer = sherpa_onnx.OnlineRecognizer.from_transducer(
                tokens=self.model_config["tokens"],
                encoder=self.model_config["encoder"],
                decoder=self.model_config["decoder"],
                joiner=self.model_config["joiner"],
                num_threads=self.model_config["num_threads"],
                sample_rate=self.model_config["sample_rate"],
                feature_dim=self.model_config["feature_dim"],
                decoding_method=self.model_config["decoding_method"],
                enable_endpoint_detection=self.model_config["enable_endpoint_detection"],
                rule1_min_trailing_silence=self.model_config["rule1_min_trailing_silence"],
                rule2_min_trailing_silence=self.model_config["rule2_min_trailing_silence"],
                rule3_min_utterance_length=self.model_config["rule3_min_utterance_length"],
                provider=self.model_config["provider"],
            )
            print("음성 인식기가 성공적으로 초기화되었습니다.")
            
        except Exception as e:
            print(f"음성 인식기 초기화 실패: {e}")
            self.recognizer = None
    
    def _check_model_files(self) -> bool:
        """
        필요한 모델 파일들이 존재하는지 확인합니다.
        
        @returns {bool} 모든 파일이 존재하면 True
        """
        required_files = [
            self.model_config["tokens"],
            self.model_config["encoder"],
            self.model_config["decoder"],
            self.model_config["joiner"]
        ]
        
        for file_path in required_files:
            if not os.path.exists(file_path):
                print(f"모델 파일이 없습니다: {file_path}")
                return False
        
        return True
    
    def start_recognition(self):
        """
        음성 인식을 시작합니다.
        """
        if self.recognizer is None:
            print("인식기가 초기화되지 않았습니다.")
            return
        
        # 새로운 스트림 생성
        self.stream = self.recognizer.create_stream()
        self.is_running = True
        self.segment = 0
        print("음성 인식이 시작되었습니다.")
    
    def stop_recognition(self):
        """
        음성 인식을 중지합니다.
        """
        if not self.is_running or self.stream is None:
            return
        
        # 마지막 처리를 위한 tail padding 추가
        tail_padding = np.zeros(int(self.model_config["sample_rate"] * 0.3)).astype(np.float32)
        self.stream.accept_waveform(
            sample_rate=self.model_config["sample_rate"], 
            waveform=tail_padding
        )
        self.stream.input_finished()
        
        # 마지막 결과 처리
        while self.recognizer.is_ready(self.stream):
            self.recognizer.decode_streams([self.stream])
            result = self.recognizer.get_result(self.stream)
            if result and self.on_result:
                self.on_result(result)
        
        self.is_running = False
        self.stream = None
        print("음성 인식이 중지되었습니다.")
    
    def process_audio_chunk(self, audio_data: np.ndarray):
        """
        오디오 청크를 처리하여 음성을 인식합니다.
        
        @param {np.ndarray} audio_data - 오디오 데이터 (16kHz, float32)
        """
        if not self.is_running or self.stream is None or self.recognizer is None:
            return
        
        try:
            # 오디오 데이터를 float32로 변환 (필요한 경우)
            if audio_data.dtype != np.float32:
                audio_data = audio_data.astype(np.float32)
            
            # sherpa-onnx로 음성 인식
            self.stream.accept_waveform(
                sample_rate=self.model_config["sample_rate"],
                waveform=audio_data
            )
            
            # 인식 결과 확인
            while self.recognizer.is_ready(self.stream):
                self.recognizer.decode_streams([self.stream])
                result = self.recognizer.get_result(self.stream)
                
                if result and self.on_result:
                    self.on_result(result)
                
                # 엔드포인트 감지 - 스트림 리셋하지 않음
                if self.recognizer.is_endpoint(self.stream):
                    # self.recognizer.reset(self.stream)  # 주석 처리
                    self.segment += 1
                    
        except Exception as e:
            print(f"음성 인식 처리 중 오류: {e}")
    
    def get_final_result(self) -> str:
        """
        최종 인식 결과를 반환합니다.
        
        @returns {str} 최종 인식 결과
        """
        if self.recognizer is None or self.stream is None:
            return ""
        
        try:
            return self.recognizer.get_result(self.stream)
        except Exception as e:
            print(f"최종 결과 가져오기 실패: {e}")
            return ""

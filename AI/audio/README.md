# sherpa-onnx 스트리밍 음성 인식

이 프로젝트는 sherpa-onnx를 사용하여 실시간 스트리밍 음성 인식을 구현한 Python 애플리케이션입니다.

## 기능

- 🔄 실시간 스트리밍 음성 인식
- 🎤 마이크 입력 지원
- 📁 오디오 파일 처리 지원
- 🌏 한국어/영어 모델 지원
- ⚡ 빠른 로컬 처리 (API 불필요)

## 설치

### 1. 의존성 설치

```bash
pip install -r requirements.txt
```

### 2. 모델 파일 배치

`sherpa-onnx` 모델 파일들을 `sherpa-onnx-model/` 디렉토리에 배치하세요:

```
sherpa-onnx-model/
├── tokens.txt
├── encoder-epoch-99-avg-1.onnx
├── decoder-epoch-99-avg-1.onnx
└── joiner-epoch-99-avg-1.onnx
```

**참고**: 이미 모델 파일들이 `sherpa-onnx-model/` 디렉토리에 준비되어 있습니다.

## 사용법

### 1. 기본 사용법

```python
from modules.speech_recognition import StreamingSpeechRecognizer

# 음성 인식기 생성
def on_result(text):
    print(f"인식 결과: {text}")

recognizer = StreamingSpeechRecognizer(on_result=on_result)

# 음성 인식 시작
recognizer.start_recognition()

# 오디오 데이터 처리
audio_data = ...  # numpy 배열 (float32, 16kHz)
recognizer.process_audio_chunk(audio_data)

# 음성 인식 중지
recognizer.stop_recognition()
final_result = recognizer.get_final_result()
```

### 2. 마이크 실시간 테스트

```bash
python test_stt_engine.py
```

선택 메뉴에서 "1. 마이크 실시간 테스트"를 선택하면 마이크에서 실시간으로 음성을 인식할 수 있습니다.

### 3. 오디오 파일 테스트

```bash
python test_stt_engine.py
```

선택 메뉴에서 "2. 오디오 파일 테스트"를 선택하고 오디오 파일 경로를 입력하면 파일의 음성을 인식할 수 있습니다.

### 4. WebRTC와 통합

`audio_track.py`에서 WebRTC 오디오 스트림과 통합하여 사용할 수 있습니다:

```python
from audio_track import AudioEchoTrack

# WebRTC 트랙 생성
audio_track = AudioEchoTrack(original_track)

# 음성 인식 시작
audio_track.start_speech_recognition()

# 인식 결과 가져오기
results = audio_track.get_recognition_results()
```

## 모델 정보

### 지원 언어
- 한국어 (기본)
- 영어

### 모델 파일
각 모델은 다음 파일들로 구성됩니다:
- `tokens.txt`: 토큰 사전
- `encoder.onnx`: 인코더 모델
- `decoder.onnx`: 디코더 모델
- `joiner.onnx`: 조인 모델

### 모델 위치
- 한국어 모델: `sherpa-onnx-model/`

## 설정

### 모델 설정 커스터마이징

```python
model_config = {
    "tokens": "path/to/tokens.txt",
    "encoder": "path/to/encoder.onnx",
    "decoder": "path/to/decoder.onnx",
    "joiner": "path/to/joiner.onnx",
    "num_threads": 4,  # CPU 스레드 수
    "provider": "cpu",  # 또는 "cuda" (GPU 사용 시)
    "debug": False,
    "model_type": "transducer",
    "sample_rate": 16000,
    "feature_dim": 80,
}

recognizer = StreamingSpeechRecognizer(model_config=model_config)
```

## 성능 최적화

### CPU 사용량 최적화
- `num_threads` 설정을 조정하여 CPU 사용량을 제어할 수 있습니다.
- 기본값은 1이며, 시스템 사양에 따라 증가시킬 수 있습니다.

### GPU 가속 (선택사항)
- CUDA가 설치된 환경에서 `provider="cuda"`로 설정하여 GPU 가속을 사용할 수 있습니다.

## 문제 해결

### 1. 모델 파일이 없음
- `sherpa-onnx-model/` 디렉토리에 필요한 모델 파일들이 있는지 확인하세요.
- 모델 파일들은 sherpa-onnx 공식 저장소에서 다운로드할 수 있습니다.

### 2. 음성 인식이 작동하지 않음
- 모델 파일이 올바른 위치에 있는지 확인하세요.
- 오디오 데이터가 16kHz 샘플링 레이트인지 확인하세요.
- 오디오 데이터가 float32 형식인지 확인하세요.

### 3. 마이크 인식 문제
- 마이크 권한을 확인하세요.
- 시스템 오디오 설정을 확인하세요.
- PyAudio 설치에 문제가 있을 수 있습니다.


## 욕설 데이터
- data/curse_words_severity.json
- 상: 가족·성기 모욕, 강도 높은 비하 및 인신공격
- 중: 인신공격 및 경멸적 표현, 모욕적, 강도 있는 비하
- 하: 경미하거나 약한 욕설, 경멸 표현, 비교적 가벼운 비하



## 라이선스

이 프로젝트는 sherpa-onnx의 라이선스를 따릅니다. 자세한 내용은 [sherpa-onnx GitHub](https://github.com/k2-fsa/sherpa-onnx)를 참조하세요.

## 참고 자료

- [sherpa-onnx GitHub](https://github.com/k2-fsa/sherpa-onnx)
- [sherpa-onnx FastAPI 예제](https://github.com/ruzhila/voiceapi)
- [sherpa-onnx Python API](https://github.com/k2-fsa/sherpa-onnx/blob/master/python-api-examples/streaming_server.py)
- [WebRTC Python](https://github.com/aiortc/aiortc) 
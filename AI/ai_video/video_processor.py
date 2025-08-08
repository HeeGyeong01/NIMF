"""
비디오 프레임 처리 모듈
@module video_processor
@author joon hyeok
@date 2025-01-08
@description 비디오 프레임을 처리하는 VideoProcessor 클래스입니다.
"""

import asyncio
import numpy as np
import cv2
import json
from time import time
from datetime import datetime
from typing import List, Dict, Optional, Callable
from aiortc import MediaStreamTrack
from av import VideoFrame

from .object_detector import (
    YOLODetector, 
    DetectionFilter, 
    DetectionVisualizer, 
    DetectionResult
)
from config import config

# 전역 YOLO 모델 인스턴스 (서버 시작 시 한 번만 로드)
_global_yolo_detector = None
_global_model_path = None

def initialize_global_yolo_model():
    """
    전역 YOLO 모델을 초기화합니다.
    서버 시작 시 한 번만 호출되어야 합니다.
    
    @param {str} model_path - YOLO 모델 경로
    @returns {bool} 초기화 성공 여부
    """
    global _global_yolo_detector, _global_model_path
    
    # 모델 경로 설정에서 가져옴
    model_path = config.get_yolo_model_path()
    
    try:
        print(f"🔧 전역 YOLO 모델 초기화 시작: {model_path}")
        _global_yolo_detector = YOLODetector(model_path=model_path, confidence_threshold=config.OBJECT_DETECTION_CONFIDENCE)
        
        if _global_yolo_detector.initialize():
            _global_model_path = model_path
            print(f"✅ 전역 YOLO 모델 초기화 완료: {model_path}")
            return True
        else:
            print("❌ 전역 YOLO 모델 초기화 실패")
            _global_yolo_detector = None
            return False
            
    except Exception as e:
        print(f"❌ 전역 YOLO 모델 초기화 중 오류: {e}")
        _global_yolo_detector = None
        return False

def get_global_yolo_detector():
    """
    전역 YOLO 모델 인스턴스를 반환합니다.
    
    @returns {YOLODetector|None} 전역 YOLO 모델 인스턴스
    """
    return _global_yolo_detector

def is_global_yolo_initialized():
    """
    전역 YOLO 모델이 초기화되었는지 확인합니다.
    
    @returns {bool} 초기화 여부
    """
    return _global_yolo_detector is not None


class VideoProcessor:
    """
    비디오 프레임 처리 클래스
    
    비디오 프레임에 대한 다양한 처리를 수행합니다.
    """
    data_channel = None

    def __init__(self):
        """
        VideoProcessor 초기화
        
        """
        self.frame_count = 0
        self.processing_stats = {
            'total_frames': 0,
            'processed_frames': 0,
            'processing_time': 0.0,
            'detection_time': 0.0,
            'objects_detected': 0
        }
        
        # ByteTrack ID 관리
        self.max_track_id = -1  # 지금까지 본 가장 큰 track_id
        
        # 물체 감지 관련 컴포넌트
        self.enable_object_detection = True
        self.object_detector = None
        self.detection_filter = DetectionFilter()
        self.visualizer = DetectionVisualizer()
        self.current_detections: List[DetectionResult] = []
        
        # 물체 감지 콜백 함수들
        self.detection_callbacks: List[Callable[[List[DetectionResult]], None]] = []
        
        # 물체 감지 초기화
        self._initialize_object_detection()
        
        # 블러 기능 활성화 (강한 블러)
        self.visualizer.enable_object_blur(enable=True, blur_classes=None, blur_strength=25)
        print("🔒 강한 블러 기능이 활성화되었습니다. (강도: 25)")
    
    def _initialize_object_detection(self):
        """
        물체 감지 모델을 초기화합니다.
        전역 YOLO 모델을 사용합니다.
        """
        if not self.enable_object_detection:
            print("⚠️ 물체 감지가 비활성화되어 있습니다.")
            return
        
        # 전역 YOLO 모델 가져오기
        self.object_detector = get_global_yolo_detector()
        
        if self.object_detector:
            print("✅ 물체 감지 모델 초기화 완료")
            print(f"   모델 경로: {_global_model_path}")
        else:
            print("❌ 물체 감지 모델 초기화 실패")
            print("   전역 YOLO 모델이 초기화되지 않았습니다.")
    
    def process_frame(self, frame: VideoFrame) -> VideoFrame:
        """
        비디오 프레임을 처리합니다.
        
        @param {VideoFrame} frame - 처리할 비디오 프레임
        @returns {VideoFrame} 처리된 비디오 프레임
        """
        start_time = time()
        
        try:
            # 프레임을 numpy 배열로 변환
            img = frame.to_ndarray(format='bgr24')
            
            # 기본 프레임 처리 (예: 리사이즈, 필터링 등)
            processed_img = self._apply_basic_processing(img)
            
            # 처리된 이미지를 VideoFrame으로 변환
            processed_frame = VideoFrame.from_ndarray(
                processed_img, 
                format='bgr24'
            )
            
            # 원본 프레임의 메타데이터 복사
            processed_frame.pts = frame.pts
            processed_frame.time_base = frame.time_base
            
            # 통계 업데이트
            self._update_stats(time() - start_time)
            
            return processed_frame
            
        except Exception as e:
            print(f"비디오 프레임 처리 중 오류: {e}")
            return frame
    
    def _detect_objects(self, img: np.ndarray) -> List[DetectionResult]:
        """
        이미지에서 물체를 감지합니다.
        
        @param {np.ndarray} img - BGR 형식의 이미지
        @returns {List[DetectionResult]} 감지 결과
        """
        if not self.enable_object_detection:
            print("⚠️ 물체 감지가 비활성화되어 있습니다.")
            return []
        
        if not self.object_detector:
            print("❌ 물체 감지 모델이 초기화되지 않았습니다.")
            return []
        
        start_time = time()
        
        try:
            # 물체 감지 실행
            detections = self.object_detector.detect(img)
            
            # 필터링 적용
            filtered_detections = self.detection_filter.filter_detections(detections)
            
            # if self.data_channel:
            #     self.data_channel.send(filtered_detections)

            # 통계 업데이트
            detection_time = time() - start_time
            self.processing_stats['detection_time'] += detection_time
            self.processing_stats['objects_detected'] += len(filtered_detections)
            
            # 현재 감지 결과 저장
            self.current_detections = filtered_detections
            
            # 콜백 함수 실행
            if filtered_detections and self.detection_callbacks:
                for callback in self.detection_callbacks:
                    try:
                        callback(filtered_detections)
                    except Exception as e:
                        print(f"감지 콜백 실행 중 오류: {e}")
            
            # Data Channel로 감지 결과 전송
            if filtered_detections:
                try:
                    self._send_detection_results_via_data_channel(filtered_detections, detection_time)
                except Exception as e:
                    print(f"Data Channel 전송 중 오류: {e}")
            
            return filtered_detections
            
        except Exception as e:
            print(f"물체 감지 중 오류: {e}")
            return []
    
    def _send_detection_results_via_data_channel(self, detections: List[DetectionResult], processing_time: float):
        """
        감지 결과를 Data Channel로 전송합니다.
        새로운 더 큰 track_id가 나타날 때만 전송합니다.
        
        @param {List[DetectionResult]} detections - 감지 결과 목록
        @param {float} processing_time - 처리 시간
        """
        if not self.data_channel:
            return
        
        # 새로운 더 큰 track_id가 있는지 확인
        new_max_track_id = self.max_track_id
        has_new_track = False
        
        for detection in detections:
            if detection.track_id is not None and detection.track_id > self.max_track_id:
                new_max_track_id = max(new_max_track_id, detection.track_id)
                has_new_track = True
        
        # 새로운 track_id가 없으면 전송하지 않음
        if not has_new_track:
            return
        
        # max_track_id 업데이트
        self.max_track_id = new_max_track_id
        
        try:
            # 감지 결과를 JSON으로 직렬화 가능한 형태로 변환
            detection_data = []
            for detection in detections:
                # 면적 계산
                x1, y1, x2, y2 = detection.bbox
                area = (x2 - x1) * (y2 - y1)
                
                detection_info = {
                    'class_name': detection.class_name,
                    'class_id': int(detection.class_id),  # int64를 int로 변환
                    'confidence': round(float(detection.confidence), 3),  # float로 변환
                    'bbox': [int(x) for x in detection.bbox],  # 모든 값을 int로 변환
                    'center': [int(x) for x in detection.center],  # 모든 값을 int로 변환
                    'area': int(area),  # int로 변환
                    'track_id': detection.track_id,  # ByteTrack ID
                    'timestamp': datetime.now().isoformat()
                }
                detection_data.append(detection_info)
            
            # 전송할 메시지 구성
            message = {
                'type': 'object_detection',
                'timestamp': datetime.now().isoformat(),
                'detection_count': int(len(detections)),  # int로 변환
                'detections': detection_data,
                'processing_time': round(float(processing_time) * 1000, 3),  # float로 변환 후 ms 단위로 변환
                'frame_timestamp': datetime.now().isoformat()
            }
            
            # JSON으로 직렬화하여 전송
            json_message = json.dumps(message, ensure_ascii=False)
            self.data_channel.send(json_message)
            
            print(f"📨 새로운 track_id 감지! 최대 ID: {self.max_track_id}")
            print(f"   전송 시간: {message['timestamp']}")
            print(f"   감지된 물체: {[d['class_name'] for d in detection_data]}")
            
        except Exception as e:
            print(f"❌ Data Channel 전송 중 오류: {e}")
    
    def add_detection_callback(self, callback: Callable[[List[DetectionResult]], None]):
        """
        물체 감지 결과 콜백 함수를 추가합니다.
        
        @param {Callable} callback - 감지 결과를 처리할 콜백 함수
        """
        self.detection_callbacks.append(callback)
    
    def remove_detection_callback(self, callback: Callable[[List[DetectionResult]], None]):
        """
        물체 감지 결과 콜백 함수를 제거합니다.
        
        @param {Callable} callback - 제거할 콜백 함수
        """
        if callback in self.detection_callbacks:
            self.detection_callbacks.remove(callback)
    
    def set_detection_filter(self, enabled_classes: Optional[List[int]] = None, 
                           confidence_range: Optional[tuple] = None,
                           area_range: Optional[tuple] = None):
        """
        감지 필터를 설정합니다.
        
        @param {List[int]} enabled_classes - 활성화할 클래스 ID 목록
        @param {tuple} confidence_range - 신뢰도 범위 (min, max)
        @param {tuple} area_range - 면적 범위 (min, max)
        """
        if enabled_classes is not None:
            self.detection_filter.set_class_filter(enabled_classes)
        
        if confidence_range is not None:
            min_conf, max_conf = confidence_range
            self.detection_filter.set_confidence_range(min_conf, max_conf)
        
        if area_range is not None:
            min_area, max_area = area_range
            self.detection_filter.set_area_range(min_area, max_area)
    
    def get_current_detections(self) -> List[DetectionResult]:
        """
        현재 프레임의 감지 결과를 반환합니다.
        
        @returns {List[DetectionResult]} 현재 감지 결과
        """
        return self.current_detections.copy()
    
    def get_detection_stats(self) -> Dict:
        """
        물체 감지 통계를 반환합니다.
        
        @returns {Dict} 감지 통계
        """
        if not self.object_detector:
            return {}
        
        stats = self.object_detector.get_stats()
        stats.update({
            'detection_time': self.processing_stats['detection_time'],
            'objects_detected': self.processing_stats['objects_detected']
        })
        return stats
    
    def reset_detection_stats(self):
        """
        물체 감지 통계를 초기화합니다.
        """
        if self.object_detector:
            self.object_detector.reset_stats()
        
        self.processing_stats['detection_time'] = 0.0
        self.processing_stats['objects_detected'] = 0
    
    def enable_object_blur(self, enable: bool = True, blur_classes: Optional[List[int]] = None, blur_strength: int = 15):
        """
        물체 블러 기능을 설정합니다.
        
        @param {bool} enable - 블러 기능 활성화 여부
        @param {List[int]} blur_classes - 블러 적용할 클래스 ID 목록 (None이면 모든 클래스)
        @param {int} blur_strength - 블러 강도 (홀수 권장)
        """
        self.visualizer.enable_object_blur(enable, blur_classes, blur_strength)
        if enable:
            print(f"🔒 물체 블러 기능이 활성화되었습니다. (강도: {blur_strength})")
            if blur_classes:
                print(f"   블러 적용 클래스: {blur_classes}")
            else:
                print("   모든 감지된 물체에 블러 적용")
        else:
            print("🔓 물체 블러 기능이 비활성화되었습니다.")
    
    def _apply_basic_processing(self, img: np.ndarray) -> np.ndarray:
        """
        기본 비디오 처리 작업을 적용합니다.
        
        @param {np.ndarray} img - 처리할 이미지
        @returns {np.ndarray} 처리된 이미지
        """
        processed_img = img.copy()
        
        # 물체 감지 실행
        if self.enable_object_detection:
            print(f"🔍 물체 감지 실행 중... (프레임 {self.frame_count})")
            detections = self._detect_objects(processed_img)
            
            # 감지 결과 시각화 (옵션)
            if detections:
                print(f"✅ {len(detections)}개 물체 감지됨")
                processed_img = self.visualizer.draw_detections(processed_img, detections)
                processed_img = self.visualizer.draw_detection_count(processed_img, detections)
            else:
                print("📭 물체 감지 결과 없음")
        
        # 표준 해상도(1280x720)로 리사이즈하여 스트리밍 서버 raw 파이프 규격에 맞춤
        try:
            processed_img = cv2.resize(processed_img, (1280, 720))
        except Exception as e:
            print(f"리사이즈 중 오류: {e}")
        
        # 여기에 추가적인 비디오 처리 로직을 추가할 수 있습니다
        # 예: 리사이즈, 필터링, 효과 적용 등
        
        return processed_img
    
    def _update_stats(self, processing_time: float):
        """
        처리 통계를 업데이트합니다.
        
        @param {float} processing_time - 처리 시간
        """
        self.processing_stats['total_frames'] += 1
        self.processing_stats['processed_frames'] += 1
        self.processing_stats['processing_time'] += processing_time
    
    def get_stats(self) -> dict:
        """
        처리 통계를 반환합니다.
        
        @returns {dict} 처리 통계
        """
        stats = self.processing_stats.copy()
        if stats['processed_frames'] > 0:
            stats['avg_processing_time'] = (
                stats['processing_time'] / stats['processed_frames']
            )
        return stats
    
    def reset_stats(self):
        """
        처리 통계를 초기화합니다.
        """
        self.processing_stats = {
            'total_frames': 0,
            'processed_frames': 0,
            'processing_time': 0.0
        }
    
    def set_data_channel(self, data_channel):
        """
        Data Channel을 설정합니다.
        
        @param {RTCDataChannel} data_channel - 설정할 Data Channel
        """
        self.data_channel = data_channel
        print(f"📡 VideoProcessor에 Data Channel 설정됨: {data_channel.label}")
        
        # 물체 감지기에도 Data Channel 전달
        if hasattr(self, 'object_detector') and self.object_detector:
            if hasattr(self.object_detector, 'set_data_channel'):
                self.object_detector.set_data_channel(data_channel)


class VideoEchoTrack(MediaStreamTrack):
    """
    비디오 에코 트랙 클래스
    
    클라이언트로부터 받은 비디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "video"
    data_channel = None
    
    def __init__(self, track):
        """
        VideoEchoTrack 초기화
        
        @param {MediaStreamTrack} track - 원본 비디오 트랙
        @param {str} yolo_model_path - YOLO 모델 경로
        """
        super().__init__()
        self.track = track
        self.video_processor = VideoProcessor()
        # 최신 프레임만 유지하는 버퍼 (지연 누적 방지)
        self._processed_frame_queue: asyncio.Queue = asyncio.Queue(maxsize=1)
        self._processing_task: Optional[asyncio.Task] = None
        self._closed: bool = False
        # 백그라운드 처리 루프 시작
        loop = asyncio.get_event_loop()
        self._processing_task = loop.create_task(self._processing_loop())
    
    async def recv(self):
        """
        처리된 최신 비디오 프레임을 반환합니다. (큐 크기 1 유지)
        """
        if self._closed:
            # 원본에서 직접 프레임 받아 즉시 반환 (최후 수단)
            return await self.track.recv()
        processed = await self._processed_frame_queue.get()
        return processed

    async def _processing_loop(self) -> None:
        """원본 트랙에서 프레임을 지속적으로 읽어 최신 프레임만 처리/보관."""
        try:
            while not self._closed:
                frame = await self.track.recv()
                try:
                    processed_frame = self.video_processor.process_frame(frame)
                except Exception as e:
                    print(f"⚠️ 비디오 프레임 처리 오류: {e}")
                    processed_frame = frame

                # 큐를 크기 1로 유지: 기존 항목 제거 후 최신만 넣음
                try:
                    while True:
                        self._processed_frame_queue.get_nowait()
                except Exception:
                    pass
                await self._processed_frame_queue.put(processed_frame)
        except asyncio.CancelledError:
            # 정상적인 취소 흐름
            return
        except Exception as loop_error:
            if not self._closed:
                print(f"⚠️ 비디오 처리 루프 오류: {loop_error}")

    def stop(self) -> None:
        """트랙 중지 시 백그라운드 태스크 종료 및 자원 정리."""
        if self._closed:
            return
        self._closed = True
        try:
            if self._processing_task:
                self._processing_task.cancel()
                self._processing_task = None
        except Exception:
            pass
        try:
            super().stop()
        except Exception:
            pass
    
    def get_processing_stats(self) -> dict:
        """
        비디오 처리 통계를 반환합니다.
        
        @returns {dict} 처리 통계
        """
        return self.video_processor.get_stats()
    
    def reset_processing_stats(self):
        """
        비디오 처리 통계를 초기화합니다.
        """
        self.video_processor.reset_stats()
    
    def add_detection_callback(self, callback: Callable[[List[DetectionResult]], None]):
        """
        물체 감지 결과 콜백 함수를 추가합니다.
        
        @param {Callable} callback - 감지 결과를 처리할 콜백 함수
        """
        self.video_processor.add_detection_callback(callback)
    
    def remove_detection_callback(self, callback: Callable[[List[DetectionResult]], None]):
        """
        물체 감지 결과 콜백 함수를 제거합니다.
        
        @param {Callable} callback - 제거할 콜백 함수
        """
        self.video_processor.remove_detection_callback(callback)
    
    def set_detection_filter(self, enabled_classes: Optional[List[int]] = None, 
                           confidence_range: Optional[tuple] = None,
                           area_range: Optional[tuple] = None):
        """
        감지 필터를 설정합니다.
        
        @param {List[int]} enabled_classes - 활성화할 클래스 ID 목록
        @param {tuple} confidence_range - 신뢰도 범위 (min, max)
        @param {tuple} area_range - 면적 범위 (min, max)
        """
        self.video_processor.set_detection_filter(enabled_classes, confidence_range, area_range)
    
    def get_current_detections(self) -> List[DetectionResult]:
        """
        현재 프레임의 감지 결과를 반환합니다.
        
        @returns {List[DetectionResult]} 현재 감지 결과
        """
        return self.video_processor.get_current_detections()
    
    def get_detection_stats(self) -> Dict:
        """
        물체 감지 통계를 반환합니다.
        
        @returns {Dict} 감지 통계
        """
        return self.video_processor.get_detection_stats()
    
    def reset_detection_stats(self):
        """
        물체 감지 통계를 초기화합니다.
        """
        self.video_processor.reset_detection_stats()
    
    def enable_object_blur(self, enable: bool = True, blur_classes: Optional[List[int]] = None, blur_strength: int = 15):
        """
        물체 블러 기능을 설정합니다.
        
        @param {bool} enable - 블러 기능 활성화 여부
        @param {List[int]} blur_classes - 블러 적용할 클래스 ID 목록 (None이면 모든 클래스)
        @param {int} blur_strength - 블러 강도 (홀수 권장)
        """
        self.video_processor.enable_object_blur(enable, blur_classes, blur_strength)
    
    def set_data_channel(self, data_channel):
        """
        Data Channel을 설정합니다.
        
        @param {RTCDataChannel} data_channel - 설정할 Data Channel
        """
        self.data_channel = data_channel
        print(f"📡 VideoEchoTrack에 Data Channel 설정됨: {data_channel.label}")
        
        # VideoProcessor에도 Data Channel 전달
        if hasattr(self.video_processor, 'set_data_channel'):
            self.video_processor.set_data_channel(data_channel)

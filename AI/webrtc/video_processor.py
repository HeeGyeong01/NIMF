"""
비디오 프레임 처리 모듈
@module video_processor
@author joon hyeok
@date 2025-01-08
@description 비디오 프레임을 처리하는 VideoProcessor 클래스입니다.
"""

import asyncio
import numpy as np
import sys, os
import cv2
from time import time
from typing import List, Dict, Optional, Callable
from aiortc import MediaStreamTrack
from av import VideoFrame

# AI 루트 디렉토리를 Python 경로에 추가 (한 단계 위로)
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from object_detector import (
    YOLODetector, 
    DetectionFilter, 
    DetectionVisualizer, 
    DetectionResult
)


class VideoProcessor:
    """
    비디오 프레임 처리 클래스
    
    비디오 프레임에 대한 다양한 처리를 수행합니다.
    """
    
    def __init__(self, enable_object_detection: bool = False, yolo_model_path: str = "yolov8n.pt"):
        """
        VideoProcessor 초기화
        
        @param {bool} enable_object_detection - 물체 감지 기능 활성화 여부
        @param {str} yolo_model_path - YOLO 모델 경로
        """
        self.frame_count = 0
        self.processing_stats = {
            'total_frames': 0,
            'processed_frames': 0,
            'processing_time': 0.0,
            'detection_time': 0.0,
            'objects_detected': 0
        }
        
        # 물체 감지 관련 컴포넌트
        self.enable_object_detection = enable_object_detection
        self.object_detector = None
        self.detection_filter = DetectionFilter()
        self.visualizer = DetectionVisualizer()
        self.current_detections: List[DetectionResult] = []
        
        # 물체 감지 콜백 함수들
        self.detection_callbacks: List[Callable[[List[DetectionResult]], None]] = []
        
        # 물체 감지 초기화
        if self.enable_object_detection:
            self._initialize_object_detection(yolo_model_path)
    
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
    
    def _initialize_object_detection(self, model_path: str):
        """
        물체 감지기를 초기화합니다.
        
        @param {str} model_path - YOLO 모델 경로
        """
        try:
            self.object_detector = YOLODetector(model_path=model_path)
            if self.object_detector.initialize():
                print(f"물체 감지기가 초기화되었습니다: {model_path}")
            else:
                print("물체 감지기 초기화에 실패했습니다.")
                self.enable_object_detection = False
        except Exception as e:
            print(f"물체 감지기 초기화 중 오류: {e}")
            self.enable_object_detection = False
    
    def _detect_objects(self, img: np.ndarray) -> List[DetectionResult]:
        """
        이미지에서 물체를 감지합니다.
        
        @param {np.ndarray} img - BGR 형식의 이미지
        @returns {List[DetectionResult]} 감지 결과
        """
        if not self.enable_object_detection or not self.object_detector:
            return []
        
        start_time = time()
        
        try:
            # 물체 감지 실행
            detections = self.object_detector.detect(img)
            
            # 필터링 적용
            filtered_detections = self.detection_filter.filter_detections(detections)
            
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
            
            return filtered_detections
            
        except Exception as e:
            print(f"물체 감지 중 오류: {e}")
            return []
    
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
            detections = self._detect_objects(processed_img)
            
            # 감지 결과 시각화 (옵션)
            if detections:
                processed_img = self.visualizer.draw_detections(processed_img, detections)
                processed_img = self.visualizer.draw_detection_count(processed_img, detections)
        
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


class VideoEchoTrack(MediaStreamTrack):
    """
    비디오 에코 트랙 클래스
    
    클라이언트로부터 받은 비디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "video"
    
    def __init__(self, track, enable_object_detection: bool = False, yolo_model_path: str = "yolov8n.pt"):
        """
        VideoEchoTrack 초기화
        
        @param {MediaStreamTrack} track - 원본 비디오 트랙
        @param {bool} enable_object_detection - 물체 감지 기능 활성화 여부
        @param {str} yolo_model_path - YOLO 모델 경로
        """
        super().__init__()
        self.track = track
        self.video_processor = VideoProcessor(
            enable_object_detection=enable_object_detection,
            yolo_model_path=yolo_model_path
        )
    
    async def recv(self):
        """
        비디오 프레임을 수신하고 처리합니다.
        
        @returns {VideoFrame} 처리된 비디오 프레임
        """
        frame = await self.track.recv()
        
        # 비디오 프레임 처리
        processed_frame = self.video_processor.process_frame(frame)
        
        # timestamp 확인
        # print(f"Video frame timestamp: {frame.pts}")
        
        return processed_frame
    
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

"""
YOLO 물체 감지 기능 사용 예제
@module example_usage
@author joon hyeok
@date 2025-01-08
@description 통합 미디어 트랙에서 YOLO 물체 감지 기능을 사용하는 예제입니다.
"""

from unified_track import UnifiedMediaTrack
from object_detector import DetectionResult


def detection_callback(detections: list[DetectionResult]):
    """
    물체 감지 결과를 처리하는 콜백 함수
    
    @param {list[DetectionResult]} detections - 감지된 물체 목록
    """
    print(f"🔍 {len(detections)}개의 물체가 감지되었습니다:")
    for detection in detections:
        print(f"  - {detection.class_name} (신뢰도: {detection.confidence:.2f})")


def main():
    """메인 함수 - 사용 예제"""
    
    # 통합 미디어 트랙 생성
    unified_track = UnifiedMediaTrack()
    
    # 물체 감지 콜백 함수 등록
    unified_track.add_detection_callback(detection_callback)
    
    # 비디오 트랙 추가 (물체 감지 활성화)
    # video_track = get_video_track_from_webrtc()  # 실제 WebRTC 트랙
    # unified_track.add_video_track(
    #     video_track, 
    #     enable_object_detection=True,
    #     yolo_model_path="yolov8n.pt"
    # )
    
    # 감지 필터 설정 (예: 사람과 자동차만 감지)
    unified_track.set_detection_filter(
        enabled_classes=[0, 2],  # person, car
        confidence_range=(0.5, 1.0),  # 신뢰도 50% 이상
        area_range=(1000, 100000)  # 면적 1000~100000 픽셀
    )
    
    # 블러 기능 설정 (예: 사람만 블러 처리)
    unified_track.enable_object_blur(
        enable=True,
        blur_classes=[0],  # person만 블러
        blur_strength=25  # 블러 강도
    )
    
    # 실시간 감지 결과 확인
    def check_detections():
        detections = unified_track.get_current_detections()
        if detections:
            print(f"현재 프레임에서 {len(detections)}개 물체 감지")
    
    # 통계 확인
    def check_stats():
        video_stats = unified_track.get_video_processing_stats()
        detection_stats = unified_track.get_detection_stats()
        
        print("=== 비디오 처리 통계 ===")
        print(f"처리된 프레임: {video_stats.get('processed_frames', 0)}")
        print(f"평균 처리 시간: {video_stats.get('avg_processing_time', 0):.3f}초")
        
        print("=== 물체 감지 통계 ===")
        print(f"감지된 물체 수: {detection_stats.get('objects_detected', 0)}")
        print(f"감지 처리 시간: {detection_stats.get('detection_time', 0):.3f}초")
        print(f"평균 감지 시간: {detection_stats.get('avg_processing_time', 0):.3f}초")
    
    # 사용 예제
    print("=== YOLO 물체 감지 기능 사용 예제 ===")
    print("1. 통합 미디어 트랙 생성 완료")
    print("2. 물체 감지 콜백 함수 등록 완료")
    print("3. 감지 필터 설정 완료 (사람, 자동차만)")
    print("4. 블러 기능 설정 완료 (사람만 블러 처리)")
    print("5. 실시간 감지 및 통계 확인 가능")


if __name__ == "__main__":
    main()

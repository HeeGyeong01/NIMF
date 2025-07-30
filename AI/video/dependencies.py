"""
의존성 주입 모듈
@module dependencies
@author joon hyeok
@date 2025-07-29
@description FastAPI 의존성 주입을 위한 모듈로, ConnectionManager 인스턴스를 제공합니다.
"""

from modules.connection_manager import ConnectionManager

def get_connection_manager():
    """
    ConnectionManager 싱글톤 인스턴스를 반환합니다.
    
    @function get_connection_manager
    @returns {ConnectionManager} ConnectionManager 인스턴스
    """
    return ConnectionManager()

// logger.js
// 로그 관련 유틸리티 함수들

/**
 * DOM 요소에 로그 메시지를 출력하는 함수
 * @param {string} message - 로그 메시지
 * @param {string} type - 로그 타입 (info, success, error, warning)
 * @param {string} elementId - 로그를 출력할 DOM 요소 ID (기본값: 'log')
 */
export function logToDOM(message, type = 'info', elementId = 'log') {
    const logDiv = document.getElementById(elementId);
    if (!logDiv) {
        // DOM 요소가 없으면 콘솔에만 출력
        console.log(`[DOM 로그] ${message}`);
        return;
    }

    const timestamp = new Date().toLocaleTimeString();
    const logEntry = document.createElement('div');
    
    // 로그 타입에 따른 스타일 적용
    const typeStyles = {
        info: 'color: #666;',
        success: 'color: #4CAF50;',
        error: 'color: #f44336;',
        warning: 'color: #ff9800;'
    };
    
    logEntry.innerHTML = `
        <span style="color: #666;">[${timestamp}]</span> 
        <span style="${typeStyles[type] || typeStyles.info}">${message}</span>
    `;
    
    logDiv.appendChild(logEntry);
    logDiv.scrollTop = logDiv.scrollHeight;
}

/**
 * 콘솔에 로그를 출력하는 함수
 * @param {string} message - 로그 메시지
 * @param {string} type - 로그 타입
 */
export function logToConsole(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const prefix = `[${timestamp}]`;
    
    switch (type) {
        case 'success':
            console.log(`${prefix} ✅ ${message}`);
            break;
        case 'error':
            console.error(`${prefix} ❌ ${message}`);
            break;
        case 'warning':
            console.warn(`${prefix} ⚠️ ${message}`);
            break;
        default:
            console.log(`${prefix} ℹ️ ${message}`);
    }
}

/**
 * 통합 로그 함수 (DOM + 콘솔)
 * @param {string} message - 로그 메시지
 * @param {string} type - 로그 타입
 * @param {string} elementId - DOM 요소 ID
 */
export function log(message, type = 'info', elementId = 'log') {
    logToConsole(message, type);
    logToDOM(message, type, elementId);
}

/**
 * 로그 초기화 함수
 * @param {string} elementId - 초기화할 로그 요소 ID
 */
export function clearLog(elementId = 'log') {
    const logDiv = document.getElementById(elementId);
    if (logDiv) {
        logDiv.innerHTML = '';
    }
} 
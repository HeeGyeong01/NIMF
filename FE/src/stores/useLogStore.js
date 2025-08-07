// src/stores/useLogStore.js
import { create } from 'zustand';

export const useLogStore = create((set, get) => ({
  logs: [], // 로그 배열
  startTime: null, // 방송 시작
  endTime: null, // 방송 종료

  // 방송 시작 시 초기화
  initLogs: (startTime) =>
    set({
      logs: [],
      startTime,
      endTime: null,
    }),

  // 로그 추가
  addLog: (log) =>
    set((state) => ({
      logs: [...state.logs, log],
    })),

  // 방송 종료 시 종료 시각 기록
  endLogs: (endTime) =>
    set({
      endTime,
    }),

  // 로그 텍스트 파일 다운로드
  downloadLogsToTxt: () => {
    const { logs, startTime, endTime } = get();

    const content = [
      '=== NIMF 방송 로그 ===',
      `방송 시작 시각: ${startTime ?? '알 수 없음'}`,
      `방송 종료 시각: ${endTime ?? '알 수 없음'}`,
      '',
      ...logs.map((log) => {
        const type = log.type === 'video' ? '영상' : '음성';
        const detail = log.detail ? ` (${log.detail})` : '';
        return `[${log.time}] ${type} ${log.category}${detail}`;
      }),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    a.href = url;
    a.download = `nimf_log_${timestamp}.txt`;
    a.click();

    window.URL.revokeObjectURL(url);
  },
}));

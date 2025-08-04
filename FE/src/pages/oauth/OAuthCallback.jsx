import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export default function OAuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');
    const name = params.get('name');

    if (token && name) {
      setUser({
        token,
        name,
        isLoggedIn: true,
      });

      // TODO: 백엔드 토큰으로 유저 정보 불러오고 상태 저장하고 싶으면 여기서 처리
      navigate('/'); // 로그인 후 홈으로 이동
    } else {
      alert('OAuth 로그인 실패!');
      navigate('/login'); // 실패 시 로그인 페이지로 이동
    }
  }, []);

  return <div className="text-white">로그인 처리 중입니다...</div>;
}

import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export default function OAuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    // const token = params.get('token');
    // const name = params.get('name');

    const token = "testToken";
    const name = "testName";

    if (token && name) {
      login({
        token,
        result: {
          name,
          email: '', // 기본값
          first_name: '',
          last_name: '',
          picture: '',
          pricing: 'free',
          setting: {}, // 빈 설정 넣으면 defaultSetting 병합됨
        },
      });

      navigate('/'); // 로그인 후 홈으로 이동
    } else {
      alert('OAuth 로그인 실패!');
      navigate('/login');
    }
  }, []);

  return <div className="text-white">로그인 처리 중입니다...</div>;
}
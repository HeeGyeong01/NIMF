import { useNavigate } from 'react-router-dom';
import YouTubeLogo from '../../assets/logos/YouTube_logo.svg';
import TwitchLogo from '../../assets/logos/Twitch_logo.svg';
import ChzzkLogo from '../../assets/logos/CHZZK_logo_.svg';
import profileIcon from '../../assets/Icons/profile.svg';

export default function StudioHeader() {
  const navigate = useNavigate();

  const handleLeaveStudio = () => {
    const confirmLeave = window.confirm('방송이 종료됩니다. 이 페이지를 벗어나시겠습니까?');
    if (confirmLeave) {
      navigate('/');
    }
  };

  return (
    <div className="w-full flex flex-col bg-zinc-800 text-white">
      <div className="w-full h-10 px-5 flex items-center gap-2">
        <div className="w-5 h-5 bg-zinc-500" />
        <div
          className="text-emerald-400 text-xl font-black cursor-pointer"
          onClick={handleLeaveStudio}
        >
          NIMF
        </div>
      </div>

      <div className="w-full h-14 px-6 border-t border-zinc-900 flex items-center justify-between">
        <div className="flex items-center gap-10 flex-1">
          <div className="text-base font-bold">플랫폼 연결하기</div>
          <div className="flex items-center gap-2">
            <img
              src={YouTubeLogo}
              alt="YouTube"
              className="h-10 hover:underline cursor-pointer"
              onClick={() => navigate('/nopage')}
            />
            <img
              src={TwitchLogo}
              alt="Twitch"
              className="h-10 hover:underline cursor-pointer"
              onClick={() => navigate('/nopage')}
            />
            <img
              src={ChzzkLogo}
              alt="CHZZK"
              className="h-10 hover:underline cursor-pointer"
              onClick={() => navigate('/nopage')}
            />
          </div>
        </div>

        <div className="px-4 py-2 rounded-full outline outline-1 outline-offset-[-1px] outline-zinc-400 flex items-center gap-2.5 cursor-pointer">
          <div className="text-base font-semibold">필터링 설정</div>
        </div>

        <div className="w-10 h-10 ml-4 relative bg-emerald-600 rounded-full overflow-hidden cursor-pointer">
          <img
            src={profileIcon}
            alt="프로필"
            className="w-7 h-7 absolute left-[34px] top-[37px] origin-top-left rotate-180"
          />
        </div>
      </div>
    </div>
  );
}

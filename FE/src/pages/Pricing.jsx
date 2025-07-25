import PricingCard from "../Components/PricingCard";
import { useAuthStore } from "../stores/authStore";
import checkIcon from '../assets/check.svg';
import xIcon from '../assets/x.svg';
import { useNavigate } from "react-router-dom";

const iconStyle = "inline w-4 h-4 mr-1";

function Pricing() {
  const { user, isLoggedIn } = useAuthStore();
  const navigate = useNavigate()

 if (!isLoggedIn) { // 로그인하지 않은 상태 (로그인된 페이지 확인하려면 주석처리할것)
  // if (isLoggedIn) { // 테스트용 로그인된 상태에서 확인 
  return (
    <div className="min-h-screen bg-zinc-900 flex flex-col items-center justify-center space-y-6">
      <p className="text-white text-lg">로그인 후 이용 가능한 페이지입니다.</p>
      <button
        onClick={() => navigate('/')}
        className="bg-white text-zinc-900 font-semibold py-2 px-6 rounded-lg hover:bg-gray-200 transition"
      >
        Go to Home
      </button>
    </div>
  );
}

  const userPlan = user?.pricing || "free";

  const plans = [
    {
      title: "Free",
      price: "0",
      priceUnit: "KRW/month",
      buttonText: "Try for free",
      features: [
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          누구나 무료로 시작
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          하루에 한 시간, NIMF를 체험해보세요!
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          실시간 블러처리·음소거 기능과 <br />
          로그 정보를 받아보세요!
        </>,
        <>
          <img src={xIcon} alt="x" className={iconStyle} />
          금지어 설정 기능 사용 불가능
        </>,
      ],
      link: "/studio",
      disabled: ["free"].includes(userPlan),
    },
    {
      title: "Pro",
      price: "12,000",
      priceUnit: "KRW/month",
      buttonText: "Get started",
      features: [
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          방송 매니저가 필요한 1인 크리에이터용
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          시간 제한 없이 무제한 사용
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          NIMF의 모든 기능을 사용해보세요. <br />
          블러처리 / 음소거 / 로그 정보 / 금지어 설정
        </>,
      ],
      link: "/studio",
      disabled: ["pro"].includes(userPlan),
    },
    {
      title: "Business",
      price: "12,000",
      priceUnit: "KRW/month",
      buttonText: "Get started",
      features: [
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          실시간 모니터링 팀이 있는 MCN 전용
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          시간 제한 없이 무제한 사용
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          NIMF의 모든 기능을 사용해보세요. <br />
          블러처리 / 음소거 / 로그 정보 / 금지어 설정
        </>,
        <>
          <img src={checkIcon} alt="check" className={iconStyle} />
          최대 10명까지 공동 사용 가능
        </>,
      ],
      link: "/studio",
      disabled: ["business"].includes(userPlan),
    },
  ];

  return (
    <div className="min-h-screen bg-zinc-900 py-16 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-3xl font-bold text-zinc-50 mb-4">PRICING</h1>
          <p className="text-base font-normal text-zinc-400">
            처음 써보는 분도, 1인 방송 크리에이터도,<br />
            대규모 콘텐츠 팀도 모두 만족할 수 있도록. <br />
            NIMF는 다양한 니즈에 맞춘 요금제를 제공합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan, idx) => (
            <PricingCard key={idx} {...plan} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default Pricing;
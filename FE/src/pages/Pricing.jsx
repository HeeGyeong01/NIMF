import PricingCard from "../Components/PricingCard"
import { useAuthStore } from "../stores/authStore"
import checkIcon from "../assets/check.svg"
import xIcon from "../assets/x.svg"
import { useNavigate } from "react-router-dom"

const iconStyle = "inline w-4 h-4 mr-1"

function Pricing() {
  const { user, isLoggedIn } = useAuthStore()
  const navigate = useNavigate()

  
  // if (!isLoggedIn) {// 로그인하지 않은 상태 (로그인된 페이지 확인하려면 주석처리할것)
    if (isLoggedIn) { // 테스트용 로그인된 상태에서 확인
    return (
      <div className="min-h-screen bg-zinc-900 flex flex-col items-center justify-center space-y-6">
        <p className="text-white text-lg">로그인 후 이용 가능한 페이지입니다.</p>
        <button
          onClick={() => navigate("/")}
          className="bg-white text-zinc-900 font-semibold py-2 px-6 rounded-lg hover:bg-gray-200 transition"
        >
          Go to Home
        </button>
      </div>
    )
  }

  const userPlan = user?.pricing || "free"

  const plans = [
    {
      title: "Free",
      price: "0",
      priceUnit: "KRW / month",
      buttonText: "Try for free",
      features: [
        <div key="feature1">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          누구나 무료로 시작
        </div>,
        <div key="feature2">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          하루에 한 시간, NIMF를 체험해보세요!
        </div>,
        <div key="feature3">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          실시간 블러처리·음소거 기능과 <br />
          로그 정보를 받아보세요!
        </div>,
        <div key="feature4">
          <img src={xIcon || "/placeholder.svg"} alt="x" className={iconStyle} />
          금지어 설정 기능 사용 불가능
        </div>,
      ],
      link: "/studio",
      disabled: ["free"].includes(userPlan),
    },
    {
      title: "Pro",
      price: "49,000",
      priceUnit: "KRW / month",
      buttonText: "Get started",
      features: [
        <div key="feature1">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          방송 매니저가 필요한 1인 크리에이터용
        </div>,
        <div key="feature2">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          시간 제한 없이 무제한 사용
        </div>,
        <div key="feature3">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          NIMF의 모든 기능을 사용해보세요. <br />
          블러처리 / 음소거 / 로그 정보 / 금지어 설정
        </div>,
      ],
      link: "/studio",
      disabled: ["pro"].includes(userPlan),
    },
    {
      title: "Business",
      price: "49,000",
      priceUnit: "KRW / month",
      buttonText: "Get started",
      features: [
        <div key="feature1">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          실시간 모니터링 팀이 있는 MCN 전용
        </div>,
        <div key="feature2">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          시간 제한 없이 무제한 사용
        </div>,
        <div key="feature3">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          NIMF의 모든 기능을 사용해보세요. <br />
          블러처리 / 음소거 / 로그 정보 / 금지어 설정
        </div>,
        <div key="feature4">
          <img src={checkIcon || "/placeholder.svg"} alt="check" className={iconStyle} />
          최대 10명까지 공동 사용 가능
        </div>,
      ],
      link: "/studio",
      disabled: ["business"].includes(userPlan),
    },
  ]

  return (
    <div className="min-h-screen bg-zinc-900 py-16 px-4 flex justify-center">
      <div className="w-[1200px] inline-flex flex-col justify-start items-start gap-12">
        <div className="self-stretch flex flex-col justify-start items-center gap-2">
          <div className="self-stretch text-center justify-start text-neutral-50 text-3xl font-bold font-['Pretendard'] leading-9">
            PRICING
          </div>
          <div className="self-stretch text-center justify-start text-zinc-400 text-base font-normal font-['Pretendard'] leading-normal">
            처음 써보는 분도, 1인 방송 크리에이터도, 대규모 콘텐츠 팀도 모두 만족할 수 있도록.
            <br />
            NIMF는 다양한 니즈에 맞춘 요금제를 제공합니다.
          </div>
        </div>

        <div className="self-stretch h-[496px] inline-flex justify-start items-center gap-10">
          {plans.map((plan, idx) => (
            <PricingCard key={idx} {...plan} />
          ))}
        </div>
        <button onClick={() => navigate('/studio')} className="self-stretch text-center text-neutral-400 text-sm font-semibold leading-tight">
  지금 요금제를 유지할게요 &gt;
</button>
      </div>
    </div>
  )
}

export default Pricing

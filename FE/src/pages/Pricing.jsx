import { useEffect } from "react";
import clsx from "clsx";
import PricingCard from "../Components/PricingCard";
////////////////////////////////////////////////////////////////////
//백 완성되면 활성화
// import axios from "axios"
///////////////////////////////////////////////////////////////////
import { useAuthStore } from "@/stores/authStore";
import { useNavigate } from "react-router-dom";
import CheckIcon from "@/assets/Icons/check.svg?react";
import XIcon from "@/assets/Icons/x.svg?react";

const iconStyle = "w-4 h-4 mr-2";

function Pricing() {
  const { user, isLoggedIn } = useAuthStore();
  const navigate = useNavigate();

  //////////////////////////////////////////////////////////////////////
  // 테스트용 강제 로그인 상태 설정
  useEffect(() => {
    useAuthStore.setState({
      isLoggedIn: true,
      user: {
        user_id: "test_user",
        name: "홍길동",
        first_name: "홍",
        last_name: "길동",
        picture: "",
        pricing: "pro",
        access_token: "test_token",
        expires_in: 3600,
        setting: {
          video: {
            category: {
              smoke: false,
              drink: false,
              sharp_objects: false,
              flammables: false,
              firearms: false,
              exposure: false,
            },
            action: {
              filtering: false,
              alert: false,
              logging: false,
            },
          },
          audio: {
            category: {
              profanity: "low",
              religious_expression: false,
              political_expression: false,
              hate_speech: false,
              banned_words: [],
            },
            action: {
              filtering: false,
              alert: false,
              logging: false,
            },
          },
        },
      },
    });
  }, []);
  //////////////////////////////////////////////////////////////////////

  const updateUserPlan = async (newPlan) => {
    console.log("플랜 변경 시도:", newPlan);

    if (!user?.user_id) {
      alert("로그인이 필요합니다.");
      return;
    }

    try {
      // // 서버에 플랜 변경 요청 : 진짜 코드
      // const response = await axios.put("/api/user/update-pricing", {
      //   user_email: user.email,
      //   new_pricing: newPlan,
      // })

      // console.log("서버 응답:", response.data)

      // if (response.data.success) {
      //   alert(플랜이 ${newPlan}로 변경되었습니다.)
      //   useAuthStore.setState({
      //     user: {
      //       ...user,
      //       pricing: response.data.result.pricing,
      //     },
      //   })
      // }

      /////////////////////////////////////////////////////////////////

      // 테스트용: 상태 업데이트
      useAuthStore.setState((prev) => ({
        user: {
          ...prev.user,
          pricing: newPlan,
        },
      }));

      alert(`플랜이 ${newPlan}로 변경되었습니다.`);
      ///////////////////////////////////////////////////////////////////////////
    } catch (error) {
      console.error("에러 발생:", error);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-zinc-900 flex flex-col items-center justify-center space-y-6">
        <p className="text-white text-lg">
          로그인 후 이용 가능한 페이지입니다.
        </p>
        <button
          onClick={() => navigate("/")}
          className="bg-white text-zinc-900 font-semibold py-2 px-6 rounded-lg hover:bg-gray-200 transition"
        >
          Go to Home
        </button>
      </div>
    );
  }

  const userPlan = user?.pricing || "free";

  const Feature = ({ icon, text }) => (
    <div className="flex items-center text-sm text-neutral-200 leading-relaxed">
      {icon}
      <span>{text}</span>
    </div>
  );

  const plans = [
    {
      title: "Free",
      price: "0",
      priceUnit: "KRW / month",
      buttonText: "Try for free",
      features: [
        <Feature
          key="f1"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>누구나 무료로 시작</span>
            </>
          }
        />,
        <Feature
          key="f2"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>하루에 한 시간, NIMF를 체험해보세요!</span>
            </>
          }
        />,
        <Feature
          key="f3"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>실시간 블러처리·음소거 기능과</span>
              <br />
              <span>로그 정보를 받아보세요!</span>
            </>
          }
        />,
        <Feature
          key="f4"
          icon={<XIcon className={clsx(iconStyle, "text-red-500")} />}
          text={
            <>
              <span>금지어 설정 기능 사용 불가능</span>
            </>
          }
        />,
      ],
      onClick: () => updateUserPlan("free"),
      disabled: ["free"].includes(userPlan),
    },
    {
      title: "Pro",
      price: "49,000",
      priceUnit: "KRW / month",
      buttonText: "Get started",
      features: [
        <Feature
          key="p1"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>방송 매니저가 필요한 1인 크리에이터용</span>
            </>
          }
        />,
        <Feature
          key="p2"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>시간 제한 없이 무제한 사용</span>
            </>
          }
        />,
        <Feature
          key="p3"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>NIMF의 모든 기능을 사용해보세요.</span>
              <br />
              <span>블러처리 / 음소거 / 로그 정보 / 금지어 설정</span>
            </>
          }
        />,
      ],
      onClick: () => updateUserPlan("pro"),
      disabled: ["pro"].includes(userPlan),
    },
    {
      title: "Business",
      price: "49,000",
      priceUnit: "KRW / month",
      buttonText: "Get started",
      features: [
        <Feature
          key="b1"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>실시간 모니터링 팀이 있는 MCN 전용</span>
            </>
          }
        />,
        <Feature
          key="b2"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>시간 제한 없이 무제한 사용</span>
            </>
          }
        />,
        <Feature
          key="b3"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>NIMF의 모든 기능을 사용해보세요.</span>
              <br />
              <span>블러처리 / 음소거 / 로그 정보 / 금지어 설정</span>
            </>
          }
        />,
        <Feature
          key="b4"
          icon={<CheckIcon className={clsx(iconStyle, "text-green-500")} />}
          text={
            <>
              <span>최대 10명까지 공동 사용 가능</span>
            </>
          }
        />,
      ],
      onClick: () => updateUserPlan("business"),
      disabled: ["business"].includes(userPlan),
    },
  ];

  return (
    <div className="min-h-screen bg-zinc-900 py-16 px-4 flex justify-center">
      <div className="w-[1200px] inline-flex flex-col justify-start items-start gap-12">
        <div className="self-stretch flex flex-col justify-start items-center gap-2">
          <div className="self-stretch text-center text-neutral-50 text-3xl font-bold leading-9">
            PRICING
          </div>
          <div className="self-stretch text-center text-zinc-400 text-base font-normal leading-normal">
            처음 써보는 분도, 1인 방송 크리에이터도, 대규모 콘텐츠 팀도 모두
            만족할 수 있도록.
            <br />
            NIMF는 다양한 니즈에 맞춘 요금제를 제공합니다.
          </div>
        </div>

        <div className="flex flex-wrap justify-center items-start gap-10 w-full min-h-[496px]">
          {plans.map((plan, idx) => (
            <PricingCard key={idx} {...plan} />
          ))}
        </div>

        <button
          onClick={() => navigate("/studio")}
          className="self-stretch text-center text-neutral-400 text-sm font-semibold leading-tight"
        >
          지금 요금제를 유지할게요 &gt;
        </button>
      </div>
    </div>
  );
}

export default Pricing;

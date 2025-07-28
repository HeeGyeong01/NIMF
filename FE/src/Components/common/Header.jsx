import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import profileIcon from "../../assets/Icons/profile.svg";

//////////////////////////////////////////////////////////////////////////////////
// 임시로 회원가입 버튼 -> 로그인 기능으로 변경 // 추후 회원가입 페이지 구현 후 수정 필요
// 임시로 프로필 이미지 클릭 -> 로그아웃 기능으로 변경 // 추후 프로필 페이지 구현 후 수정 필요 
//////////////////////////////////////////////////////////////////////////////////

export default function Header() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthStore();

  return (
    <div className="w-full h-16 bg-zinc-900 flex justify-center">
      <div className="w-full max-w-screen-xl px-8 flex justify-between items-center">
        {/* 로고 */}
        <div
          className="text-emerald-400 text-3xl font-black cursor-pointer"
          onClick={() => navigate("/")}
        >
          NIMF
        </div>

        {/* 오른쪽 메뉴 */}
        {isLoggedIn ? (
          <div className="flex items-center gap-5">
            {/* PRICING 버튼 */}
            <div
              className="px-4 py-2 rounded-full outline outline-1 outline-offset-[-1px] outline-emerald-400 flex items-center gap-2.5 cursor-pointer"
              onClick={() => navigate("/pricing")}
            >
              <div className="text-emerald-400 text-base font-semibold leading-normal">
                PRICING
              </div>
            </div>

            {/* 프로필 (로그아웃 처리) */}
            <div
              className="w-10 h-10 relative bg-emerald-600 rounded-full overflow-hidden cursor-pointer"
              onClick={() => {
                useAuthStore.getState().logout();
                alert("로그아웃 되었습니다.");
              }}
            >
              <img
                className="w-7 h-7 left-[34px] top-[37px] absolute origin-top-left rotate-180"
                src={profileIcon}
                alt="프로필"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-5">
            {/* PRICING 버튼 */}
            <div
              className="px-4 py-2 rounded-full outline outline-1 outline-offset-[-1px] outline-emerald-400 flex items-center gap-2.5 cursor-pointer"
              onClick={() => navigate("/pricing")}
            >
              <div className="text-emerald-400 text-base font-semibold leading-normal">
                PRICING
              </div>
            </div>

            {/* 로그인 & 회원가입 */}
            <div className="flex items-center gap-2">
              {/* 로그인 */}
              <div
                className="px-4 py-2 bg-zinc-700 rounded-lg flex items-center gap-2.5 cursor-pointer"
                onClick={() => navigate("/login")}
              >
                <div className="text-neutral-50 text-base font-semibold leading-normal">
                  로그인
                </div>
              </div>

              {/* 회원가입(임시 로그인 처리) */}
              <div
                className="px-4 py-2 bg-neutral-50 rounded-lg flex items-center gap-2.5 cursor-pointer"
                onClick={() => {
                  useAuthStore.getState().login({
                    user_id: "test_user",
                    name: "홍길동",
                    first_name: "홍",
                    last_name: "길동",
                    picture: "",
                    pricing: "free",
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
                  });
                  alert("로그인 되었습니다.");
                }}
              >
                <div className="text-zinc-900 text-base font-semibold leading-normal">
                  회원가입
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
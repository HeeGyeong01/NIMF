import { useNavigate } from "react-router-dom";

export default function Header() {
  const navigate = useNavigate();

  return (
    <div className="w-full bg-zinc-900">
  <div className="max-w-screen-xl h-16 mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center">
      <div
        className="text-emerald-400 text-3xl font-black cursor-pointer"
        onClick={() => navigate("/")}
      >
        NIMF
      </div>

      <div className="flex items-center gap-5">
        <div
          className="px-4 py-2 rounded-full outline outline-1 outline-offset-[-1px] outline-emerald-400 flex items-center gap-2.5 cursor-pointer"
          onClick={() => navigate("/Pricing")}
        >
          <div className="text-emerald-400 text-base font-semibold leading-normal">
            PRICING
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="px-4 py-2 bg-zinc-700 rounded-lg flex items-center gap-2.5 cursor-pointer"
            onClick={() => navigate("/login")}
          >
            <div className="text-neutral-50 text-base font-semibold leading-normal">
              로그인
            </div>
          </div>

          <div
            className="px-4 py-2 bg-neutral-50 rounded-lg flex items-center gap-2.5 cursor-pointer"
            onClick={() => navigate("/login")}
          >
            <div className="text-zinc-900 text-base font-semibold leading-normal">
              회원가입
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}

import { useNavigate } from "react-router-dom";

function PricingCard({
  title,
  price,
  priceUnit,
  buttonText,
  features,
  link,
  disabled,
  onClick,
}) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (disabled) return;
    if (onClick) {
      onClick();
    } else if (link) {
      navigate(link);
    }
  };

  return (
    <div className="flex-1 self-stretch p-10 bg-zinc-800 rounded-2xl inline-flex flex-col justify-start items-start gap-8">
      <div className="justify-start text-zinc-400 text-2xl font-bold leading-loose">
        {title}
      </div>

      <div className="self-stretch flex flex-col justify-start items-start gap-5">
        <div className="inline-flex justify-start items-end gap-2">
          <div className="justify-start text-neutral-50 text-5xl font-extrabold leading-[48px]">
            {price}
          </div>
          <div className="justify-start text-zinc-400 text-base font-medium leading-normal">
            {priceUnit}
          </div>
        </div>

        <button
          onClick={handleClick}
          disabled={disabled}
          className={`self-stretch px-7 py-3 rounded-xl inline-flex justify-center items-center gap-2.5 transition-colors ${
            disabled
              ? "bg-zinc-700 cursor-not-allowed"
              : "bg-neutral-50 hover:bg-gray-200"
          }`}
        >
          <div
            className={`justify-start text-xl font-bold leading-7 ${
              disabled ? "text-zinc-500" : "text-zinc-900"
            }`}
          >
            {disabled ? "Subscribed" : buttonText}
          </div>
        </button>
      </div>

      <div className="self-stretch h-0 outline outline-1 outline-offset-[-0.50px] outline-zinc-600"></div>

      <div className="self-stretch text-left flex flex-col justify-start items-start gap-4">
        {features.map((feature, index) => (
          <div
            key={index}
            className="self-stretch inline-flex justify-start items-center gap-2"
          >
            <div className="flex-1 justify-start text-zinc-400 text-base font-normal leading-normal">
              {feature}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PricingCard;

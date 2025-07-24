import { useNavigate } from "react-router-dom"

function PricingCard({ title, price, priceUnit, buttonText, features, link }) {
  const navigate = useNavigate()

  return (
    <div className="bg-zinc-800 rounded-lg p-8">
      <div className="text-left mb-8">
        <h3 className="text-2xl font-bold text-zinc-400 mb-4">{title}</h3>
        <div className="mb-6">
          <span className="text-5xl font-bold text-zinc-50">{price}</span>
          {priceUnit && <span className="text-base font-medium text-zinc-400 ml-2">{priceUnit}</span>}
        </div>
        <button
          onClick={() => navigate(link)}
          className="w-full py-3 px-6 rounded-lg font-bold bg-zinc-50 text-xl text-zinc-900 hover:bg-gray-300 transition-colors"
        >
          {buttonText}
        </button>
      </div>

      <div className="space-y-4">
        {features.map((feature, index) => (
          <div key={index} className="text-left text-base font-normal text-zinc-400">
            {feature}
          </div>
        ))}
      </div>
    </div>
  )
}

export default PricingCard

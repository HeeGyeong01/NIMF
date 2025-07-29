import { useNavigate } from 'react-router-dom'
import React, {useState} from 'react'
import PresetModal from '@/modals/PresetModal'
import FilteringSettingModal from '@/modals/FilteringSettingModal'

function Home() {
  const navigate = useNavigate()
  const [isPresetOpen, setIsPresetOpen] = useState(false)
  const [isFilteringSettingOpen, setIsFilteringSettingOpen] = useState(false)
  return (
    <div>
      <h1 className="text-4xl text-red-500">Home Page</h1>
      <button onClick={() => navigate('/studio')}>Go to Studio</button>
      <button onClick={() => navigate('/login')}>Go to Login</button>
      {/* <button onClick={() => navigate('/pricing')}>Go to Pricing</button> */}
      <button onClick={() => setIsPresetOpen(true)}>모달 열기</button>
      <PresetModal
        isOpen={isPresetOpen}
        onClose={() => setIsPresetOpen(false)}
        name = "SSAFY"
      />
      <button onClick={() => setIsFilteringSettingOpen(true)}>filtering setting 열기</button>
      <FilteringSettingModal
        isOpen={isFilteringSettingOpen}
        onClose={() => setIsFilteringSettingOpen(false)}  // 모달 닫는 함수 (모달이 열렸는지 아닌지의 state 값을 반영)
        name = "SSAFY"
      />
      
    </div>
  )
}

export default Home
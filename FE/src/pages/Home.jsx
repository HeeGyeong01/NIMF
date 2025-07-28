import { useNavigate } from 'react-router-dom'
import React, {useState} from 'react'
import PresetModal from '../components/Modal/PresetModal'

function Home() {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div>
      <h1 className="text-4xl text-red-500">Home Page</h1>
      <button onClick={() => navigate('/studio')}>Go to Studio</button>
      <button onClick={() => navigate('/login')}>Go to Login</button>
      <button onClick={() => navigate('/pricing')}>Go to Pricing</button>
      <button onClick={() => setIsOpen(true)}>모달 열기</button>
      <PresetModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        name = "SSAFY"
      />
    </div>
  )
}

export default Home
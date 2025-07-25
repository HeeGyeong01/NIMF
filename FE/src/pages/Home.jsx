import { useNavigate } from 'react-router-dom'

function Home() {
  const navigate = useNavigate()

  return (
    <div>
      <h1>Home Page</h1>
      <button onClick={() => navigate('/studio')}>Go to Studio</button>
      <button onClick={() => navigate('/login')}>Go to Login</button>
      <button onClick={() => navigate('/pricing')}>Go to Pricing</button>
    </div>
  )
}

export default Home
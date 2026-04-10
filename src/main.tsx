import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// No StrictMode — prevents double-mounting issues with SpeechRecognition
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)

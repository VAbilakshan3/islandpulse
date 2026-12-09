import {StrictMode, Component, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {MotionConfig} from 'motion/react';
import './i18n';
import './style.css';
import App from './App';

class ErrorBoundary extends Component<{children:ReactNode},{error:boolean}> {
  state={error:false};
  static getDerivedStateFromError(){return {error:true};}
  render(){return this.state.error?<main className="wrap page"><h1>IslandPulse couldn’t load this page</h1><p>Refresh the page or return to the homepage.</p><a className="button" href={import.meta.env.BASE_URL}>Go to homepage</a></main>:this.props.children;}
}
createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary><MotionConfig reducedMotion="user"><BrowserRouter basename={import.meta.env.BASE_URL}><App/></BrowserRouter></MotionConfig></ErrorBoundary></StrictMode>);

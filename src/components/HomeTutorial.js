import { useState } from 'react';
import { Play } from 'lucide-react';
import { usePwa } from '../lib/pwa';

const videoUrl = '/media/tutorial-bibliavida-v2.mp4';
const posterUrl = '/media/tutorial-bibliavida-v2.jpg';

export default function HomeTutorial() {
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const { online } = usePwa();

  return <section className="home-tutorial" aria-labelledby="tutorial-title">
    <div className="home-tutorial-copy">
      <p className="home-eyebrow">NOVO POR AQUI?</p>
      <h2 id="tutorial-title">Conheça o BíbliaVida</h2>
      <p>Veja como usar o aplicativo e dar os primeiros passos na sua jornada de leitura.</p>
      <span className="home-tutorial-duration">Tutorial em vídeo · 2 minutos</span>
      {!online && <p className="home-tutorial-note" role="status">Conecte-se à internet para assistir ao tutorial. A leitura offline continua disponível.</p>}
    </div>
    <div className="home-tutorial-player">
      {started ? <>
        <video controls autoPlay playsInline preload="none" poster={posterUrl}
          aria-label="Tutorial de como usar o BíbliaVida" onError={() => setFailed(true)}>
          <source src={videoUrl} type="video/mp4" />
          Seu navegador não suporta a reprodução deste vídeo.
        </video>
        {failed && <p className="home-tutorial-error" role="alert">Não foi possível reproduzir o vídeo. <a href={videoUrl}>Abrir tutorial em outra tela</a></p>}
      </> : <button type="button" className="home-tutorial-cover" disabled={!online}
        onClick={() => setStarted(true)} aria-label="Assistir tutorial do BíbliaVida">
        <img src={posterUrl} alt="" loading="lazy" decoding="async" width="900" height="506" />
        <span className="home-tutorial-play"><Play size={24} fill="currentColor" aria-hidden="true" /></span>
        <span className="home-tutorial-watch">Assistir tutorial</span>
      </button>}
    </div>
  </section>;
}

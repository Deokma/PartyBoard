import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/lora/700.css';
import '@fontsource/lora/600-italic.css';
import '@fontsource-variable/nunito-sans';
import {games, gamePath} from '../catalog';
import {GameIcon} from '../GameIcon';
import trailer from './partyboard-friends.mp4';
import english from './trailer.en.vtt?url';
import './intro.css';

const home = import.meta.env.BASE_URL;
const icons = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  play: 'M6 4.7a1 1 0 0 1 1.5-.9l13 7.3a1 1 0 0 1 0 1.8l-13 7.3a1 1 0 0 1-1.5-.9z',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c-5.8 5-5.8 15 0 20 5.8-5 5.8-15 0-20',
  close: 'M5 5l14 14M5 19 19 5',
  group: 'M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20a7 6 0 0 1 14 0m0-16c4 1 4 7 0 8m2 3q4 1 4 5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  screen: 'M4 4h16a2 2 0 0 1 2 2v10H2V6a2 2 0 0 1 2-2ZM12 16v4m-5 0h10',
  phone: 'M7 2h10q1 0 1 2v16q0 2-1 2H7q-1 0-1-2V4q0-2 1-2m4 17h2m-3-14h4',
  dice: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.4m7.6 8h.4M12 12h.4',
};
function Icon({name}: {name: keyof typeof icons}) {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill={name==='play'?'currentColor':'none'}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}

function Brand() {
  return <a className="brand" href="#top"><span aria-hidden="true" />PartyBoard</a>;
}

const steps = [
  {icon:'screen', title:['Создайте комнату', 'Create a room'], text:[
    'Откройте PartyBoard на телевизоре или ноутбуке и выберите игру.',
    'Open PartyBoard on a TV or laptop and choose a game.']},
  {icon:'phone', title:['Подключите телефоны', 'Connect your phones'], text:[
    'Каждый игрок сканирует QR-код на экране или вводит код комнаты в браузере.',
    'Scan the QR code on the shared screen or enter the room code in your phone’s browser.']},
  {icon:'dice', title:['Делайте ходы', 'Make your moves'], text:[
    'Когда все готовы, ведущий запускает партию. Выбирайте действия на телефоне и следите за игрой на общем экране.',
    'Once everyone is ready, the host starts the game. Play from your phone and watch the action on the shared screen.']},
] as const;

function Intro() {
  const [en, setEnglish] = useState(() => {
    try { return localStorage.getItem('partyboard.language') === 'en'; } catch { return false; }
  });
  const lang = en ? 1 : 0;
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const play = en ? 'Play now' : 'Играть';
  const trailerTitle = en ? 'Watch trailer' : 'Смотреть трейлер';
  const gamesTitle = en ? 'Games' : 'Игры';
  const how = en ? 'How to play' : 'Как играть';
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'ru';
    document.title = en ? 'PartyBoard — one screen, all your friends' : 'PartyBoard — один экран, вся компания';
    try { localStorage.setItem('partyboard.language', en ? 'en' : 'ru'); } catch { /* Private browsing. */ }
  }, [en]);

  function openTrailer() {
    const player = video.current!;
    setFailed(false);
    dialog.current!.showModal();
    player.src = trailer;
    // Keep playback in the click gesture so that mobile browsers allow sound.
    void player.play().catch(() => { /* Manual controls remain available. */ });
  }
  function stopTrailer() {
    const player = video.current!;
    player.pause();
    player.removeAttribute('src');
    player.load();
  }

  return <>
    <header id="top" className="wrap masthead">
      <Brand />
      <nav aria-label={en ? 'Main navigation' : 'Основная навигация'}>
        <button onClick={openTrailer} aria-haspopup="dialog">{en ? 'Trailer' : 'Трейлер'}</button>
        <a href="#games">{gamesTitle}</a>
        <a href="#how">{how}</a>
      </nav>
      <div className="actions">
        <button className="locale" onClick={() => setEnglish(!en)} aria-label={en ? 'Переключить на русский' : 'Switch to English'}>
          <Icon name="globe" />{en ? 'EN' : 'RU'}
        </button>
        <a className="pill header-play" href={home}>{play} <Icon name="arrow" /></a>
      </div>
    </header>
    <main>
      <section className="hero" aria-labelledby="headline">
        <div className="world" aria-hidden="true">
          <img src={home + 'game-night.webp'} fetchPriority="high" width="1837" height="856" alt="" />
          <span className="embers"><i/><i/><i/><i/><i/><i/></span>
        </div>
        <div className="wrap">
          <div className="pitch">
            <p className="kicker">{en ? 'Board games in your browser' : 'Настольные игры в браузере'}</p>
            <h1 id="headline">{en ? 'One screen.' : 'Один экран.'}<br />
              <em>{en ? 'All your friends.' : 'Вся компания.'}</em>
            </h1>
            <p className="summary">{en
              ? 'Gather around a TV or laptop. Everyone makes their moves from their own phone.'
              : 'Соберитесь у телевизора или ноутбука. Делайте ходы со своих телефонов.'}</p>
            <button className="pill watch" onClick={openTrailer} aria-haspopup="dialog">
              <Icon name="play" />{trailerTitle}<span>0:39</span>
            </button>
          </div>
        </div>
      </section>
      <section className="wrap library" id="games" aria-labelledby="games-title">
        <div className="shelf-heading">
          <h2 id="games-title">{en ? 'Choose your game' : 'Во что сыграем?'}</h2>
          <div className="facts">
            <span><Icon name="group"/>{en ? '2–5 players' : '2–5 игроков'}</span>
            <span><Icon name="clock"/>{en ? '15–45 min' : '15–45 минут'}</span>
          </div>
        </div>
        <div className="games">
          {games.map(game => <a className="cover" href={home + '#' + gamePath(game)} key={game.id}>
            <img src={game.thumb} alt="" width="510" height="340" loading="lazy" />
            <div className="cover-copy">
              <h3>{game.name}</h3>
              <span><GameIcon id={game.id}/>{game.genre[lang]}</span>
            </div>
            <span className="go"><Icon name="arrow" /></span>
          </a>)}
        </div>
      </section>
      <section className="guide wrap" id="how" aria-labelledby="how-title">
        <h2 id="how-title">{how}</h2>
        <ol>
          {steps.map(step => <li key={step.icon}>
            <span className="medallion"><Icon name={step.icon} /></span>
            <h3>{step.title[lang]}</h3>
            <p>{step.text[lang]}</p>
          </li>)}
        </ol>
        <div className="end-actions">
          <a className="pill primary" href={home}>{en ? 'Choose a game' : 'Выбрать игру'} <Icon name="arrow"/></a>
          <a className="pill join" href={home + '#/join'}>{en ? 'Join with a code' : 'Войти по коду'}</a>
        </div>
      </section>
    </main>
    <footer className="wrap">
      <Brand/>
      <a href="#top">{en ? 'Back to top' : 'Наверх'} <Icon name="arrow"/></a>
    </footer>
    <dialog aria-label={trailerTitle + ' · PartyBoard'} ref={dialog} onClose={stopTrailer}
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="cinema">
        <button className="dismiss" aria-label={en ? 'Close trailer' : 'Закрыть трейлер'} onClick={() => dialog.current?.close()}><Icon name="close"/></button>
        <video ref={video} controls playsInline preload="none" aria-label="PartyBoard" hidden={failed}
          onError={e => { if (e.currentTarget.hasAttribute('src')) setFailed(true); }}>
          {en && <track kind="subtitles" src={english} srcLang="en" label="English" default/>}
        </video>
        {failed && <div className="fallback" role="alert">
          <p>{en ? 'Could not play the trailer.' : 'Не удалось воспроизвести трейлер.'}</p>
          <a className="pill primary" href={trailer}>{en ? 'Open MP4' : 'Открыть MP4'}</a>
        </div>}
      </div>
    </dialog>
  </>;
}

createRoot(document.getElementById('root')!).render(<Intro />);

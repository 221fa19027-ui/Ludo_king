import React, { useState } from 'react';
import Board from './Board';

const MODEL = 'c128e79799df4f818f1b67922d581027';
const SOURCE = 'https://sketchfab.com/3d-models/ludo-board-' + MODEL;
const EMBED = 'https://sketchfab.com/models/' + MODEL + '/embed';

function Attribution() {
 return <a className="model-credit" href={SOURCE} target="_blank" rel="noreferrer">
  Ludo board by HimanshuSeekhoBecho on Sketchfab
 </a>;
}

function ModelFrame({hero = false}) {
 const options = hero
  ? '?autostart=1&ui_controls=0&ui_infos=0&ui_hint=0&transparent=1'
  : '?autostart=1';
 return <div className={'model-viewer ' + (hero ? 'model-hero' : '')}>
  <iframe title="Ludo board 3D model by HimanshuSeekhoBecho"
   src={EMBED + options} allow="autoplay; fullscreen; xr-spatial-tracking"
   allowFullScreen />
  <Attribution />
 </div>;
}

export function HeroModel() {
 const [preview, setPreview] = useState(false);
 return <div className="hero-art hero-model">
  {preview ? <>
   <ModelFrame hero />
   <button className="model-close" onClick={() => setPreview(false)}>Close 3D</button>
  </> : <>
   <div className="table-orbit table-orbit-one" />
   <div className="table-orbit table-orbit-two" />
   <div className="table-board" aria-hidden="true"><Board decorative /></div>
   <button className="model-open" onClick={() => setPreview(true)}>Explore 3D model</button>
  </>}
 </div>;
}

export function GameBoardView({players = [], ...props}) {
 const [preview, setPreview] = useState(false);
 const seat = color => {
  const piece = props.game?.players.find(p => p.color === color);
  const player = players.find(p => p.id === piece?.id);
  const active = piece && props.game.players[props.game.turn]?.id === piece.id;
  return <div className={'table-seat seat-' + color + (active ? ' seat-active' : '')}>
   <span className="seat-marker" aria-hidden="true" />
   <span>{player?.username || 'Open seat'}{piece?.forfeited ? <small>Left game</small> : piece?.tokens.every(v=>v===56) ? <small>Finished</small> : active && <small>Playing</small>}</span>
  </div>;
 };
 return <section className="panel board-panel">
  <div className="board-view-switch" aria-label="Board view">
   <button className={!preview ? 'selected' : ''} aria-pressed={!preview}
    onClick={() => setPreview(false)}>Play board</button>
   <button className={preview ? 'selected' : ''} aria-pressed={preview}
    onClick={() => setPreview(true)}>3D model</button>
  </div>
  {!preview && <div className="table-seats">{seat('green')}{seat('yellow')}</div>}
  {preview ? <><ModelFrame /><p className="model-note">Explore the model here. Switch to Play board to move your tokens.</p></>
   : <Board {...props} />}
  {!preview && <div className="table-seats">{seat('red')}{seat('blue')}</div>}
 </section>;
}

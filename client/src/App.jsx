import React,{useCallback,useEffect,useRef,useState} from 'react';
import {BrowserRouter,Routes,Route,NavLink,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {io} from 'socket.io-client';
import {LayoutGrid,Trophy,History,BookOpen,UserRound,Users,Plus,ArrowRight,Copy,Link2,LogOut,Gamepad2,ChartNoAxesColumn,Target,Crown,Wifi,Menu,X,Send,Smile,Play,RotateCcw,DoorOpen,Check,ChevronRight,Hash,LoaderCircle,Bot,Volume2,VolumeX} from 'lucide-react';
import {unlockSounds,playGameSound} from './gameSounds';
import {BrandMark} from './Board';
import {HeroModel,GameBoardView} from './SketchfabBoard';
import './styles.css';
const socket=io({autoConnect:true});
const avatars=['fox','owl','panda','tiger','rabbit','bear','cat','frog'];
const avatarEmoji={fox:'🦊',owl:'🦉',panda:'🐼',tiger:'🐯',rabbit:'🐰',bear:'🐻',cat:'🐱',frog:'🐸'};
const avatarColors=['#ffdfbc','#e1d5ff','#d6efdc','#ffe7a7','#fbd6e6','#e8d8c6','#d4e7ff','#d5efba'];
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
function store(key,v){if(v===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(v))}
async function api(url,options={}){const r=await fetch('/api'+url,{...options,headers:{'Content-Type':'application/json',...options.headers}});const data=await r.json().catch(()=>({error:'Server unavailable.'}));if(!r.ok)throw Error(data.error||'Request failed.');return data}
function emit(event,data={}){return new Promise((resolve,reject)=>{if(!socket.connected)return reject(Error('Connecting to the server. Try again shortly.'));socket.timeout(8000).emit(event,data,(err,res)=>err?reject(Error('The server did not respond.')):res?.ok?resolve(res.data):reject(Error(res?.error||'Action failed.')));})}
function Avatar({name='fox',size=44}){return <span className="avatar" style={{width:size,height:size,background:avatarColors[avatars.indexOf(name)]||avatarColors[0],fontSize:size*.56}} aria-label={name+' avatar'}>{avatarEmoji[name]||avatarEmoji.fox}</span>}
const nav=[['/','Play lobby',LayoutGrid],['/leaderboard','Leaderboard',Trophy],['/history','Game history',History],['/rules','How to play',BookOpen],['/profile','My profile',UserRound]];
function Shell(){
 const [soundEnabled,setSoundEnabled]=useState(()=>read('ludo-sound')!==false);
 const soundRef=useRef(soundEnabled);
 soundRef.current=soundEnabled;
 useEffect(()=>{
  window.addEventListener('pointerdown',unlockSounds);
  window.addEventListener('keydown',unlockSounds);
  return()=>{window.removeEventListener('pointerdown',unlockSounds);window.removeEventListener('keydown',unlockSounds)};
 },[]);
 function toggleSound(){
  const enabled=!soundRef.current;
  soundRef.current=enabled;setSoundEnabled(enabled);store('ludo-sound',enabled);
  if(enabled){unlockSounds();setTimeout(()=>playGameSound('dice'),100);}
 }
 const [guest,setGuest]=useState(()=>read('ludo-guest')),[room,setRoom]=useState(null),[messages,setMessages]=useState([]),[online,setOnline]=useState(false),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[menu,setMenu]=useState(false),[stats,setStats]=useState(null),[busy,setBusy]=useState(false),[playerCount,setPlayerCount]=useState(0),[lastDice,setLastDice]=useState(null);
 const navigate=useNavigate(),pending=useRef(null),guestRef=useRef(guest),toastTimer=useRef(null);
 guestRef.current=guest;
 const notify=useCallback(msg=>{setToast(msg);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4000)},[]);
 const fail=e=>notify(e.message);
 const refresh=useCallback(()=>{if(guestRef.current)api('/players/'+guestRef.current.id).then(setStats).catch(()=>{});},[]);
 useEffect(()=>{refresh()},[guest,refresh]);
 useEffect(()=>{
  const connect=async()=>{setOnline(true);try{if(guestRef.current)await emit('guest:attach',{id:guestRef.current.id});const c=read('ludo-room');if(c&&guestRef.current){let d=await emit('room:join',{code:c});setRoom(d.room);setMessages(d.messages);}}catch(e){notify(e.message)}};
  const update=r=>{setRoom(r);if(r.status==='finished')refresh()};
  const chat=m=>setMessages(old=>[...old,m].slice(-100));
  const disconnect=()=>setOnline(false);
  const dice=({value})=>{setLastDice(value);if(soundRef.current)playGameSound('dice')};socket.on('game:diceResult',dice);
  const capture=()=>{if(soundRef.current)playGameSound('capture')};socket.on('game:capture',capture);
  const presence=({count})=>setPlayerCount(count);socket.on('club:presence',presence);
  socket.on('connect',connect);socket.on('disconnect',disconnect);socket.on('room:update',update);socket.on('chat:message',chat);
  if(socket.connected)connect();
  return()=>{socket.off('game:diceResult',dice);socket.off('game:capture',capture);socket.off('club:presence',presence);socket.off('connect',connect);socket.off('disconnect',disconnect);socket.off('room:update',update);socket.off('chat:message',chat)};
 },[notify,refresh]);
 async function act(event,data={}){try{return await emit(event,data)}catch(e){fail(e);throw e}}
 function needGuest(fn){if(guestRef.current){fn().catch(fail)}else{pending.current=fn;setModal('guest')}}
 async function enterRoom(c,create=false){
  const r=await act(create?'room:create':'room:join',create?{}:{code:c});
  const obj=create?r:r.room;setRoom(obj);setMessages(create?[]:r.messages);store('ludo-room',obj.code);navigate('/room/'+obj.code);
 }
 async function login(name,avatar){
  setBusy(true);try{let g=await api('/guest/login',{method:'POST',body:JSON.stringify({username:name,avatar})});await emit('guest:attach',{id:g.id});guestRef.current=g;setGuest(g);store('ludo-guest',g);setModal(null);let fn=pending.current;pending.current=null;if(fn)await fn();}catch(e){fail(e)}finally{setBusy(false)}
 }
 async function enterPractice(opponents){
  const r=await act('room:practice',{opponents});setRoom(r);setMessages([]);store('ludo-room',r.code);navigate('/room/'+r.code);
 }
 async function leave(){await act('room:leave');setRoom(null);setMessages([]);store('ludo-room',null);navigate('/');}
 async function copy(value){try{await navigator.clipboard.writeText(value);notify('Copied to clipboard.')}catch{notify('Clipboard unavailable. Copy the room code manually.')}}
 const ctx={lastDice,playerCount,guest,setGuest,room,setRoom,messages,online,stats,notify,act,needGuest,enterRoom,enterPractice,leave,copy,refresh,navigate,openGuest:()=>{pending.current=null;setModal('guest')}};
 return <div className="app">
 <aside className={'sidebar '+(menu?'shown':'')}>
 <NavLink to="/" className="brand" onClick={()=>setMenu(false)}><BrandMark/><span>Ludo<span className="brand-light">Club</span></span></NavLink>
 <div className="nav-label">YOUR CLUB</div>
 <nav>{nav.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setMenu(false)} className={({isActive})=>'nav-link '+(isActive?'active':'')}><Icon size={20} strokeWidth={1.9}/>{label}</NavLink>)}</nav>
 <div className="side-bottom"><div className="side-rule"/><button className="side-profile" onClick={()=>{setMenu(false);guest?navigate('/profile'):setModal('guest')}}><Avatar name={guest?.avatar} size={42}/><span><strong>{guest?.username||'Guest player'}</strong><small>{guest?'Guest account':'Set up your player'}</small></span><ChevronRight size={17}/></button></div>
 </aside>
 {menu&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
 <main><header className="topbar"><div className="top-title"><button className="menu-btn" onClick={()=>setMenu(!menu)} aria-label="Open navigation"><Menu size={22}/></button><span>Club lounge</span><ChevronRight size={16}/><b>Play space</b></div><div className="top-actions"><span className={'connection '+(online?'':'offline')}><i/>{online?'Connected':'Connecting'}</span><button className="sound-toggle" onClick={toggleSound} aria-label={soundEnabled?'Mute game sounds':'Enable game sounds'} title={soundEnabled?'Mute game sounds':'Enable game sounds'} aria-pressed={soundEnabled}>{soundEnabled?<Volume2 size={19}/>:<VolumeX size={19}/>}</button><button className="top-avatar" onClick={()=>guest?navigate('/profile'):setModal('guest')} aria-label="Open player profile"><Avatar name={guest?.avatar} size={36}/></button></div></header>
 <div className="content"><Routes>
 <Route path="/" element={<Dashboard ctx={ctx}/>}/><Route path="/join" element={<Join ctx={ctx}/>}/><Route path="/practice" element={<Practice ctx={ctx}/>}/><Route path="/room/:code" element={<RoomPage ctx={ctx}/>}/><Route path="/leaderboard" element={<Leaderboard ctx={ctx}/>}/><Route path="/history" element={<HistoryPage ctx={ctx}/>}/><Route path="/profile" element={<Profile ctx={ctx}/>}/><Route path="/rules" element={<Rules/>}/><Route path="*" element={<Dashboard ctx={ctx}/>}/>
 </Routes></div></main>
 {modal==='guest'&&<GuestModal close={()=>{setModal(null);pending.current=null}} login={login} busy={busy}/>}
 {toast&&<div className="toast" role="status">{toast}</div>}
 </div>
}
function GuestModal({close,login,busy}){
 const [name,setName]=useState(''),[avatar,setAvatar]=useState('fox');
 return <div className="overlay" onMouseDown={close}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="guest-title" onMouseDown={e=>e.stopPropagation()}>
 <button className="close" aria-label="Close" onClick={close}><X size={20}/></button><BrandMark/><h2 id="guest-title">Meet your player</h2><p>Choose a name and avatar to enter the club.</p>
 <form onSubmit={e=>{e.preventDefault();login(name,avatar)}}><label htmlFor="guest-name">Player name</label><input id="guest-name" autoFocus required minLength={2} maxLength={20} value={name} onChange={e=>setName(e.target.value)} placeholder="Your player name"/>
 <label>Choose an avatar</label><div className="avatar-grid">{avatars.map(a=><button type="button" aria-label={a} aria-pressed={avatar===a} className={avatar===a?'chosen':''} key={a} onClick={()=>setAvatar(a)}><Avatar name={a} size={44}/></button>)}</div>
 <button className="primary wide" disabled={busy}>{busy?'Creating player…':'Continue to the club'} <ArrowRight size={18}/></button></form></section></div>
}
function Dashboard({ctx:c}){
 const {guest,stats}=c;
 const create=()=>c.needGuest(()=>c.enterRoom(null,true));
 const join=()=>c.navigate('/join');
 const [leaders,setLeaders]=useState([]),[history,setHistory]=useState([]);
 useEffect(()=>{api('/leaderboard?period=week').then(setLeaders).catch(()=>{});if(guest)api('/players/'+guest.id+'/history').then(setHistory).catch(()=>{});},[guest,stats]);
 return <>
 <div className="page-heading"><div><h1>Play lobby</h1><p>Your space for a classic game night.</p></div><span className="lobby-presence"><i/> {c.playerCount} players online</span></div>
 <section className="hero"><div className="hero-copy"><div className="hero-tag"><span/> CLASSIC LUDO</div><h2>Bring your friends<br/>to the board.</h2><p>Create a private room or join your friends for a real-time game of Ludo.</p>
 <div className="hero-actions"><button className="primary" onClick={create}><Plus size={19}/> Create game</button><button className="secondary-light" onClick={join}><DoorOpen size={18}/> Join game</button><button className="secondary-light" onClick={()=>c.navigate('/practice')}><Bot size={18}/> Play vs AI</button></div></div>
 <HeroModel/></section>
 {read('ludo-room')&&<div className="resume"><span>You have a saved room.</span><button onClick={()=>c.navigate('/room/'+read('ludo-room'))}>Resume game <ArrowRight size={16}/></button></div>}
 <div className="section-heading"><h2>Player overview</h2><span>Lifetime statistics</span></div>
 <div className="stats-grid">{[[Gamepad2,'Games played',stats?.gamesPlayed||0,'purple'],[Trophy,'Total wins',stats?.wins||0,'gold'],[Target,'Win rate',(stats?.winPercentage||0)+'%','mint']].map(([Icon,label,value,color])=><div className="stat-card" key={label}><span className={'stat-icon '+color}><Icon size={23}/></span><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>
 <div className="dashboard-grid"><section className="panel"><div className="panel-head"><h2>Recent matches</h2><button className="text-link" onClick={()=>c.navigate('/history')}>View history <ArrowRight size={15}/></button></div>
 {history.length?history.slice(0,3).map(g=><MatchRow key={g.gameId} game={g} id={guest?.id}/>):<div className="empty"><span className="empty-icon"><History size={26}/></span><strong>No matches yet</strong><p>Your completed games will appear here.</p></div>}</section>
 <section className="panel"><div className="panel-head"><h2>Weekly leaderboard</h2><button className="text-link" onClick={()=>c.navigate('/leaderboard')}>View all <ArrowRight size={15}/></button></div>
 {leaders.length?leaders.slice(0,3).map((p,i)=><div className="rank-row" key={p.id}><b>#{i+1}</b><Avatar name={p.avatar} size={34}/><strong>{p.username}</strong><span>{p.points} pts</span></div>):<div className="empty"><span className="empty-icon trophy"><Trophy size={26}/></span><strong>Be the first to rank</strong><p>Win a game to earn leaderboard points.</p></div>}</section></div>
 </>
}
function TurnTimer({deadline}){const [now,setNow]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t)},[]);return <small>Time remaining · {Math.max(0,Math.ceil((deadline-now)/1000))}s</small>}
function Dice({value=1}){const dots={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};return <span className="die">{Array.from({length:9},(_,i)=><i key={i} className={dots[value]?.includes(i)?'pip':''}/>)}</span>}
function Practice({ctx:c}){
 const [count,setCount]=useState(1);
 return <div className="narrow"><div className="page-heading"><div><h1>Play vs AI</h1><p>Practice against the neural-network player.</p></div></div>
 <section className="panel form-panel"><span className="stat-icon purple"><Bot size={24}/></span>
 <h2 style={{marginTop:14}}>Choose opponents</h2><p>Practice matches do not affect the global leaderboard.</p>
 <div className="practice-choices">{[1,2,3].map(n=><button key={n} className={count===n?'chosen':''} aria-pressed={count===n} onClick={()=>setCount(n)}>{n} AI {n===1?'opponent':'opponents'}</button>)}</div>
 <button className="primary wide" onClick={()=>c.needGuest(()=>c.enterPractice(count))}>Start practice <ArrowRight size={18}/></button>
 </section></div>;
}
function Join({ctx:c}){
 const [params]=useSearchParams(),[code,setCode]=useState((params.get('code')||'').toUpperCase()),[preview,setPreview]=useState(null),[loading,setLoading]=useState(false);
 async function inspect(e){e.preventDefault();setLoading(true);try{setPreview(await emit('room:inspect',{code}));}catch(e){c.notify(e.message);setPreview(null)}finally{setLoading(false)}}
 return <div className="narrow"><div className="page-heading"><div><h1>Join a game</h1><p>Enter the six-character code shared by your host.</p></div></div><section className="panel form-panel">
 <span className="stat-icon purple"><Hash size={24}/></span><form onSubmit={inspect}><label htmlFor="room-code">Room code</label><input id="room-code" className="code-input" value={code} maxLength={6} minLength={6} required onChange={e=>{setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));setPreview(null)}} placeholder="ABC123"/><button className="primary wide" disabled={loading||code.length!==6}>{loading?'Checking…':'Find room'} <ArrowRight size={17}/></button></form>
 {preview&&<div className="preview"><h3>Room {preview.code}</h3><p>{preview.status} · {preview.available} slots available</p><div className="people">{preview.players.map((p,i)=><Avatar key={i} name={p.avatar} size={34}/>)}</div><button className="primary wide" disabled={preview.status!=='waiting'||!preview.available} onClick={()=>c.needGuest(()=>c.enterRoom(code))}>Join lobby <ArrowRight size={17}/></button></div>}</section></div>
}
function RoomPage({ctx:c}){
 const {code}=useParams(),[text,setText]=useState(''),[emoji,setEmoji]=useState(false);
 useEffect(()=>{if(!c.guest){c.notify('Set up a guest player to join this room.');return;}if(c.room?.code!==code&&c.online)c.enterRoom(code).catch(()=>{});},[code,c.guest,c.online,c.room?.code]);
 const r=c.room?.code===code?c.room:null;
 const call=(event,data)=>c.act(event,data).catch(()=>{});
 if(!c.guest)return <div className="panel form-panel"><h1>Join room {code}</h1><button className="primary" onClick={()=>c.needGuest(()=>c.enterRoom(code))}>Set up player</button></div>;
 if(!r)return <div className="panel form-panel"><p>Connecting to room {code}…</p><button className="primary" onClick={()=>c.enterRoom(code).catch(()=>{})}>Retry joining</button></div>;
 const g=r.game,turn=g?.players[g.turn],mine=turn?.id===c.guest.id;
 const legal=g?.dice?g.players[g.turn].tokens.flatMap((p,i)=>(p===-1?g.dice===6:p<56&&p+g.dice<=56)?[i]:[]):[];
 const send=async e=>{e.preventDefault();if(!text.trim())return;try{await c.act('chat:message',{message:text});setText('');setEmoji(false)}catch{}};
 return <>
 <div className="page-heading"><div><h1>{r.status==='waiting'?'Waiting lobby':r.status==='finished'?'Game results':'Ludo board'}</h1><p>Private room · {r.code}</p></div><div className="room-heading-actions">{r.status==='playing'&&<><button className="outline" onClick={()=>c.navigate('/')}>Club lobby</button><button className="outline leave-game" onClick={()=>{if(window.confirm('Leave this game? Your place will be forfeited.'))c.leave().catch(()=>{})}}><LogOut size={16}/> Leave game</button></>}<button className="outline" onClick={()=>c.copy(r.code)}><Copy size={17}/> {r.code}</button></div></div>
 {r.status==='waiting'?<section className="panel lobby"><div className="panel-head"><h2>Players</h2><span>{r.players.length} / 4 joined</span></div>
 <div className="slots">{['green','yellow','red','blue'].map(color=>{
 const colors=r.players.length===2?['red','yellow']:['red','green','yellow','blue'];
 const p=r.players[colors.indexOf(color)];
 return <div className={'slot '+(!p?'vacant':'')} key={color}>
  <span className={'slot-color seat-'+color}>{color}</span>
  {p?<><Avatar name={p.avatar} size={52}/><strong>{p.username}</strong><small>{p.id===r.hostId?'Host · ':''}{p.connected?'Connected':'Disconnected'}</small></>:<><span className="vacant-icon"><Plus/></span><strong>Open slot</strong><small>Waiting for a player</small></>}
 </div>
})}</div>
 <div className="lobby-actions"><button className="outline" onClick={()=>c.copy(location.origin+'/join?code='+r.code)}><Link2 size={17}/> Copy invite link</button>{r.hostId===c.guest.id&&<button className="primary" disabled={r.players.length<2||r.players.some(p=>!p.connected)} onClick={()=>call('game:start')}><Play size={17}/> Start game</button>}<button className="outline" onClick={()=>c.leave().catch(()=>{})}><LogOut size={17}/> Leave room</button></div></section>
 :r.status==='finished'?<section className="panel form-panel"><span className="stat-icon gold"><Trophy/></span><h2>{g.winnerId?(r.players.find(p=>p.id===g.winnerId)?.username||'Player')+' wins!':'Match ended'}</h2><p>Rematch votes {r.rematch.length} / {r.players.filter(p=>!p.left).length}</p><h3>Final standings</h3><div className="standings">{[...g.players].sort((a,b)=>g.rankings?.length?g.rankings.indexOf(a.id)-g.rankings.indexOf(b.id):(b.id===g.winnerId)-(a.id===g.winnerId)||b.tokens.reduce((s,v)=>s+Math.max(0,v),0)-a.tokens.reduce((s,v)=>s+Math.max(0,v),0)).map((p,i)=>{const u=r.players.find(x=>x.id===p.id);return <div className="rank-row" key={p.id}><b>#{i+1}</b><Avatar name={u?.avatar} size={32}/><strong>{u?.username||p.color}</strong>{r.rematch.includes(p.id)&&<Check size={16}/>}</div>})}</div><div className="lobby-actions"><button className="primary" disabled={r.players.filter(p=>!p.left).length<2} onClick={()=>call('game:rematch',{accept:!r.rematch.includes(c.guest.id)})}><RotateCcw size={17}/>{r.rematch.includes(c.guest.id)?'Cancel vote':'Play again'}</button><button className="outline" onClick={()=>c.leave().catch(()=>{})}>Leave room</button></div></section>
 :<div className="game-layout"><GameBoardView players={r.players} game={g} mine={mine} legal={legal} onToken={token=>call('game:moveToken',{token})}/><section className="panel turn-panel"><h2>{mine?'Your turn':turn?.color+'’s turn'}</h2><p>{g.dice?'Select a highlighted token.':mine?'Roll the dice to play.':'Waiting for the active player.'}</p><Dice key={g.dice||c.lastDice||1} value={g.dice||c.lastDice||1}/><button className="primary wide" disabled={!mine||g.dice!==null} onClick={()=>call('game:rollDice')}>Roll dice</button><TurnTimer deadline={g.deadline}/><div className="player-list">{r.players.map(p=><div className="rank-row" key={p.id}><Avatar name={p.avatar} size={34}/><strong>{p.username}</strong><span>{p.left?'Left game':g.players.find(x=>x.id===p.id)?.tokens.every(v=>v===56)?'Finished':p.id===turn?.id?'Playing':p.connected?'Online':'Away'}</span></div>)}</div></section></div>}
 <section className="panel chat-panel"><div className="panel-head"><h2>Room chat</h2><button className="outline" onClick={()=>setEmoji(!emoji)} aria-label="Choose emoji"><Smile size={18}/></button></div>
 <div className="chat-messages">{c.messages.length?c.messages.map((m,i)=><div className="chat-line" key={m._id||i}><Avatar name={m.avatar} size={30}/><span><b>{m.username}</b> <small>{new Date(m.createdAt).toLocaleTimeString()}</small><br/>{m.message}</span></div>):<p>No messages yet. Say hello to the room.</p>}</div>
 {emoji&&<div className="emoji-picker">{['😀','😂','🎉','👏','👍','❤️'].map(e=><button key={e} onClick={()=>setText(t=>(t+e).slice(0,300))}>{e}</button>)}</div>}
 <form className="chat-form" onSubmit={send}><input aria-label="Chat message" maxLength={300} value={text} onChange={e=>setText(e.target.value)} placeholder="Write a message…"/><button className="primary" aria-label="Send message"><Send size={18}/></button></form></section>
 </>
}
function MatchRow({game:g,id}){return <div className="rank-row"><span className={'stat-icon '+(g.winnerId===id?'gold':'purple')}><Trophy size={18}/></span><strong>{g.winnerId===id?'Win':g.status==='abandoned'?'Ended':'Loss'}</strong><span>{new Date(g.completedAt).toLocaleDateString()}</span></div>}
function Leaderboard(){const [period,setPeriod]=useState('all'),[rows,setRows]=useState([]),[error,setError]=useState('');useEffect(()=>{api('/leaderboard?period='+period).then(setRows).catch(e=>setError(e.message))},[period]);return <><div className="page-heading"><div><h1>Leaderboard</h1><p>Rankings from completed games. Each win earns 10 points.</p></div></div><section className="panel"><div className="panel-head"><h2>Rankings</h2><select value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">Global</option><option value="week">Last 7 days</option></select></div>{error&&<p>{error}</p>}{rows.length?rows.map((p,i)=><div className="rank-row" key={p.id}><b>#{i+1}</b><Avatar name={p.avatar} size={38}/><strong>{p.username}</strong><span>{p.wins} wins · {p.winPercentage}% · {p.points} pts</span></div>):<div className="empty"><Trophy/><strong>No rankings yet</strong><p>Complete a game to appear here.</p></div>}</section></>}
function HistoryPage({ctx:c}){const [rows,setRows]=useState([]);useEffect(()=>{if(c.guest)api('/players/'+c.guest.id+'/history').then(setRows).catch(e=>c.notify(e.message))},[c.guest]);return <><div className="page-heading"><div><h1>Game history</h1><p>Your previous matches and results.</p></div></div><section className="panel">{rows.length?rows.map(g=><MatchRow key={g.gameId} game={g} id={c.guest?.id}/>):<div className="empty"><History/><strong>No matches yet</strong><p>Completed games will appear here.</p>{!c.guest&&<button className="primary" onClick={c.openGuest}>Set up player</button>}</div>}</section></>}
function Profile({ctx:c}){const [name,setName]=useState(c.guest?.username||''),[avatar,setAvatar]=useState(c.guest?.avatar||'fox');
 async function save(e){e.preventDefault();try{const g=await api('/players/'+c.guest.id,{method:'PUT',body:JSON.stringify({username:name,avatar})});c.setGuest(g);store('ludo-guest',g);c.refresh();c.notify('Profile saved.')}catch(e){c.notify(e.message)}}
 return <><div className="page-heading"><div><h1>My profile</h1><p>Manage your club player.</p></div></div>{c.guest?<section className="panel form-panel"><Avatar name={avatar} size={64}/><form onSubmit={save}><label>Player name</label><input required minLength={2} maxLength={20} value={name} onChange={e=>setName(e.target.value)}/><label>Avatar</label><div className="avatar-grid">{avatars.map(a=><button type="button" key={a} aria-label={a} aria-pressed={a===avatar} className={a===avatar?'chosen':''} onClick={()=>setAvatar(a)}><Avatar name={a}/></button>)}</div><button className="primary wide">Save profile</button></form><p className="id-line">Player ID: {c.guest.id}</p><p>Games {c.stats?.gamesPlayed||0} · Wins {c.stats?.wins||0} · Losses {c.stats?.losses||0}</p></section>:<button className="primary" onClick={c.openGuest}>Set up player</button>}</>
}
function Rules(){return <><div className="page-heading"><div><h1>How to play</h1><p>Classic Ludo rules for two to four players.</p></div></div><section className="panel rules">{[['Set up','Each player has four tokens in their yard. The first player rolls the die.'],['Enter the board','Roll a six to move a token onto its starting square. A six grants another roll.'],['Move and capture','Choose a legal token and move it by the dice value. Landing on an opponent on an unsafe square sends that token back to its yard. Safe squares protect tokens.'],['Reach home','Complete the home lane with an exact roll. Capturing or reaching home grants another roll.'],['Win','The first player to bring all four tokens home wins. Turns last 30 seconds. An absent player has two minutes to reconnect before the match ends.']].map(([h,p],i)=><div key={h}><span>{i+1}</span><section><h3>{h}</h3><p>{p}</p></section></div>)}</section></>}
export default function App(){return <BrowserRouter><Shell/></BrowserRouter>}

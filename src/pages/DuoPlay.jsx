import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { db, ensureAuth } from '../lib/firebase';
import { collection, addDoc, query, where, onSnapshot, serverTimestamp, doc, updateDoc, getDocs, limit, orderBy } from 'firebase/firestore';
import { Send, CheckCircle2, ChevronLeft, Heart, Zap, Copy, Image as ImageIcon, X, AlertCircle, ShieldCheck, User } from 'lucide-react';

const IMGBB_API_KEY = import.meta.env.VITE_IMGBB_API_KEY;

export default function DuoPlay() {
  const { roomId } = useParams();
  const [user, setUser] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [nickname, setNickname] = useState(localStorage.getItem('duo_nickname') || '');
  const [tempNickname, setTempNickname] = useState('');
  const [challenges, setChallenges] = useState([]);
  const [formData, setFormData] = useState({ message: '', type: 'truth' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [responseImage, setResponseImage] = useState(null);
  const [activeResponse, setActiveResponse] = useState(null);
  const [responseText, setResponseText] = useState("");

  useEffect(() => {
    let unsubscribe = () => {};
    
    setLoading(true);
    setError(null);

    ensureAuth().then(async (u) => {
      setUser(u);
      
      try {
        // Query only the collection WE KNOW has permissions
        const q = query(
          collection(db, 'challenges'), 
          where('roomId', '==', roomId),
          where('isPrivate', '==', true)
        );

        unsubscribe = onSnapshot(q, (snapshot) => {
          const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          
          // 1. Identify Room Metadata (Ownership) from the feed itself
          const meta = docs.find(d => d.isRoomMeta);
          if (meta) {
            setRoomData(meta);
          } else {
            // Legacy / Missing meta - assume guest
            setRoomData({ creatorId: 'guest' });
          }

          // 2. Filter out meta doc and sort challenges in memory
          const visibleChallenges = docs.filter(d => !d.isRoomMeta)
                                       .sort((a, b) => {
                                         const tA = (a.timestamp?.toDate ? a.timestamp.toDate() : a.timestamp) || 0;
                                         const tB = (b.timestamp?.toDate ? b.timestamp.toDate() : b.timestamp) || 0;
                                         return tB - tA;
                                       });
          
          setChallenges(visibleChallenges);
          setLoading(false);
          setError(null);
        }, (err) => {
          console.error("Duo Room Sync Error:", err);
          setError(err.message);
          setLoading(false);
        });
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [roomId]);

  const handleJoin = (e) => {
    e.preventDefault();
    if (!tempNickname.trim()) return;
    setNickname(tempNickname);
    localStorage.setItem('duo_nickname', tempNickname);
  };

  const sendChallenge = async (e) => {
    e.preventDefault();
    if (!formData.message.trim()) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'challenges'), {
        roomId,
        isPrivate: true,
        from: nickname,
        fromId: user.uid,
        type: formData.type,
        message: formData.message,
        status: 'pending',
        timestamp: serverTimestamp()
      });
      setFormData({ ...formData, message: '' });
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSending(false);
    }
  };

  const handleRespond = async (challengeId) => {
    if (!responseText.trim() && !responseImage) return;
    setSending(true);
    try {
      let imageUrl = null;
      if (responseImage) {
        const fData = new FormData();
        fData.append("image", responseImage);
        const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
          method: "POST",
          body: fData
        });
        const data = await res.json();
        if (data.success) imageUrl = data.data.url;
      }

      await updateDoc(doc(db, 'challenges', challengeId), {
        status: 'completed',
        response: responseText,
        responseImage: imageUrl,
        respondedAt: new Date()
      });
      setActiveResponse(null);
      setResponseText("");
      setResponseImage(null);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSending(false);
    }
  };

  const copyToClipboard = (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text);
      alert("Copied!");
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "0";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        alert("Copied!");
      } catch (err) {
        console.error('Fallback copy failed', err);
      }
      document.body.removeChild(textArea);
    }
  };

  if (!nickname) {
    return (
      <div className="app-shell justify-center fade-in">
        <Heart className="text-primary mb-8" size={64} />
        <h1 style={{ fontSize: '3rem' }}>Join Room</h1>
        <p className="subtitle mx-auto text-center mb-8">Enter your nickname to enter Room {roomId}.</p>
        <div className="card">
          <input autoFocus placeholder="Your Nickname..." value={tempNickname} onChange={(e) => setTempNickname(e.target.value)} className="mb-4" />
          <button onClick={handleJoin} className="btn btn-reveal text-[12px]">JOIN DUO GAME</button>
        </div>
      </div>
    );
  }

  if (loading) return (
    <div className="app-shell justify-center">
      <Zap className="opacity-10 animate-pulse text-primary mb-6" size={80} />
      <span className="text-[12px] font-black uppercase opacity-20 tracking-widest text-center">Identifying Profile...</span>
    </div>
  );

  const isCreator = user && roomData && roomData.creatorId === user.uid;

  return (
    <div className="app-shell fade-in">
      <header style={{ width: '100%' }}>
         <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Link to="/" className="item-badge" style={{ background: '#000', border: '1px solid #333', textDecoration: 'none', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <ChevronLeft size={12} /> BACK TO DASHBOARD
            </Link>
         </div>
         <h1 style={{ fontSize: '3rem' }}>Duo Room</h1>
         <div className="item-badge" style={{ background: isCreator ? 'var(--primary)' : 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            {isCreator ? <ShieldCheck size={14} /> : <User size={14} />}
            {isCreator ? 'ROOM ADMIN' : 'PLAYER'} / {roomId}
         </div>
      </header>

      {error ? (
        <div className="card" style={{ border: '2px solid var(--primary)', background: 'rgba(255,0,128,0.05)' }}>
           <AlertCircle className="text-primary mb-4" size={48} />
           <p className="text-[10px] font-black text-primary uppercase tracking-widest text-center">Sync Failure</p>
           <p className="text-sm text-dim mb-6 text-center leading-relaxed font-bold">{error}</p>
           <p className="text-xs text-dim opacity-50 px-6 text-center">Try a hard refresh (Ctrl+F5). This folder usually allows access.</p>
        </div>
      ) : (
        <>
          {isCreator && (
            <section className="card">
              <h3 className="text-[10px] font-black uppercase opacity-60">Admin Controls</h3>
              <button onClick={() => copyToClipboard(window.location.href)} className="btn btn-s text-[10px]">
                <Copy size={16} /> INVITE PARTNER
              </button>
            </section>
          )}

          <div className="card">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', width: '100%', marginBottom: '1.25rem' }}>
              <button onClick={() => setFormData({ ...formData, type: 'truth' })} className={`btn ${formData.type === 'truth' ? 'btn-p' : 'btn-s'}`}>TRUTH</button>
              <button onClick={() => setFormData({ ...formData, type: 'dare' })} className={`btn ${formData.type === 'dare' ? 'btn-p' : 'btn-s'}`}>DARE</button>
            </div>
            <textarea placeholder={`Challenge ${isCreator ? 'your partner' : 'the host'}...`} value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })} />
            <button onClick={sendChallenge} disabled={sending} className="btn btn-reveal"><Zap size={20} /> SEND CHALLENGE</button>
          </div>
        </>
      )}

      <div className="feed py-12">
        <div className="divider">
          <div className="divider-line"></div>
          <p className="divider-text">LIVE STREAM</p>
          <div className="divider-line"></div>
        </div>

        {challenges.length === 0 && !error && (
          <div className="item opacity-10 py-20 text-center">
             <Heart size={64} className="mx-auto mb-4" />
             <p className="item-badge">WAITING FOR FIRST TRUTH...</p>
          </div>
        )}

        {challenges.map(c => (
          <div key={c.id} className="item">
             <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
               <span className="item-badge" style={{ background: '#000', border: '1px solid #333' }}>{c.from}</span>
               <span className={`item-badge ${c.type === 'truth' ? '' : 'bg-secondary'}`} style={{ background: c.type === 'dare' ? 'var(--accent)' : '' }}>{c.type}</span>
             </div>
             
             <p className="item-msg">"{c.message}"</p>

             {c.status === 'completed' ? (
               <div className="item-reply">
                  <h4 className="text-[10px] font-black text-white/50 mb-3 uppercase tracking-widest">REAL-TIME RESPONSE:</h4>
                  {c.responseImage && <img src={c.responseImage} alt="Response" style={{ width: '100%', borderRadius: '1.5rem', marginBottom: '1.25rem', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }} />}
                  <p>"{c.response}"</p>
               </div>
             ) : (
               c.fromId !== user.uid && (
                 <div style={{ width: '100%' }}>
                    {activeResponse === c.id ? (
                       <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                         <textarea autoFocus placeholder="Type your answer..." value={responseText} onChange={e => setResponseText(e.target.value)} />
                         {responseImage && <img src={URL.createObjectURL(responseImage)} alt="Preview" style={{ width: '100%', borderRadius: '1.5rem' }} />}
                         <div style={{ display: 'flex', gap: '1rem' }}>
                            <label className="btn btn-s" style={{ width: '65px' }}><ImageIcon size={22} /><input type="file" style={{ display: 'none' }} onChange={e => setResponseImage(e.target.files[0])} /></label>
                            <button onClick={() => handleRespond(c.id)} className="btn btn-p" style={{ flex: 1 }}>SEND RESPONSE</button>
                            <button onClick={() => setActiveResponse(null)} className="btn btn-s" style={{ width: '65px' }}>X</button>
                         </div>
                       </div>
                    ) : (
                       <button onClick={() => setActiveResponse(c.id)} className="btn btn-reveal">RESPOND TO {c.from.toUpperCase()}</button>
                    )}
                 </div>
               )
             )}
          </div>
        ))}
      </div>
    </div>
  );
}

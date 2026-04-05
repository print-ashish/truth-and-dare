import React, { useEffect, useState } from 'react';
import { db, ensureAuth } from '../lib/firebase';
import { collection, query, where, onSnapshot, updateDoc, doc, orderBy, addDoc, serverTimestamp, setDoc, getDocs, limit } from 'firebase/firestore';
import { Share2, Clock, Send, Ghost, LayoutDashboard, Copy, Image as ImageIcon, X, Zap, Heart } from 'lucide-react';

const IMGBB_API_KEY = import.meta.env.VITE_IMGBB_API_KEY;

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeResponse, setActiveResponse] = useState(null);
  const [responseText, setResponseText] = useState("");
  const [responseImage, setResponseImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    ensureAuth().then(user => {
      setUser(user);
      try {
        // Keep the main feed simple to bypass index/permission locks
        const q = query(
          collection(db, 'challenges'),
          where('creatorId', '==', user.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
          const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          // Filter out private duo challenges in memory to avoid index errors
          const publicFeed = docs.filter(d => !d.isPrivate)
                                .sort((a, b) => (b.timestamp?.toDate() || 0) - (a.timestamp?.toDate() || 0));

          setChallenges(publicFeed);
          setLoading(false);
        }, (err) => {
          console.error("Dashboard error:", err);
          setError(err.message);
          setLoading(false);
        });

        return () => unsubscribe();
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    }).catch(err => {
      setError("Auth failed: " + err.message);
      setLoading(false);
    });
  }, []);

  const handleRespond = async (challengeId) => {
    if (!responseText.trim() && !responseImage) return;
    setUploading(true);
    try {
      let imageUrl = null;
      if (responseImage) {
        const formData = new FormData();
        formData.append("image", responseImage);
        const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
          method: "POST",
          body: formData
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
      setUploading(false);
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

  const startDuoMode = async () => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    try {
      // Store ownership metadata in the PRIMARY authorized folder
      await addDoc(collection(db, 'challenges'), {
        roomId,
        isRoomMeta: true, 
        isPrivate: true,
        creatorId: user.uid,
        timestamp: serverTimestamp()
      });
      window.location.href = `/play/${roomId}`;
    } catch (err) {
      alert("Error starting Duo room: " + err.message);
    }
  };

  if (loading) return (
    <div className="app-shell justify-center fade-up">
      <Zap className="opacity-10 animate-pulse text-primary" size={80} />
      <span className="text-[12px] font-black tracking-widest uppercase opacity-20 text-center">Identifying Profile...</span>
    </div>
  );

  const publicLink = `${window.location.origin}/u/${user?.uid}`;

  return (
    <div className="app-shell fade-up">
      <header style={{ width: '100%' }}>
         <div style={{ display: 'flex', justifyContent: 'center' }}>
           <span className="badge">DASHBOARD LIVE</span>
         </div>
         <h1>My Stats</h1>
         <p className="subtitle mx-auto">Share your link and check back for anonymous Truths & Dares from friends.</p>
      </header>

      <section className="card">
        <h3 className="text-[10px] font-black tracking-widest text-primary uppercase opacity-60">Your Public Link</h3>
        <div style={{ width: '100%', background: '#000', padding: '1.25rem', borderRadius: '1rem', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'rgba(255,255,255,0.4)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{publicLink}</span>
          <Copy size={16} className="text-secondary opacity-50" />
        </div>
        <button onClick={() => copyToClipboard(publicLink)} className="btn btn-p">
          <Share2 size={24} /> SHARE LINK
        </button>
      </section>

      <section className="card" style={{ background: 'linear-gradient(135deg, #111 0%, #1a0b22 100%)', borderColor: 'rgba(121, 40, 202, 0.2)' }}>
        <div className="glow" style={{ background: 'var(--accent)' }}></div>
        <div style={{ textAlign: 'center' }}>
           <Heart className="text-primary mb-4 mx-auto" size={40} />
           <h3 className="text-xl font-black">Couple / BFF Mode</h3>
           <p className="text-xs opacity-50 mt-2">Start a private room and play direct Truth or Dare with your favorite person.</p>
        </div>
        <button onClick={startDuoMode} className="btn btn-reveal" style={{ marginTop: '2rem' }}>
           <Zap size={20} /> START PRIVATE GAME
        </button>
      </section>

      <div className="feed">
        <div className="divider">
          <div className="divider-line"></div>
          <p className="divider-text">ACTIVITY HISTORY</p>
          <div className="divider-line"></div>
        </div>

        {challenges.length === 0 ? (
          <div className="item opacity-10 py-20 text-center">
            <Ghost size={80} className="mx-auto mb-4" />
            <p className="item-badge">THE INBOX IS EMPTY...</p>
          </div>
        ) : (
          challenges.map(c => (
            <div key={c.id} className="item">
              <span className={`item-badge ${c.type === 'truth' ? '' : 'bg-secondary'}`} style={{ background: c.type === 'dare' ? 'var(--accent)' : '' }}>{c.type}</span>
              <p className="item-msg">"{c.message}"</p>

              {c.status === 'completed' ? (
                <div className="item-reply">
                  <h4 className="text-[10px] font-black text-white/50 uppercase tracking-widest mb-4">YOU RESPONDED:</h4>
                  {c.responseImage && <img src={c.responseImage} alt="Response" style={{ width: '100%', borderRadius: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }} />}
                  <p>"{c.response}"</p>
                </div>
              ) : (
                <div style={{ width: '100%', marginTop: '1rem' }}>
                  {activeResponse === c.id ? (
                    <div className="fade-up" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                      <textarea autoFocus placeholder="Your response..." value={responseText} onChange={(e) => setResponseText(e.target.value)} />
                      {responseImage && <img src={URL.createObjectURL(responseImage)} alt="Preview" style={{ width: '100%', borderRadius: '1.5rem' }} />}
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <label className="btn btn-s" style={{ width: '70px' }}><ImageIcon size={22} /><input type="file" style={{ display: 'none' }} onChange={(e) => setResponseImage(e.target.files[0])} /></label>
                        <button disabled={uploading} onClick={() => handleRespond(c.id)} className="btn btn-p" style={{ flex: 1 }}>{uploading ? "..." : "SEND"}</button>
                        <button onClick={() => { setActiveResponse(null); setResponseImage(null); }} className="btn btn-s" style={{ width: '70px' }}>X</button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setActiveResponse(c.id)} className="btn btn-reveal">REVEAL & RESPOND</button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

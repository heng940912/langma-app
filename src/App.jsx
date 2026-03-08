import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, updateDoc, onSnapshot, collection } from 'firebase/firestore';
import { Plus, Users, Trophy, Sword, Calculator, CheckCircle2, Flame, RefreshCw, QrCode, Copy, Link, LogOut, CheckSquare, Square, Check, BarChart3, TrendingUp, Target, AlertTriangle, Flag } from 'lucide-react';

// --- Firebase 基礎設定 ---
const firebaseConfig = {
  apiKey: "AIzaSyAkxjB_Md31WHCDV07egcjOfD7Jg6imeH0",
  authDomain: "langma-d0399.firebaseapp.com",
  projectId: "langma-d0399",
  storageBucket: "langma-d0399.firebasestorage.app",
  messagingSenderId: "209242221903",
  appId: "1:209242221903:web:ad1a194f0eaf1d3728e93a",
  measurementId: "G-FSCJM0ZGZV"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'langma-app';
const COLLECTION_NAME = 'langma_rooms';

// 台型字典與分類
const TAI_RULES = [
  // 牌面
  { id: 'qing', name: '清', tai: 1, group: 'board' },
  { id: 'que', name: '缺', tai: 1, group: 'board' },
  { id: 'duan', name: '斷', tai: 1, group: 'board', multi: { max: 2, labels: ['斷', '雙斷'] } },
  { id: 'jiang', name: '將', tai: 2, group: 'board' },
  { id: 'bao', name: '報', tai: 1, group: 'board' },
  { id: 'hu', name: '胡', tai: 1, group: 'board', defaultOn: true },
  { id: 'bai_btn', name: '擺', tai: 2, group: 'board', special: 'bai' }, 
  { id: 'xiongdi', name: '兩兄弟', tai: 2, group: 'board' },
  { id: 'jiemei', name: '姐妹花', tai: 2, group: 'board' },
  { id: 'dadui', name: '大對子', tai: 2, group: 'board' },
  { id: 'ruan4', name: '軟四根', tai: 1, group: 'board', multi: { max: 4, type: 'count' } },
  { id: 'ying4', name: '硬四根', tai: 2, group: 'board', multi: { max: 4, type: 'count' } },
  { id: 'yitiaolong', name: '一條龍', tai: 4, group: 'board' },

  // 胡法
  { id: 'diao', name: '吊', tai: 1, group: 'method' },
  { id: 'ka', name: '卡', tai: 1, group: 'method', multi: { max: 2, labels: ['卡', '卡心五'] } },
  { id: 'dui', name: '對', tai: 2, group: 'method' },
  { id: 'jingzhang', name: '精張', tai: 1, group: 'method' },

  // 大牌型
  { id: 'luanqing', name: '亂清', tai: 8, group: 'big', excludes: ['qing', 'zhengqing'] },
  { id: 'zhengqing', name: '正清', tai: 10, group: 'big', excludes: ['qing', 'luanqing'] },
  { id: 'ligu', name: '哩咕', tai: 8, group: 'big' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [roomId, setRoomId] = useState('');
  const [roomData, setRoomData] = useState(null);
  const [joinName, setJoinName] = useState('');
  const [createBaseValue, setCreateBaseValue] = useState(100);
  
  const [playerId] = useState(() => {
    let id = localStorage.getItem('langma_player_id');
    if (!id) {
      id = 'player_' + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('langma_player_id', id);
    }
    return id;
  });

  const [joinRoomIdInput, setJoinRoomIdInput] = useState('');
  const [roomNotFound, setRoomNotFound] = useState(false);
  const [selectedSeat, setSelectedSeat] = useState(null); 
  
  const [showQrModal, setShowQrModal] = useState(false);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [showSettlement, setShowSettlement] = useState(false);
  const [copied, setCopied] = useState(false);
  const [alertMsg, setAlertMsg] = useState('');
  const [confirmConfig, setConfirmConfig] = useState(null);

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) setRoomId(roomParam);
  }, []);

  useEffect(() => {
    if (!user || !roomId) return;
    setRoomNotFound(false);
    const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomId);
    const unsubscribe = onSnapshot(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = { id: snapshot.id, ...snapshot.data() };
        setRoomData(data);
        setRoomNotFound(false);
        setSelectedSeat(prev => {
          if (prev === null) return [0, 1, 2, 3].find(s => !data.players.some(p => p.seatIndex === s)) ?? null;
          return prev;
        });
      } else {
        setRoomData(null);
        setRoomNotFound(true);
      }
    }, (error) => console.error("Firestore listen error", error));
    return () => unsubscribe();
  }, [user, roomId]);

  const handleCreateRoom = async () => {
    if (!user) return;
    const newRoomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), newRoomId);
    
    await setDoc(roomRef, {
      hostId: playerId,
      baseValue: Number(createBaseValue) || 100,
      players: [],
      records: [],
      baiStatus: [false, false, false, false],
      outStatus: [false, false, false, false],
      roundCount: 1, 
      status: 'waiting',
      createdAt: Date.now()
    });
    
    setRoomId(newRoomId);
    try { window.history.pushState({}, '', `?room=${newRoomId}`); } catch (e) {}
  };

  const handleJoinRoom = async () => {
    if (!user || !roomData || !joinName.trim() || selectedSeat === null) return;
    if (roomData.players.length >= 4 && !roomData.players.find(p => p.id === playerId)) {
      setAlertMsg('房間已滿 4 人！'); return;
    }
    if (roomData.players.some(p => p.seatIndex === selectedSeat && p.id !== playerId)) {
      setAlertMsg('這個位子剛剛被別人坐走了，請重選！'); return;
    }
    const isAlreadyIn = roomData.players.find(p => p.id === playerId);
    if (isAlreadyIn) return;

    const newPlayers = [...roomData.players, { id: playerId, name: joinName.trim(), seatIndex: selectedSeat }];
    const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomId);
    await updateDoc(roomRef, { players: newPlayers, status: newPlayers.length >= 2 ? 'playing' : 'waiting' });
  };

  const handleLeaveRoom = () => {
    setRoomId(''); setRoomData(null); setRoomNotFound(false); setJoinRoomIdInput(''); setSelectedSeat(null);
    setShowSettlement(false);
    try { window.history.pushState({}, '', window.location.pathname); } catch (e) {}
  };

  const myPlayer = roomData?.players.find(p => p.id === playerId);
  const mySeatIndex = myPlayer ? myPlayer.seatIndex : 0;
  const isMyPlayerOut = mySeatIndex !== null && roomData?.outStatus[mySeatIndex];

  const outCount = roomData ? roomData.outStatus.filter(Boolean).length : 0;
  const playerCount = roomData ? roomData.players.length : 0;
  const targetOutCount = Math.max(1, playerCount - 1); 
  const isRoundOver = outCount >= targetOutCount && playerCount >= 2;

  const lastRecord = roomData && roomData.records.length > 0 ? roomData.records[roomData.records.length - 1] : null;
  const lastWinnerSeat = lastRecord ? lastRecord.winnerSeat : null;
  const canPressNextRound = isRoundOver && mySeatIndex === lastWinnerSeat;

  const calculateTotalMoney = (seatIndex) => {
    if (!roomData) return 0;
    return roomData.records.reduce((sum, record) => {
      const change = record.changes.find(c => c.seatIndex === seatIndex);
      return sum + (change ? change.money : 0);
    }, 0);
  };

  const getShareUrl = () => {
    const currentUrl = window.location.href;
    if (currentUrl.includes('about:') || currentUrl.includes('blob:') || window.location.origin === 'null') return '';
    return currentUrl.split('?')[0] + '?room=' + roomId;
  };

  const copyToClipboard = () => {
    const textToCopy = getShareUrl() || `房間代碼：${roomId}`;
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
      const textArea = document.createElement("textarea");
      textArea.value = textToCopy; document.body.appendChild(textArea); textArea.select();
      try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) {}
      document.body.removeChild(textArea);
    });
  };

  const handleNextRound = async () => {
    const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomId);
    await updateDoc(roomRef, {
      baiStatus: [false, false, false, false],
      outStatus: [false, false, false, false],
      roundCount: (roomData.roundCount || 1) + 1
    });
  };

  const handleDraw = () => {
    setConfirmConfig({
      msg: '確定要平局並進入下一局嗎？',
      action: async () => {
        const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomId);
        await updateDoc(roomRef, {
          baiStatus: [false, false, false, false],
          outStatus: [false, false, false, false],
          roundCount: (roomData.roundCount || 1) + 1
        });
      }
    });
  };

  const handleResetGame = () => {
    setConfirmConfig({
      msg: '⚠️ 警告：確定要清空所有分數紀錄，重新開始全新的戰局嗎？',
      action: async () => {
        const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomId);
        await updateDoc(roomRef, {
          records: [],
          baiStatus: [false, false, false, false],
          outStatus: [false, false, false, false],
          roundCount: 1
        });
        setShowSettlement(false);
      }
    });
  };

  // --- 計算當局流水的淨額與箭頭 ---
  const activeArrows = [];
  if (roomData && roomData.players) {
    const currentRoundCount = roomData.roundCount || 1;
    const currentRoundRecords = roomData.records.filter(r => (r.roundCount || 1) === currentRoundCount);

    // 建立 4x4 矩陣記錄誰給誰多少錢
    const netTransfers = {};
    for(let i=0; i<4; i++) netTransfers[i] = {0:0, 1:0, 2:0, 3:0};

    currentRoundRecords.forEach(r => {
        const winner = r.winnerSeat;
        r.changes.forEach(c => {
            if (c.seatIndex !== winner && c.money < 0) {
                // c.money 是負數，代表他輸錢 (payer)。所以是 Payer -> Winner
                const amount = Math.abs(c.money);
                netTransfers[c.seatIndex][winner] += amount;
                netTransfers[winner][c.seatIndex] -= amount; // 雙向抵銷
            }
        });
    });

    for(let from=0; from<4; from++) {
        for(let to=from+1; to<4; to++) {
            const amount = netTransfers[from][to];
            if (amount > 0) activeArrows.push({ from, to, amount });
            else if (amount < 0) activeArrows.push({ from: to, to: from, amount: -amount });
        }
    }
  }

  if (!roomId || (!roomData && roomId)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans relative">
        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-xl max-w-md w-full border border-slate-100 space-y-6 z-10">
          <div className="text-center">
            <div className="bg-indigo-600 w-14 h-14 md:w-16 md:h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-white shadow-lg shadow-indigo-200">
              <Sword size={28} />
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight">閬麻計分</h1>
            <p className="text-slate-500 mt-1 font-medium text-sm md:text-base">多人連線計分版</p>
          </div>

          {!roomId ? (
            <div className="space-y-5">
              <div className="bg-slate-50 p-4 md:p-6 rounded-2xl border border-slate-100">
                <label className="block text-xs md:text-sm font-bold text-slate-700 mb-2">💰 設定每台金額</label>
                <div className="flex items-center gap-2">
                  <span className="text-lg md:text-xl font-bold text-slate-400">$</span>
                  <input type="number" value={createBaseValue} onChange={(e) => setCreateBaseValue(e.target.value)} className="w-full text-xl md:text-2xl font-black bg-white border border-slate-200 rounded-xl px-3 py-2 md:py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
                </div>
                <button onClick={handleCreateRoom} disabled={!user} className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 md:py-3 px-4 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50">
                  {user ? '開新桌' : '連線中...'}
                </button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
                <div className="relative flex justify-center text-xs md:text-sm"><span className="px-4 bg-white text-slate-400">或</span></div>
              </div>

              <div className="flex gap-2">
                <input type="text" placeholder="輸入房間代碼" value={joinRoomIdInput} onChange={(e) => setJoinRoomIdInput(e.target.value.toUpperCase())} className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
                <button onClick={() => setRoomId(joinRoomIdInput.trim())} disabled={!joinRoomIdInput.trim()} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 px-4 md:px-6 font-bold rounded-xl transition-colors disabled:opacity-50">搜尋</button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {roomNotFound ? (
                <>
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl text-center text-sm font-bold border border-red-100">找不到房間「{roomId}」，請確認代碼是否正確。</div>
                  <button onClick={() => { setRoomId(''); setRoomNotFound(false); setJoinRoomIdInput(''); }} className="w-full text-indigo-500 font-bold py-2 hover:bg-indigo-50 rounded-lg transition-colors">返回重試</button>
                </>
              ) : (
                <>
                  <div className="animate-pulse flex space-x-4 p-4">
                    <div className="flex-1 space-y-4 py-1">
                      <div className="h-4 bg-slate-200 rounded w-3/4 mx-auto"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/2 mx-auto"></div>
                    </div>
                  </div>
                  <p className="text-center text-slate-400 text-xs md:text-sm">正在尋找房間 {roomId}...</p>
                  <button onClick={() => setRoomId('')} className="w-full text-indigo-500 font-bold py-2 hover:bg-indigo-50 rounded-lg transition-colors">取消</button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (roomData && !myPlayer) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="bg-white p-5 md:p-8 rounded-3xl shadow-xl max-w-md w-full border border-slate-100 space-y-5 text-center z-10 relative">
          
          {alertMsg && (
            <div className="absolute -top-14 left-0 right-0 mx-auto w-full bg-red-500 text-white p-2.5 rounded-xl shadow-lg flex items-center justify-between font-bold text-sm animate-in slide-in-from-top-4">
              <span className="flex items-center gap-1.5"><AlertTriangle size={16}/> {alertMsg}</span>
              <button onClick={() => setAlertMsg('')} className="p-1 hover:bg-red-600 rounded">✕</button>
            </div>
          )}

          <h2 className="text-xl md:text-2xl font-black text-slate-800">加入牌局</h2>
          <p className="text-slate-500 text-sm">房間代碼：<span className="font-bold text-indigo-600">{roomId}</span> | 每台：${roomData.baseValue}</p>
          
          <div className="bg-slate-50 p-3 md:p-4 rounded-2xl border border-slate-100">
            <p className="text-xs md:text-sm font-bold text-slate-700 mb-2">請選擇您的座位 (點擊空位)</p>
            <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-40 h-40 md:w-48 md:h-48 mx-auto relative">
              {[
                { idx: 2, col: 'col-start-2', row: 'row-start-1' },
                { idx: 1, col: 'col-start-3', row: 'row-start-2' },
                { idx: 0, col: 'col-start-2', row: 'row-start-3' },
                { idx: 3, col: 'col-start-1', row: 'row-start-2' },
              ].map(({ idx, col, row }) => {
                const occupant = roomData.players.find(p => p.seatIndex === idx);
                const isHost = occupant && occupant.id === roomData.hostId;
                const isSelected = selectedSeat === idx;
                
                return (
                  <button
                    key={idx}
                    disabled={!!occupant}
                    onClick={() => setSelectedSeat(idx)}
                    className={`${col} ${row} flex flex-col items-center justify-center rounded-xl text-[10px] md:text-xs font-bold transition-all ${
                      occupant 
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300 shadow-inner' 
                        : isSelected 
                          ? 'bg-indigo-600 text-white shadow-lg scale-110 z-10' 
                          : 'bg-white text-indigo-600 border-2 border-indigo-200 hover:border-indigo-400 hover:bg-indigo-50'
                    }`}
                  >
                    {occupant ? (
                      <><span className="truncate w-full px-1">{occupant.name}</span>{isHost && <Trophy size={10} className="text-yellow-500 mt-0.5" />}</>
                    ) : (
                      <><span className="text-base md:text-lg mb-0.5">{isSelected ? '👤' : '🪑'}</span><span className="opacity-80">{isSelected ? '選定此位' : '點擊入座'}</span></>
                    )}
                  </button>
                );
              })}
              <div className="col-start-2 row-start-2 flex items-center justify-center">
                 <div className="w-8 h-8 md:w-10 md:h-10 bg-emerald-700 rounded-lg shadow-inner flex items-center justify-center text-emerald-300"><Sword size={14} /></div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <input 
              type="text" placeholder="輸入您的顯示名稱" value={joinName} onChange={(e) => setJoinName(e.target.value)} maxLength={8}
              className="w-full text-center text-lg md:text-xl font-bold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button onClick={handleJoinRoom} disabled={!joinName.trim() || selectedSeat === null} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-md disabled:opacity-50">
              坐下入桌
            </button>
            <button onClick={handleLeaveRoom} className="w-full text-slate-400 text-sm font-bold py-2">返回首頁</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans overflow-hidden">
      
      {/* SVG 金流箭頭動效樣式 */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; }
        
        @keyframes flow {
          to { stroke-dashoffset: -24; }
        }
        .arrow-flow {
          animation: flow 1s linear infinite;
        }
      `}} />

      {confirmConfig && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white p-5 md:p-6 rounded-3xl max-w-sm w-full shadow-2xl text-center">
            <AlertTriangle size={36} className="text-amber-500 mx-auto mb-3" />
            <p className="text-slate-800 text-sm md:text-base font-bold mb-6 whitespace-pre-wrap leading-relaxed">{confirmConfig.msg}</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmConfig(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold py-2.5 rounded-xl transition-colors">取消</button>
              <button onClick={() => { confirmConfig.action(); setConfirmConfig(null); }} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold py-2.5 rounded-xl transition-colors shadow-md">確定執行</button>
            </div>
          </div>
        </div>
      )}

      {/* 頂部資訊列 */}
      <div className="bg-slate-800 p-3 md:p-4 flex justify-between items-center shadow-md z-10">
        <div className="flex items-center gap-2 md:gap-3">
          <div className="bg-indigo-500 p-1.5 md:p-2 rounded-lg text-white"><Sword size={18} /></div>
          <div>
            <div className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-wider">Room {roomId}</div>
            <div className="text-xs md:text-sm font-bold text-white">一台 ${roomData.baseValue}</div>
          </div>
        </div>
        <div className="flex gap-1.5 md:gap-2">
          <button onClick={() => setShowQrModal(true)} className="p-1.5 md:p-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors text-slate-300"><QrCode size={18} /></button>
          <button onClick={handleLeaveRoom} className="p-1.5 md:p-2 bg-red-900/50 hover:bg-red-800 text-red-400 rounded-lg transition-colors"><LogOut size={18} /></button>
        </div>
      </div>

      {/* 麻將桌區域 */}
      <div className="flex-1 relative flex items-center justify-center p-2 md:p-4">
        <div className="w-full max-w-[90vw] md:max-w-2xl aspect-square grid grid-cols-3 grid-rows-3 gap-1.5 md:gap-4 p-2.5 md:p-4 bg-emerald-800/20 rounded-full border-4 border-emerald-900/30 relative">
          
          {/* 金流箭頭層 */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 1000 1000">
            <defs>
              <marker id="arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                <polygon points="0 0, 8 4, 0 8" fill="#facc15" />
              </marker>
            </defs>
            {activeArrows.map((arrow, idx) => {
               // 根據主視角轉換座位偏移量
               const fromOffset = (arrow.from - mySeatIndex + 4) % 4;
               const toOffset = (arrow.to - mySeatIndex + 4) % 4;
               
               // 座位座標中心點映射 (往內縮以避免與名牌重疊)
               const coords = {
                   0: { x: 500, y: 720 }, // 下 (你)
                   1: { x: 720, y: 500 }, // 右
                   2: { x: 500, y: 280 }, // 上
                   3: { x: 280, y: 500 }  // 左
               };
               
               const p1 = coords[fromOffset];
               const p2 = coords[toOffset];
               let cp = { x: 500, y: 500 };
               
               // 設定貝茲曲線控制點，使其產生漂亮的避讓弧度
               if (fromOffset === 0 && toOffset === 1 || fromOffset === 1 && toOffset === 0) cp = { x: 680, y: 680 };
               else if (fromOffset === 1 && toOffset === 2 || fromOffset === 2 && toOffset === 1) cp = { x: 680, y: 320 };
               else if (fromOffset === 2 && toOffset === 3 || fromOffset === 3 && toOffset === 2) cp = { x: 320, y: 320 };
               else if (fromOffset === 3 && toOffset === 0 || fromOffset === 0 && toOffset === 3) cp = { x: 320, y: 680 };
               else if (fromOffset === 0 && toOffset === 2) cp = { x: 150, y: 500 }; // 閃避中間圓環
               else if (fromOffset === 2 && toOffset === 0) cp = { x: 850, y: 500 };
               else if (fromOffset === 3 && toOffset === 1) cp = { x: 500, y: 150 };
               else if (fromOffset === 1 && toOffset === 3) cp = { x: 500, y: 850 };

               // 計算曲線上 t=0.5 (正中間) 的文字標籤座標
               const tx = (p1.x + 2*cp.x + p2.x) / 4;
               const ty = (p1.y + 2*cp.y + p2.y) / 4;
               const pathD = `M ${p1.x} ${p1.y} Q ${cp.x} ${cp.y} ${p2.x} ${p2.y}`;

               return (
                 <g key={idx}>
                   <path 
                     d={pathD} fill="none" stroke="#facc15" strokeWidth="3" 
                     strokeDasharray="10 10" markerEnd="url(#arrowhead)"
                     className="arrow-flow opacity-70"
                   />
                   <g transform={`translate(${tx} ${ty})`} className="overflow-visible">
                      <rect x="-26" y="-13" width="52" height="26" rx="6" fill="#1e293b" stroke="#facc15" strokeWidth="1.5" />
                      <text x="0" y="1" fill="#facc15" fontSize="14" fontWeight="bold" textAnchor="middle" dominantBaseline="central">
                          ${arrow.amount}
                      </text>
                   </g>
                 </g>
               );
            })}
          </svg>

          {[0, 1, 2, 3].map(offset => {
            const targetSeatIndex = (mySeatIndex + offset) % 4;
            const player = roomData.players.find(p => p.seatIndex === targetSeatIndex);
            
            let gridClass = "", animClass = "";
            if (offset === 0) { gridClass = "col-start-2 row-start-3"; animClass="translate-y-2 md:translate-y-4"; }
            if (offset === 1) { gridClass = "col-start-3 row-start-2"; animClass="-translate-x-1 md:-translate-x-2"; }
            if (offset === 2) { gridClass = "col-start-2 row-start-1"; animClass="-translate-y-2 md:-translate-y-4"; }
            if (offset === 3) { gridClass = "col-start-1 row-start-2"; animClass="translate-x-1 md:translate-x-2"; }

            const totalMoney = calculateTotalMoney(targetSeatIndex);
            const isPlayerOut = player && roomData.outStatus[player.seatIndex];

            return (
              <div key={`seat-${offset}`} className={`${gridClass} flex items-center justify-center relative z-10`}>
                {player ? (
                  <div className={`w-full max-w-[100px] md:max-w-[140px] p-2 md:p-4 rounded-xl md:rounded-2xl shadow-lg transition-all duration-300 flex flex-col items-center justify-center relative ${
                    isPlayerOut ? 'bg-slate-800 border-2 border-slate-700 opacity-70' :
                    offset === 0 ? 'bg-indigo-600 border-2 border-indigo-400 scale-[1.15] z-20' : 'bg-slate-700 border border-slate-600'
                  }`}>
                    {isPlayerOut && (
                      <div className="absolute -top-2 -right-1 md:-top-3 md:-right-2 bg-green-500 text-white text-[8px] md:text-[10px] font-black px-1.5 py-0.5 rounded-full shadow border border-slate-800 flex items-center gap-0.5 z-30">
                        <CheckCircle2 size={8} className="md:w-2.5 md:h-2.5" /> 已胡
                      </div>
                    )}
                    <div className="text-[10px] md:text-xs font-bold text-slate-300 mb-0.5 md:mb-1 w-full text-center truncate">
                      {player.name} {offset === 0 && '(你)'}
                    </div>
                    <div className={`text-base md:text-2xl font-black ${totalMoney > 0 ? 'text-green-400' : totalMoney < 0 ? 'text-red-400' : 'text-slate-100'}`}>
                      {totalMoney > 0 ? `+${totalMoney}` : totalMoney}
                    </div>
                  </div>
                ) : (
                  <div className={`w-full max-w-[80px] md:max-w-[120px] aspect-square rounded-xl md:rounded-2xl border-2 border-dashed border-slate-600/50 flex items-center justify-center text-slate-500 text-[10px] md:text-sm font-bold bg-slate-800/30 ${animClass}`}>
                    空位
                  </div>
                )}
              </div>
            );
          })}

          <div className="col-start-2 row-start-2 flex flex-col items-center justify-center z-10">
             <div className="w-16 h-16 md:w-24 md:h-24 lg:w-32 lg:h-32 rounded-full border-2 md:border-4 border-emerald-700/50 flex flex-col items-center justify-center bg-emerald-900/40 shadow-inner">
                <span className="text-[8px] md:text-[10px] text-emerald-400/80 font-bold uppercase tracking-widest mb-0.5">Round</span>
                <span className="text-2xl md:text-4xl font-black text-emerald-100">{roomData.roundCount || 1}</span>
             </div>
          </div>
        </div>
      </div>

      {/* 底部操作面板 - 緊湊版 */}
      <div className="bg-slate-800 rounded-t-2xl md:rounded-t-3xl p-3 md:p-5 shadow-[0_-10px_20px_-5px_rgba(0,0,0,0.5)] z-20 flex flex-col gap-2.5 max-w-4xl mx-auto w-full">
         
         <div className="flex gap-2 w-full">
           <button 
              onClick={() => setShowScoreModal(true)}
              disabled={roomData.players.length < 2 || isMyPlayerOut}
              className="flex-1 py-2.5 md:py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm md:text-base rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
           >
              <Calculator size={18} />
              {roomData.players.length < 2 ? '等待加入' : isMyPlayerOut ? '已下車' : '新增計分'}
           </button>

           <button 
              onClick={handleDraw}
              disabled={roomData.players.length < 2}
              className="px-3 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold rounded-xl flex flex-col items-center justify-center gap-0.5 shadow-md transition-all whitespace-nowrap disabled:opacity-50"
           >
              <Flag size={16} />
              <span className="text-[10px] md:text-xs">平局</span>
           </button>
         </div>
         
         <div className="flex gap-2 w-full">
            <button 
               onClick={handleNextRound}
               disabled={!canPressNextRound}
               className={`flex-1 py-2 px-2 text-white text-xs md:text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-1 shadow-md ${
                 canPressNextRound ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-600 opacity-50 cursor-not-allowed'
               }`}
            >
               <RefreshCw size={14} />
               下一局 
               {!isRoundOver && playerCount >= 2 && <span className="text-[10px] font-normal opacity-80">(需{targetOutCount}人)</span>}
               {isRoundOver && !canPressNextRound && <span className="text-[10px] font-normal opacity-80">(等最後)</span>}
            </button>
            
            <button 
               onClick={() => setShowSettlement(true)}
               className="flex-1 py-2 px-2 bg-amber-600 hover:bg-amber-500 text-white text-xs md:text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-1 shadow-md"
            >
               <BarChart3 size={14} />目前戰況
            </button>
         </div>

      </div>

      {showQrModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-800 p-6 md:p-8 rounded-3xl max-w-sm w-full shadow-2xl relative animate-in zoom-in-95">
            <button onClick={() => setShowQrModal(false)} className="absolute top-3 right-3 text-slate-400 hover:text-slate-600">✕</button>
            <h3 className="text-lg font-black text-center mb-4">邀請入桌</h3>
            {getShareUrl() ? (
              <>
                <div className="bg-slate-50 p-3 rounded-2xl flex justify-center mb-4 border border-slate-100">
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(getShareUrl())}`} alt="QR Code" className="w-36 h-36 rounded-lg"/>
                </div>
                <div className="flex gap-2">
                  <input readOnly value={getShareUrl()} className="flex-1 bg-slate-100 border-none rounded-lg px-3 py-2 text-xs text-slate-500 outline-none" />
                  <button onClick={copyToClipboard} className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 p-2 rounded-lg transition-colors font-bold flex items-center justify-center min-w-[40px]">
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center space-y-3">
                <div className="bg-amber-50 text-amber-600 p-3 rounded-lg text-xs font-bold border border-amber-100">
                  ⚠️ 測試環境，請手動輸入代碼：
                </div>
                <div className="text-3xl font-black text-indigo-600 tracking-widest bg-indigo-50 py-3 rounded-lg border border-indigo-100">{roomId}</div>
                <button onClick={copyToClipboard} className="w-full mt-3 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 py-2 rounded-lg transition-colors text-sm font-bold flex items-center justify-center gap-1.5">
                  {copied ? <Check size={16} /> : <Copy size={16} />} 複製代碼
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showScoreModal && (
        <ScoreModal roomData={roomData} onClose={() => setShowScoreModal(false)} mySeatIndex={mySeatIndex} />
      )}

      {showSettlement && (
        <SettlementModal roomData={roomData} onClose={() => setShowSettlement(false)} onReset={handleResetGame} />
      )}

    </div>
  );
}

// ----------------- 獨立組件：計分面板 (高度緊湊版) -----------------
function ScoreModal({ roomData, onClose, mySeatIndex }) {
  const winnerSeat = mySeatIndex;
  const [selectedPayers, setSelectedPayers] = useState([]);
  const [selectedTais, setSelectedTais] = useState({ hu: 1 });
  const [manualTai, setManualTai] = useState(''); 
  const [isSelfDraw, setIsSelfDraw] = useState(false);
  const [localBaiStatus, setLocalBaiStatus] = useState([...roomData.baiStatus]);
  const [errorMsg, setErrorMsg] = useState('');

  const showError = (msg) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(''), 3000);
  };

  const toggleTai = (rule) => {
    if (rule.special === 'bai') {
      const newBai = [...localBaiStatus];
      newBai[mySeatIndex] = !newBai[mySeatIndex];
      setLocalBaiStatus(newBai);
      return;
    }

    const currentLevel = selectedTais[rule.id] || 0;
    const maxLevel = rule.multi ? rule.multi.max : 1;
    const newLevel = (currentLevel + 1) > maxLevel ? 0 : currentLevel + 1;

    const newSelected = { ...selectedTais };
    if (newLevel === 0) {
      delete newSelected[rule.id];
    } else {
      newSelected[rule.id] = newLevel;
      if (rule.excludes) rule.excludes.forEach(ex => delete newSelected[ex]);
    }
    setSelectedTais(newSelected);
  };

  const togglePayer = (seatIndex) => {
    if (selectedPayers.includes(seatIndex)) setSelectedPayers(selectedPayers.filter(s => s !== seatIndex));
    else setSelectedPayers([...selectedPayers, seatIndex]);
  };

  const handleToggleSelfDraw = () => {
    const nextState = !isSelfDraw;
    setIsSelfDraw(nextState);
    if (nextState) {
      const activePayers = roomData.players.filter(p => !roomData.outStatus[p.seatIndex] && p.seatIndex !== winnerSeat).map(p => p.seatIndex);
      setSelectedPayers(activePayers);
    } else {
      setSelectedPayers([]);
    }
  };

  const calculateBaseTai = () => {
    return Object.entries(selectedTais).reduce((total, [id, level]) => {
      const rule = TAI_RULES.find(r => r.id === id);
      if (!rule) return total;
      return total + (rule.tai * level);
    }, 0);
  };

  const baseTaiCount = calculateBaseTai();
  const hasQingSelfBonus = isSelfDraw && (selectedTais['qing'] > 0);
  const autoTaiCount = baseTaiCount + (hasQingSelfBonus ? 1 : 0);
  
  const actualTaiCount = manualTai !== '' ? Number(manualTai) : autoTaiCount;
  const winnerBaiTai = localBaiStatus[winnerSeat] ? 2 : 0;

  let totalWinTaiPreview = 0;
  selectedPayers.forEach(payerSeat => {
    totalWinTaiPreview += (actualTaiCount + winnerBaiTai + (localBaiStatus[payerSeat] ? 2 : 0));
  });

  const handleSubmit = async () => {
    if (selectedPayers.length === 0) { showError('請至少選擇一位包賠/放槍者！'); return; }
    if (selectedPayers.includes(winnerSeat)) { showError('贏家跟輸家不能是同一人！'); return; }
    if (roomData.outStatus[winnerSeat]) { showError('您已經下車了！'); return; }

    const changes = [];
    let totalWinMoney = 0;
    let totalWinTai = 0;

    selectedPayers.forEach(payerSeat => {
      if (roomData.outStatus[payerSeat]) return;
      const transferTai = actualTaiCount + winnerBaiTai + (localBaiStatus[payerSeat] ? 2 : 0);
      const transferMoney = transferTai * roomData.baseValue;
      changes.push({ seatIndex: payerSeat, tai: -transferTai, money: -transferMoney });
      totalWinMoney += transferMoney;
      totalWinTai += transferTai;
    });

    changes.push({ seatIndex: winnerSeat, tai: totalWinTai, money: totalWinMoney });

    const taiDetailsArr = Object.entries(selectedTais).map(([id, level]) => {
      const rule = TAI_RULES.find(r => r.id === id);
      if (rule.multi && rule.multi.type === 'count') {
        return level > 1 ? `${rule.name}x${level}` : rule.name;
      }
      return rule.multi ? rule.multi.labels[level - 1] : rule.name;
    });
    if (manualTai !== '') {
      taiDetailsArr.push(`自訂 ${manualTai} 台`);
    }

    const newRecord = {
      id: Date.now(), 
      roundCount: roomData.roundCount || 1, // 紀錄所屬回合
      isSelfDraw, 
      winnerSeat, 
      payers: selectedPayers, 
      baseTaiCount: actualTaiCount, 
      changes, 
      taiDetails: taiDetailsArr
    };

    const newOutStatus = [...roomData.outStatus];
    newOutStatus[winnerSeat] = true;

    const roomRef = doc(collection(db, 'artifacts', appId, 'public', 'data', COLLECTION_NAME), roomData.id);
    await updateDoc(roomRef, {
      records: [...roomData.records, newRecord],
      outStatus: newOutStatus,
      baiStatus: localBaiStatus
    });
    onClose();
  };

  const renderTaiGroup = (title, groupFilter) => {
    const rules = TAI_RULES.filter(r => r.group === groupFilter);
    if (rules.length === 0) return null;

    return (
      <div className="mb-2">
        <div className="text-[10px] md:text-xs font-bold text-slate-400 mb-1.5 uppercase">{title}</div>
        <div className="flex flex-wrap gap-1.5">
          {rules.map(rule => {
            let isSelected = false;
            let label = rule.name;
            let displayTai = rule.tai;
            let level = 0;

            if (rule.special === 'bai') {
              isSelected = localBaiStatus[mySeatIndex];
              displayTai = 2;
            } else {
              level = selectedTais[rule.id] || 0;
              isSelected = level > 0;
              
              if (rule.multi && rule.multi.type === 'count') {
                label = isSelected && level > 1 ? `${rule.name} x${level}` : rule.name;
              } else {
                label = rule.multi && isSelected ? rule.multi.labels[level - 1] : rule.name;
              }
              
              displayTai = isSelected ? rule.tai * level : rule.tai;
            }

            return (
              <button
                key={rule.id}
                onClick={() => toggleTai(rule)}
                className={`relative px-2.5 py-1.5 rounded-lg text-xs md:text-sm font-bold transition-all overflow-hidden ${
                  isSelected 
                    ? level >= 2 
                      ? 'bg-fuchsia-600 text-white shadow-sm ring-1 ring-fuchsia-400'
                      : 'bg-indigo-500 text-white shadow-sm ring-1 ring-indigo-400'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600 border border-slate-600/50'
                }`}
              >
                {label} <span className="ml-0.5 text-[10px] opacity-70">({displayTai})</span>
                
                {rule.multi && (
                  <div className="absolute top-0.5 right-1 flex gap-0.5 opacity-60">
                    {Array.from({ length: rule.multi.max }).map((_, i) => (
                      <div key={i} className={`w-[3px] h-[3px] rounded-full ${isSelected && level > i ? 'bg-white' : 'bg-slate-400'}`}></div>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/95 backdrop-blur-sm z-50 flex items-end justify-center md:p-4">
      <div className="bg-slate-800 text-slate-100 w-full max-w-2xl md:rounded-3xl rounded-t-2xl shadow-2xl overflow-hidden flex flex-col h-[92vh] md:h-auto md:max-h-[90vh]">
        
        <div className="p-3 md:p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center shrink-0">
          <h2 className="text-base md:text-lg font-black flex items-center gap-1.5 text-indigo-400"><Calculator size={18}/> 記錄分數</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">✕</button>
        </div>

        {errorMsg && (
          <div className="bg-red-500 text-white px-3 py-2 font-bold flex items-center justify-between text-xs shrink-0">
            <span className="flex items-center gap-1.5"><AlertTriangle size={14} /> {errorMsg}</span>
            <button onClick={() => setErrorMsg('')}>✕</button>
          </div>
        )}

        <div className="p-3 md:p-5 overflow-y-auto flex-1 space-y-3 custom-scrollbar">
          
          <div className="bg-slate-900/50 p-2.5 md:p-3 rounded-xl border border-slate-700">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs md:text-sm font-bold text-red-400">❌ 放槍/包賠 (可多選)</label>
              <button onClick={handleToggleSelfDraw} className={`text-[10px] md:text-xs font-bold px-2 py-1 rounded transition-colors border ${isSelfDraw ? 'bg-amber-600/20 text-amber-400 border-amber-500' : 'bg-slate-800 text-slate-400 border-slate-600'}`}>
                ✨ 自摸全選
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {roomData.players.map(p => {
                const isOut = roomData.outStatus[p.seatIndex];
                const isPayer = selectedPayers.includes(p.seatIndex);
                if (p.seatIndex === mySeatIndex) return null;
                
                const thisPayerTaiPreview = actualTaiCount + winnerBaiTai + (localBaiStatus[p.seatIndex] ? 2 : 0);

                return (
                  <div key={p.id} className={`flex items-center justify-between p-1.5 md:p-2 rounded-lg transition-all ${isPayer ? 'bg-red-900/30 border border-red-500/50' : 'bg-slate-800 border border-slate-700'} ${isOut ? 'opacity-40' : ''}`}>
                    <button disabled={isOut} onClick={() => { setIsSelfDraw(false); togglePayer(p.seatIndex); }} className="flex-1 text-left flex items-center gap-1.5 font-bold px-1 overflow-hidden">
                      {isPayer ? <CheckSquare size={16} className="text-red-400 shrink-0" /> : <Square size={16} className="text-slate-500 shrink-0" />}
                      <span className={`text-xs md:text-sm truncate ${isPayer ? 'text-white' : 'text-slate-300'}`}>{p.name}</span>
                    </button>
                    
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isPayer && <span className="text-[10px] md:text-xs font-black text-red-400 bg-red-950/50 px-1.5 py-0.5 rounded">-{thisPayerTaiPreview}台</span>}
                      <button onClick={() => {
                        const newBai = [...localBaiStatus]; newBai[p.seatIndex] = !newBai[p.seatIndex]; setLocalBaiStatus(newBai);
                      }} className={`px-2 py-1 rounded text-[10px] md:text-xs font-black transition-colors ${localBaiStatus[p.seatIndex] ? 'bg-amber-500 text-white' : 'bg-slate-700 text-slate-400'}`}>
                        有擺
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-900/50 p-2.5 md:p-4 rounded-xl border border-slate-700 space-y-2">
            
            <div className="flex justify-between items-center bg-slate-800 p-2 rounded-lg border border-indigo-500/30">
                <span className="text-xs font-bold text-indigo-300">⚡ 快速輸入台數</span>
                <div className="flex items-center gap-1.5">
                    <input
                        type="number" min="0" placeholder="自動"
                        value={manualTai} onChange={(e) => setManualTai(e.target.value)}
                        className="w-14 bg-slate-900 border border-indigo-500/50 rounded-md px-2 py-1 text-center font-black text-white text-xs md:text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <span className="text-slate-400 font-bold text-xs">台</span>
                </div>
            </div>

            <div>
              {renderTaiGroup('牌面', 'board')}
              {renderTaiGroup('胡法', 'method')}
              {renderTaiGroup('大牌型', 'big')}
            </div>
          </div>
        </div>

        <div className="p-3 md:p-4 bg-slate-800 border-t border-slate-700 shrink-0">
          <div className="flex flex-row justify-between items-center gap-2">
             <div className="flex flex-col gap-0.5 max-w-[50%]">
                <span className="text-[10px] md:text-xs text-slate-400 truncate">
                  {manualTai !== '' ? `手動: ${manualTai}台` : <>基礎: {baseTaiCount}台 {hasQingSelfBonus && <span className="text-green-400">+1(清自)</span>}</>}
                </span>
                <span className="bg-slate-900 px-2 py-1 md:px-3 md:py-1.5 rounded-lg border border-slate-700 text-xs md:text-sm font-bold flex items-center whitespace-nowrap">
                   共贏 <strong className="text-green-400 text-lg md:text-xl mx-1">{totalWinTaiPreview}</strong> 台
                </span>
             </div>
             <button onClick={handleSubmit} className="flex-1 py-2.5 md:py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95 text-sm md:text-base">
                送出分數
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------- 獨立組件：結算面板 -----------------
function SettlementModal({ roomData, onClose, onReset }) {
  const stats = roomData.players.map(p => {
    let totalMoney = 0; let selfDraws = 0; let discardsWin = 0; let discardLose = 0; let bigHands = 0; let history = [0];
    roomData.records.forEach(r => {
      const change = r.changes.find(c => c.seatIndex === p.seatIndex);
      if (change) totalMoney += change.money;
      history.push(totalMoney);
      if (r.winnerSeat === p.seatIndex) {
        if (r.isSelfDraw) selfDraws++; else discardsWin++;
        const hasBigHand = r.taiDetails.some(d => ['亂清', '正清', '哩咕'].includes(d));
        if (hasBigHand) bigHands++;
      } else if (!r.isSelfDraw && r.payers.includes(p.seatIndex)) {
        discardLose++;
      }
    });
    return { ...p, totalMoney, selfDraws, discardsWin, totalWins: selfDraws + discardsWin, discardLose, bigHands, history };
  }).sort((a, b) => b.totalMoney - a.totalMoney);

  const allValues = stats.flatMap(s => s.history);
  const maxVal = Math.max(0, ...allValues);
  const minVal = Math.min(0, ...allValues);
  const range = maxVal - minVal || 1;
  const height = 140; const width = 600;
  const colors = ['#818cf8', '#34d399', '#fbbf24', '#f43f5e']; 

  return (
    <div className="fixed inset-0 bg-slate-900/95 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-4">
      <div className="bg-slate-800 text-slate-100 w-full max-w-3xl rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        
        <div className="p-4 bg-slate-800 border-b border-slate-700 flex justify-between items-center text-center relative shrink-0">
          <h2 className="text-lg md:text-xl font-black text-amber-400 flex items-center gap-1.5 mx-auto">
            <Trophy size={20} /> 戰況統計
          </h2>
          <button onClick={onClose} className="absolute right-4 text-slate-400 hover:text-white p-1">✕</button>
        </div>

        <div className="p-3 md:p-6 space-y-4 md:space-y-6 overflow-y-auto custom-scrollbar flex-1">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4">
            {stats.map((s, idx) => (
              <div key={s.id} className={`p-2.5 md:p-4 rounded-xl flex flex-col items-center justify-center border text-center ${idx === 0 ? 'bg-amber-900/20 border-amber-500/50 shadow-sm' : 'bg-slate-900/50 border-slate-700'}`}>
                {idx === 0 && <Trophy size={14} className="text-amber-400 mb-1" />}
                <div className="font-bold text-xs md:text-sm text-slate-300 truncate w-full">{s.name}</div>
                <div className={`text-lg md:text-2xl font-black mt-0.5 ${s.totalMoney > 0 ? 'text-green-400' : s.totalMoney < 0 ? 'text-red-400' : 'text-slate-100'}`}>
                  {s.totalMoney > 0 ? `+${s.totalMoney}` : s.totalMoney}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-slate-900/50 rounded-xl border border-slate-700 overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar pb-1">
              <table className="w-full text-center text-xs md:text-sm whitespace-nowrap">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-700/50 bg-slate-800/30">
                    <th className="py-2 px-3 text-left font-medium">玩家</th>
                    <th className="py-2 px-3 font-medium">總胡</th>
                    <th className="py-2 px-3 font-medium text-amber-400">自摸</th>
                    <th className="py-2 px-3 font-medium text-fuchsia-400">大牌</th>
                    <th className="py-2 px-3 font-medium text-red-400">放槍</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50 font-bold">
                  {stats.map((s, i) => (
                    <tr key={s.id} className="hover:bg-slate-800/50">
                      <td className="py-2.5 px-3 text-left flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: colors[i % colors.length]}}></div>
                        <span>{s.name}</span>
                      </td>
                      <td className="py-2.5 px-3">{s.totalWins}</td>
                      <td className="py-2.5 px-3 text-amber-400">{s.selfDraws}</td>
                      <td className="py-2.5 px-3 text-fuchsia-400">{s.bigHands}</td>
                      <td className="py-2.5 px-3 text-red-400">{s.discardLose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-slate-900/50 rounded-xl border border-slate-700 p-3 md:p-4">
            <div className="flex items-center gap-2 font-bold text-slate-300 mb-3 text-xs md:text-sm">
              <TrendingUp size={16} className="text-green-400" /> 分數走勢
            </div>
            <div className="relative w-full h-[120px] md:h-[140px] border-b border-slate-600">
              <div className="absolute w-full border-t border-dashed border-slate-500" style={{ bottom: `${Math.abs(minVal) / range * 100}%` }}></div>
              <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="overflow-visible">
                {stats.map((s, idx) => {
                  const points = s.history.map((val, i) => {
                    const x = s.history.length > 1 ? (i / (s.history.length - 1)) * width : width/2;
                    const y = height - ((val - minVal) / range) * height;
                    return `${x},${y}`;
                  }).join(' ');
                  return <polyline key={s.id} points={points} fill="none" stroke={colors[idx % colors.length]} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>;
                })}
              </svg>
            </div>
          </div>
        </div>

        <div className="p-3 md:p-5 bg-slate-800 border-t border-slate-700 flex justify-between gap-2 shrink-0">
           <button onClick={onClose} className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs md:text-sm font-bold rounded-lg transition-all">
              返回
           </button>
           <button onClick={onReset} className="flex-1 py-2 bg-red-600 hover:bg-red-500 text-white text-xs md:text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-1">
              <AlertTriangle size={14} />清空重來
           </button>
        </div>
      </div>
    </div>
  );
}
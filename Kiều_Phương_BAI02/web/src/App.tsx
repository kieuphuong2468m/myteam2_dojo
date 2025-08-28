import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Phase = 'idle' | 'playing' | 'finished';

type Brick = { x: number; y: number; w: number; h: number; alive: boolean };

export function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [rows, setRows] = useState<number>(5);
  const [cols, setCols] = useState<number>(10);
  const [level, setLevel] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [best, setBest] = useState<number>(Number(localStorage.getItem('boBest') || '0'));
  const [last, setLast] = useState<number>(Number(localStorage.getItem('boLast') || '0'));
  const [lastLevel, setLastLevel] = useState<number>(Number(localStorage.getItem('boLastLevel') || '0'));
  const [history, setHistory] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem('boHistory') || '[]'); } catch { return []; } });
  const [isConnected, setIsConnected] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // game state
  const paddle = useRef({ x: 240 - 40, y: 300, w: 80, h: 10, speed: 6, left: false, right: false });
  const ball = useRef({ x: 240, y: 160, r: 6, vx: 3, vy: -3 });
  const bricks = useRef<Brick[]>([]);
  const brickArea = useRef({ top: 40, left: 10, right: 470, pad: 4 });

  useEffect(() => {
    const t = setTimeout(() => setIsConnected(false), 100);
    return () => clearTimeout(t);
  }, []);

  const persist = (lastVal: number, bestVal: number, historyVals: number[], lastLvl: number) => {
    localStorage.setItem('boLast', String(lastVal));
    localStorage.setItem('boBest', String(bestVal));
    localStorage.setItem('boLastLevel', String(lastLvl));
    localStorage.setItem('boHistory', JSON.stringify(historyVals));
  };

  const startOnChain = async (r: number, c: number, lvl: number) => {
    // TODO: call IActions.start_game(rows=r, cols=c, level=lvl)
  };
  const endOnChain = async (sc: number, lvl: number) => {
    // TODO: call IActions.submit_score(score=sc, level=lvl)
  };

  const initBricks = useCallback((r: number, c: number) => {
    const areaW = brickArea.current.right - brickArea.current.left;
    const w = Math.floor((areaW - (c + 1) * brickArea.current.pad) / c);
    const h = 16;
    const list: Brick[] = [];
    for (let i = 0; i < r; i++) {
      for (let j = 0; j < c; j++) {
        const x = brickArea.current.left + brickArea.current.pad + j * (w + brickArea.current.pad);
        const y = brickArea.current.top + brickArea.current.pad + i * (h + brickArea.current.pad);
        list.push({ x, y, w, h, alive: true });
      }
    }
    bricks.current = list;
  }, []);

  const start = useCallback(async () => {
    const r = Math.max(2, Math.min(10, rows));
    const c = Math.max(4, Math.min(16, cols));
    await startOnChain(r, c, level);
    setScore(0);
    paddle.current = { x: 240 - 40, y: 300, w: 80, h: 10, speed: 6, left: false, right: false };
    ball.current = { x: 240, y: 160, r: 6, vx: 3 * (Math.random() < 0.5 ? -1 : 1), vy: -3 };
    initBricks(r, c);
    setPhase('playing');
  }, [rows, cols, level, initBricks]);

  const endGame = useCallback(async (win: boolean) => {
    const sc = score;
    const lvl = win ? level + 1 : level;
    await endOnChain(sc, lvl);
    const newLast = sc;
    const newBest = Math.max(best, newLast);
    const newHistory = [...history, newLast].slice(-10);
    setLast(newLast);
    setBest(newBest);
    setLastLevel(lvl);
    setHistory(newHistory);
    persist(newLast, newBest, newHistory, lvl);
    setPhase('finished');
  }, [score, level, best, history]);

  const tick = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // move paddle
    if (paddle.current.left) paddle.current.x -= paddle.current.speed;
    if (paddle.current.right) paddle.current.x += paddle.current.speed;
    paddle.current.x = Math.max(0, Math.min(canvas.width - paddle.current.w, paddle.current.x));

    // move ball
    ball.current.x += ball.current.vx;
    ball.current.y += ball.current.vy;
    if (ball.current.x < ball.current.r || ball.current.x > canvas.width - ball.current.r) ball.current.vx *= -1;
    if (ball.current.y < ball.current.r) ball.current.vy *= -1;
    if (ball.current.y > canvas.height + ball.current.r) { // lose
      cancelAnimationFrame(rafRef.current!); rafRef.current = null; endGame(false); return;
    }

    // paddle collision
    const p = paddle.current;
    if (ball.current.y + ball.current.r >= p.y && ball.current.y - ball.current.r <= p.y + p.h && ball.current.x >= p.x && ball.current.x <= p.x + p.w && ball.current.vy > 0) {
      ball.current.vy *= -1;
      const hitPos = (ball.current.x - p.x) / p.w - 0.5; // -0.5..0.5
      ball.current.vx = (3 + level * 0.2) * (hitPos * 3);
    }

    // brick collisions
    let aliveCount = 0;
    for (const b of bricks.current) {
      if (!b.alive) continue; aliveCount++;
      if (ball.current.x + ball.current.r > b.x && ball.current.x - ball.current.r < b.x + b.w && ball.current.y + ball.current.r > b.y && ball.current.y - ball.current.r < b.y + b.h) {
        b.alive = false;
        setScore((s: number) => s + 10);
        ball.current.vy *= -1;
      }
    }
    if (aliveCount === 0) { cancelAnimationFrame(rafRef.current!); rafRef.current = null; endGame(true); return; }

    // draw
    // paddle
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(p.x, p.y, p.w, p.h);
    // ball
    ctx.beginPath(); ctx.arc(ball.current.x, ball.current.y, ball.current.r, 0, Math.PI * 2); ctx.fillStyle = '#22c55e'; ctx.fill();
    // bricks
    for (const b of bricks.current) { if (!b.alive) continue; ctx.fillStyle = '#0ea5e9'; ctx.fillRect(b.x, b.y, b.w, b.h); }

    // hud
    ctx.fillStyle = '#94a3b8'; ctx.font = '12px system-ui'; ctx.fillText(`Score: ${score}`, 10, 16);
    ctx.fillText(`Level: ${level}`, 420, 16);

    rafRef.current = requestAnimationFrame(tick);
  }, [endGame, level, score]);

  useEffect(() => {
    if (phase === 'playing' && !rafRef.current) rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; } };
  }, [phase, tick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.key === 'ArrowLeft') paddle.current.left = true;
      if (e.key === 'ArrowRight') paddle.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (e.key === 'ArrowLeft') paddle.current.left = false;
      if (e.key === 'ArrowRight') paddle.current.right = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); };
  }, [phase]);

  const color = useMemo(() => {
    if (phase === 'playing') return '#16a34a';
    if (phase === 'finished') return '#0ea5e9';
    return '#334155';
  }, [phase]);

  return (
    <div className="container">
      <h1>Breakout (Dojo)</h1>
      <p className="sub">Clear all bricks with your ball and paddle. Best score is saved on-chain when connected.</p>

      {!isConnected && (
        <div className="status offline">
          <span>🔴 Offline Mode - Scores saved locally</span>
        </div>
      )}

      <div className="panel" style={{ background: color }}>
        {phase === 'idle' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Choose brick rows/cols and level, then Start. Use ← → to move.</div>
            <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              <label>Rows <input type="number" min={2} max={10} value={rows} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRows(Number(e.target.value))} style={{ width: 90, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
              <label>Cols <input type="number" min={4} max={16} value={cols} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCols(Number(e.target.value))} style={{ width: 90, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
              <label>Level <input type="number" min={1} max={10} value={level} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLevel(Number(e.target.value))} style={{ width: 90, padding: '.4rem', borderRadius: 6, border: '1px solid #475569', background: '#111827', color: '#e5e7eb' }} /></label>
            </div>
          </div>
        )}
        {phase !== 'idle' && (
          <div className="result" style={{ textAlign: 'center' }}>
            <div className="msg" style={{ marginBottom: '.5rem' }}>Score: <strong>{score}</strong> · Level: <strong>{level}</strong></div>
            <canvas ref={canvasRef} width={480} height={320} style={{ background: '#0b1220', borderRadius: 6, border: '1px solid #334155' }} />
          </div>
        )}
        {phase === 'finished' && (
          <div className="result">
            <div>Last Score: <strong>{last}</strong> · Best Score: <strong>{best}</strong> · Last Level: <strong>{lastLevel}</strong></div>
          </div>
        )}
      </div>

      <div className="actions">
        <button onClick={start} disabled={phase === 'playing'}>Start</button>
        <button onClick={() => endGame(false)} disabled={phase !== 'playing'}>End</button>
        <button onClick={() => { setPhase('idle'); setScore(0); }}>Reset</button>
      </div>

      {history.length > 0 && (
        <div className="history">
          <h3>Recent Scores</h3>
          <div className="history-list">
            {history.slice().reverse().map((t: number, i: number) => (
              <span key={i} className="time-badge">{t}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

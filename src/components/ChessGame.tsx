import React, { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import Board from './Board';
import Engine from '../engine/Engine';
import { GeminiService } from '../services/GeminiService';

const ChessGame: React.FC = () => {
    // Game State
    const [game, setGame] = useState(new Chess());
    const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white');
    const [status, setStatus] = useState<string>('');
    const [gameMode, setGameMode] = useState<'PvP' | 'PvAI'>('PvP');
    const [aiColor, setAiColor] = useState<'white' | 'black'>('black');

    // Companion State
    const [evalScore, setEvalScore] = useState<string>('0.00');
    const [bestMove, setBestMove] = useState<string>('');
    const [advice, setAdvice] = useState<string>('Ready to analyze.');
    const [apiKey, setApiKey] = useState<string>('');
    const [coachLoading, setCoachLoading] = useState(false);
    const engineRef = useRef<Engine | null>(null);

    // Refs to access fresh state inside callbacks
    const gameRef = useRef(game);
    const gameModeRef = useRef(gameMode);
    const aiColorRef = useRef(aiColor);

    useEffect(() => { gameRef.current = game; }, [game]);
    useEffect(() => { gameModeRef.current = gameMode; }, [gameMode]);
    useEffect(() => { aiColorRef.current = aiColor; }, [aiColor]);

    // Initialize Engine
    useEffect(() => {
        const engine = new Engine((data) => {
            // Parse UCI messages
            if (data.startsWith('info depth')) {
                const scoreMatch = data.match(/score cp (-?\d+)/);
                const mateMatch = data.match(/score mate (-?\d+)/);
                const pvMatch = data.match(/ pv (.+)/);

                if (mateMatch) {
                    const movesToMate = mateMatch[1];
                    setEvalScore(`Mate in ${Math.abs(parseInt(movesToMate))}`);
                    setAdvice(`Checkmate is imminent! (${movesToMate} moves)`);
                } else if (scoreMatch) {
                    const rawScore = parseInt(scoreMatch[1]);
                    // Access fresh game state from Ref
                    const turnMultiplier = gameRef.current.turn() === 'w' ? 1 : -1;
                    const normalizedScore = (rawScore * turnMultiplier) / 100;

                    setEvalScore(normalizedScore > 0 ? `+${normalizedScore.toFixed(2)}` : `${normalizedScore.toFixed(2)}`);

                    if (normalizedScore > 1.5) setAdvice("White has a clear advantage. Look for tactical blows.");
                    else if (normalizedScore < -1.5) setAdvice("Black is winning. Play defensively or look for counterplay.");
                    else if (Math.abs(normalizedScore) < 0.5) setAdvice("The position is balanced. Focus on piece activity.");
                    else setAdvice("Slight advantage. Try to improve your position.");
                }

                if (pvMatch) {
                    const bestLine = pvMatch[1].split(' ')[0];
                    setBestMove(bestLine);
                }
            }

            // AI Move Handling
            if (data.startsWith('bestmove')) {
                const bestMove = data.split(' ')[1];
                const currentGameMode = gameModeRef.current;
                const currentAiColor = aiColorRef.current;
                const currentGame = gameRef.current;

                if (currentGameMode === 'PvAI' && currentGame.turn() === currentAiColor.charAt(0)) {
                    const from = bestMove.substring(0, 2);
                    const to = bestMove.substring(2, 4);
                    const promotion = bestMove.length > 4 ? bestMove.charAt(4) : undefined;

                    makeAMove({ from, to, promotion });
                }
            }
        });
        engineRef.current = engine;

        return () => {
            engine.quit();
        };
    }, []); // Run once on mount

    useEffect(() => {
        updateStatus();

        if (engineRef.current) {
            engineRef.current.stop();

            const isAiTurn = gameMode === 'PvAI' && game.turn() === aiColor.charAt(0);

            if (isAiTurn) {
                if (!game.isGameOver()) {
                    engineRef.current.evaluatePosition(game.fen(), 10);
                }
            } else {
                if (!game.isGameOver()) {
                    engineRef.current.evaluatePosition(game.fen(), 15);
                }
            }
        }
    }, [game, gameMode, aiColor]);

    useEffect(() => {
        const storedKey = localStorage.getItem('gemini_api_key');
        if (storedKey) setApiKey(storedKey);
    }, []);

    const handleAskCoach = async () => {
        if (!apiKey) return;
        setCoachLoading(true);
        setAdvice("Consulting the Grandmaster...");

        try {
            const service = new GeminiService(apiKey);
            const fen = gameRef.current.fen();
            const history = gameRef.current.pgn();

            const coachAdvice = await service.getAdvice(fen, evalScore, bestMove, history);
            setAdvice(coachAdvice);

            // Re-announce engine eval context after advice? No, keep it clean.
        } catch (e) {
            setAdvice("The coach is unreachable at the moment.");
        } finally {
            setCoachLoading(false);
        }
    };


    function makeAMove(move: any) {
        // Use gameRef to ensure we have the latest state even when called from stale closures
        const gameCopy = new Chess(gameRef.current.fen());
        try {
            const result = gameCopy.move(move);
            setGame(gameCopy);
            return result;
        } catch (e) {
            return null;
        }
    }

    function onPieceDrop(sourceSquare: string, targetSquare: string) {
        // If it's AI turn, don't allow human move
        if (gameMode === 'PvAI' && game.turn() === aiColor.charAt(0)) return false;

        const move = makeAMove({
            from: sourceSquare,
            to: targetSquare,
            promotion: 'q',
        });

        if (move === null) return false;
        return true;
    }

    function updateStatus() {
        let statusText = '';
        let moveColor = game.turn() === 'b' ? 'Black' : 'White';

        if (game.isCheckmate()) {
            statusText = `Game over, ${moveColor} is in checkmate.`;
        } else if (game.isDraw()) {
            statusText = 'Game over, drawn position';
        } else {
            statusText = `${moveColor} to move`;
            if (game.isCheck()) {
                statusText += `, ${moveColor} is in check`;
            }
        }
        setStatus(statusText);
    }

    function resetGame() {
        setGame(new Chess());
    }

    return (
        <div style={{ display: 'flex', gap: '40px', justifyContent: 'center', alignItems: 'flex-start', flexWrap: 'wrap', fontFamily: 'Inter, sans-serif' }}>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                <div className="game-info" style={{ fontSize: '1.2em', fontWeight: 'bold' }}>
                    {status}
                </div>

                <div className="board-container" style={{ width: '450px', maxWidth: '90vw' }}>
                    <Board game={game} onPieceDrop={onPieceDrop} boardOrientation={boardOrientation} />
                </div>

                <div className="controls" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button onClick={resetGame}>New Game</button>
                    <button onClick={() => setBoardOrientation(boardOrientation === 'white' ? 'black' : 'white')}>
                        Flip Board
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginLeft: '20px', backgroundColor: '#333', padding: '5px 10px', borderRadius: '8px' }}>
                        <label>Mode:</label>
                        <select
                            value={gameMode}
                            onChange={(e) => setGameMode(e.target.value as any)}
                            style={{ background: '#222', color: 'white', border: '1px solid #555', padding: '5px', borderRadius: '4px' }}
                        >
                            <option value="PvP">Human vs Human</option>
                            <option value="PvAI">Human vs AI</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Companion UI */}
            <div className="companion-panel" style={{
                width: '320px',
                backgroundColor: '#1a1a1a',
                padding: '24px',
                borderRadius: '16px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                border: '1px solid #333',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0, background: 'linear-gradient(45deg, #646cff, #a481ff)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        Companion
                    </h2>
                    <div className="pulse-indicator" style={{ width: '10px', height: '10px', backgroundColor: '#4caf50', borderRadius: '50%', boxShadow: '0 0 10px #4caf50' }}></div>
                </div>

                <div className="stat-card" style={{ background: '#242424', padding: '15px', borderRadius: '10px', border: '1px solid #3a3a3a' }}>
                    <div style={{ fontSize: '0.85em', color: '#999', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '5px' }}>Evaluation</div>
                    <div style={{ fontSize: '2.5em', fontWeight: '700', color: parseFloat(evalScore) > 0 ? '#81c784' : parseFloat(evalScore) < 0 ? '#e57373' : 'white' }}>
                        {evalScore}
                    </div>
                </div>

                <div className="stat-card" style={{ background: '#242424', padding: '15px', borderRadius: '10px', border: '1px solid #3a3a3a' }}>
                    <div style={{ fontSize: '0.85em', color: '#999', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '5px' }}>Best Move</div>
                    <div style={{ fontSize: '1.4em', fontFamily: 'monospace', color: '#ffd740', background: 'rgba(255, 215, 64, 0.1)', padding: '5px 10px', borderRadius: '5px', display: 'inline-block' }}>
                        {bestMove || '...'}
                    </div>
                </div>

                <div className="advice-box" style={{ padding: '15px', backgroundColor: 'rgba(100, 108, 255, 0.1)', borderRadius: '10px', borderLeft: '4px solid #646cff', minHeight: '80px' }}>
                    <div style={{ fontSize: '0.9em', fontWeight: 'bold', color: '#a481ff', marginBottom: '5px' }}>Advisor Says:</div>
                    <p style={{ margin: 0, lineHeight: '1.5', fontSize: '0.95em', color: '#ddd' }}>{advice}</p>
                    {coachLoading && <div style={{ fontSize: '0.8em', color: '#aaa', marginTop: '10px' }}>Analyzing with Gemini...</div>}
                </div>

                {/* API Key / Coach Actions */}
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {!apiKey ? (
                        <div style={{ display: 'flex', gap: '5px' }}>
                            <input
                                type="password"
                                placeholder="Enter Gemini API Key"
                                style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #444', background: '#222', color: 'white' }}
                                onBlur={(e) => {
                                    if (e.target.value) {
                                        setApiKey(e.target.value);
                                        localStorage.setItem('gemini_api_key', e.target.value);
                                    }
                                }}
                            />
                        </div>
                    ) : (
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <button
                                onClick={handleAskCoach}
                                disabled={coachLoading}
                                style={{ flex: 1, background: 'linear-gradient(45deg, #646cff, #a481ff)', color: 'white', border: 'none' }}
                            >
                                {coachLoading ? 'Thinking...' : 'Ask Coach AI 🧠'}
                            </button>
                            <button
                                onClick={() => { setApiKey(''); localStorage.removeItem('gemini_api_key'); }}
                                style={{ padding: '0 10px', fontSize: '0.8em', background: 'transparent', border: '1px solid #444' }}
                                title="Clear API Key"
                            >
                                ✕
                            </button>
                        </div>
                    )}
                    <div className="engine-status" style={{ fontSize: '0.8em', color: '#555', textAlign: 'center' }}>
                        Stockfish 10 • {gameMode}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChessGame;

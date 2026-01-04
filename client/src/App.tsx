import { useState, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { CharacterType } from './types';
import { CharacterSelect } from './components/CharacterSelect';
import { GameCanvas } from './components/GameCanvas';

function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [playerId, setPlayerId] = useState<string>('');
  const [winner, setWinner] = useState<string | null>(null);

  useEffect(() => {
    const newSocket = io('http://localhost:3000');
    setSocket(newSocket);
    setPlayerId(newSocket.id || '');

    newSocket.on('connect', () => {
      console.log('Connected to server');
      setPlayerId(newSocket.id || '');
    });

    newSocket.on('gameWon', (winnerId: string, winnerName: string) => {
      setWinner(winnerName);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const handleCharacterSelect = (characterType: CharacterType, playerName: string) => {
    if (socket) {
      socket.emit('selectCharacter', characterType, playerName);
      setGameStarted(true);
    }
  };

  const handleRestart = () => {
    setWinner(null);
    setGameStarted(false);
  };

  if (winner) {
    return (
      <div style={styles.winScreen}>
        <h1 style={styles.winTitle}>ゲーム終了!</h1>
        <h2 style={styles.winnerText}>{winner} の勝利!</h2>
        <button onClick={handleRestart} style={styles.restartButton}>
          タイトルに戻る
        </button>
      </div>
    );
  }

  if (!socket) {
    return (
      <div style={styles.loading}>
        <h1>接続中...</h1>
      </div>
    );
  }

  if (!gameStarted) {
    return <CharacterSelect onSelect={handleCharacterSelect} />;
  }

  return <GameCanvas socket={socket} playerId={playerId} />;
}

const styles: Record<string, React.CSSProperties> = {
  loading: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    backgroundColor: '#1a1a1a',
    color: '#fff',
    fontFamily: 'monospace',
  },
  winScreen: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    backgroundColor: '#1a1a1a',
    color: '#fff',
    fontFamily: 'monospace',
  },
  winTitle: {
    fontSize: '3rem',
    marginBottom: '20px',
  },
  winnerText: {
    fontSize: '2rem',
    color: '#ff6600',
    marginBottom: '40px',
  },
  restartButton: {
    padding: '15px 40px',
    fontSize: '18px',
    backgroundColor: '#ff6600',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
};

export default App;

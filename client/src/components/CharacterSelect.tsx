import { useState } from 'react';
import { CharacterType, CHARACTER_CONFIGS } from '../types';

interface CharacterSelectProps {
  onSelect: (characterType: CharacterType, playerName: string) => void;
}

export function CharacterSelect({ onSelect }: CharacterSelectProps) {
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterType | null>(null);
  const [playerName, setPlayerName] = useState('');

  const handleStart = () => {
    if (selectedCharacter && playerName.trim()) {
      onSelect(selectedCharacter, playerName);
    }
  };

  const characterInfo = {
    [CharacterType.NARUTO]: {
      name: 'ナルト',
      description: '近接・撹乱型',
      strengths: ['高HP', '螺旋丸', '影分身'],
      weaknesses: ['外した時の隙が大きい'],
    },
    [CharacterType.SASUKE]: {
      name: 'サスケ',
      description: '高機動・一点突破型',
      strengths: ['高速移動', '千鳥', '写輪眼'],
      weaknesses: ['低HP', '千鳥使用時全員に位置バレ'],
    },
    [CharacterType.SAKURA]: {
      name: 'サクラ',
      description: 'サポート兼破壊者',
      strengths: ['超高火力', '地形破壊', '回復'],
      weaknesses: ['短射程'],
    },
    [CharacterType.KAKASHI]: {
      name: 'カカシ',
      description: '万能・罠型',
      strengths: ['バランス', 'コピー忍術', '神威'],
      weaknesses: ['自分から何も始められない'],
    },
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>キャラクター選択</h1>

      <div style={styles.nameInput}>
        <input
          type="text"
          placeholder="プレイヤー名を入力"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          style={styles.input}
        />
      </div>

      <div style={styles.characterGrid}>
        {Object.values(CharacterType).map((type) => {
          const config = CHARACTER_CONFIGS[type];
          const info = characterInfo[type];
          const isSelected = selectedCharacter === type;

          return (
            <div
              key={type}
              onClick={() => setSelectedCharacter(type)}
              style={{
                ...styles.characterCard,
                ...(isSelected ? styles.selectedCard : {}),
              }}
            >
              <h2 style={styles.characterName}>{info.name}</h2>
              <p style={styles.characterDescription}>{info.description}</p>

              <div style={styles.stats}>
                <div>HP: {config.hp}</div>
                <div>攻撃力: {config.attackPower}</div>
                <div>射程: {config.attackRange}</div>
                <div>速度: {config.moveSpeed}</div>
              </div>

              <div style={styles.section}>
                <strong>強み:</strong>
                <ul>
                  {info.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div style={styles.section}>
                <strong>弱点:</strong>
                <ul>
                  {info.weaknesses.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={handleStart}
        disabled={!selectedCharacter || !playerName.trim()}
        style={styles.startButton}
      >
        ゲーム開始
      </button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '20px',
    maxWidth: '1200px',
    margin: '0 auto',
    fontFamily: 'monospace',
    backgroundColor: '#1a1a1a',
    color: '#fff',
    minHeight: '100vh',
  },
  title: {
    textAlign: 'center',
    fontSize: '2rem',
    marginBottom: '20px',
  },
  nameInput: {
    textAlign: 'center',
    marginBottom: '30px',
  },
  input: {
    padding: '10px 20px',
    fontSize: '16px',
    backgroundColor: '#2a2a2a',
    color: '#fff',
    border: '2px solid #444',
    borderRadius: '4px',
    outline: 'none',
  },
  characterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '20px',
    marginBottom: '30px',
  },
  characterCard: {
    padding: '20px',
    backgroundColor: '#2a2a2a',
    border: '2px solid #444',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  selectedCard: {
    borderColor: '#ff6600',
    backgroundColor: '#333',
  },
  characterName: {
    fontSize: '1.5rem',
    marginBottom: '10px',
    color: '#ff6600',
  },
  characterDescription: {
    fontSize: '0.9rem',
    color: '#aaa',
    marginBottom: '15px',
  },
  stats: {
    fontSize: '0.85rem',
    marginBottom: '15px',
    lineHeight: '1.6',
  },
  section: {
    fontSize: '0.85rem',
    marginTop: '10px',
  },
  startButton: {
    display: 'block',
    margin: '0 auto',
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

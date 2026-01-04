import { useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import type {
  Player,
  MapChunk,
  Position,
} from '../types';
import {
  TileType,
  SkillType,
  GAME_CONSTANTS,
} from '../types';

interface GameCanvasProps {
  socket: Socket;
  playerId: string;
}

export function GameCanvas({ socket, playerId }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentChunk, setCurrentChunk] = useState<MapChunk | null>(null);
  const [chunks, setChunks] = useState<Map<string, MapChunk>>(new Map());
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [keys, setKeys] = useState<Set<string>>(new Set());

  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;
  const TILE_SIZE = GAME_CONSTANTS.TILE_SIZE;

  // ゲーム状態の更新
  useEffect(() => {
    socket.on('gameState', (state: any) => {
      setPlayers(state.players);
      const player = state.players.find((p: Player) => p.id === playerId);
      if (player) {
        setCurrentPlayer(player);
      }
    });

    socket.on('chunkLoaded', (chunk: MapChunk) => {
      const key = `${chunk.pageX},${chunk.pageY}`;
      setChunks((prev) => new Map(prev).set(key, chunk));
      setCurrentChunk(chunk);
    });

    socket.on('playerMoved', (movedPlayerId: string, position: Position) => {
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === movedPlayerId ? { ...p, position } : p
        )
      );
    });

    return () => {
      socket.off('gameState');
      socket.off('chunkLoaded');
      socket.off('playerMoved');
    };
  }, [socket, playerId]);

  // キー入力
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      setKeys((prev) => new Set(prev).add(e.key));
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setKeys((prev) => {
        const newKeys = new Set(prev);
        newKeys.delete(e.key);
        return newKeys;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // 移動処理
  useEffect(() => {
    const interval = setInterval(() => {
      let dx = 0;
      let dy = 0;

      if (keys.has('w') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('a') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) dx += 1;

      if (dx !== 0 || dy !== 0) {
        // 正規化
        const length = Math.sqrt(dx * dx + dy * dy);
        socket.emit('move', { x: dx / length, y: dy / length });
      }

      // スキル使用
      if (keys.has('q')) {
        // スキル1
        if (currentPlayer?.skills[0]) {
          socket.emit('useSkill', currentPlayer.skills[0].type);
        }
      }
      if (keys.has('e')) {
        // スキル2
        if (currentPlayer?.skills[1]) {
          socket.emit('useSkill', currentPlayer.skills[1].type);
        }
      }

      // 巻物収集
      if (keys.has('f')) {
        socket.emit('collectScroll');
      }

      // 脱出
      if (keys.has('r')) {
        socket.emit('escape');
      }
    }, 1000 / 60); // 60 FPS

    return () => clearInterval(interval);
  }, [keys, socket, currentPlayer]);

  // 描画
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentPlayer || !currentChunk) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      // 背景クリア
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // カメラ位置（プレイヤー中心）
      const cameraX = currentPlayer.position.x * TILE_SIZE - CANVAS_WIDTH / 2;
      const cameraY = currentPlayer.position.y * TILE_SIZE - CANVAS_HEIGHT / 2;

      // マップ描画
      drawMap(ctx, currentChunk, cameraX, cameraY);

      // プレイヤー描画
      drawPlayers(ctx, players, cameraX, cameraY);

      // UI描画
      drawUI(ctx);
    };

    const animationId = requestAnimationFrame(function animate() {
      draw();
      requestAnimationFrame(animate);
    });

    return () => cancelAnimationFrame(animationId);
  }, [currentPlayer, currentChunk, players]);

  const drawMap = (ctx: CanvasRenderingContext2D, chunk: MapChunk, cameraX: number, cameraY: number) => {
    const startX = Math.max(0, Math.floor(cameraX / TILE_SIZE));
    const startY = Math.max(0, Math.floor(cameraY / TILE_SIZE));
    const endX = Math.min(GAME_CONSTANTS.CHUNK_SIZE, Math.ceil((cameraX + CANVAS_WIDTH) / TILE_SIZE));
    const endY = Math.min(GAME_CONSTANTS.CHUNK_SIZE, Math.ceil((cameraY + CANVAS_HEIGHT) / TILE_SIZE));

    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const tile = chunk.tiles[y]?.[x];
        if (!tile) continue;

        const screenX = x * TILE_SIZE - cameraX;
        const screenY = y * TILE_SIZE - cameraY;

        // タイル色
        const colors: Record<TileType, string> = {
          [TileType.FLOOR]: '#333',
          [TileType.WALL]: '#666',
          [TileType.CHAKRA_ZONE]: '#44f',
          [TileType.FOREST]: '#2a4',
          [TileType.FOG]: '#aaa',
          [TileType.SCROLL]: '#ff0',
          [TileType.ESCAPE_POINT]: '#f0f',
        };

        ctx.fillStyle = colors[tile] || '#333';
        ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);

        // グリッド
        ctx.strokeStyle = '#222';
        ctx.strokeRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
      }
    }
  };

  const drawPlayers = (ctx: CanvasRenderingContext2D, players: Player[], cameraX: number, cameraY: number) => {
    players.forEach((player) => {
      if (!player.isAlive || player.isInvisible) return;

      const screenX = player.position.x * TILE_SIZE - cameraX;
      const screenY = player.position.y * TILE_SIZE - cameraY;

      // プレイヤーの色
      const colors: Record<string, string> = {
        NARUTO: '#ff8800',
        SASUKE: '#4444ff',
        SAKURA: '#ff44ff',
        KAKASHI: '#888888',
      };

      ctx.fillStyle = colors[player.character.type] || '#fff';
      ctx.beginPath();
      ctx.arc(screenX + TILE_SIZE / 2, screenY + TILE_SIZE / 2, TILE_SIZE / 2 - 2, 0, Math.PI * 2);
      ctx.fill();

      // 名前
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(player.name, screenX + TILE_SIZE / 2, screenY - 5);

      // HPバー
      const hpPercent = player.character.hp / player.character.maxHp;
      ctx.fillStyle = '#f00';
      ctx.fillRect(screenX, screenY + TILE_SIZE + 2, TILE_SIZE, 4);
      ctx.fillStyle = '#0f0';
      ctx.fillRect(screenX, screenY + TILE_SIZE + 2, TILE_SIZE * hpPercent, 4);
    });
  };

  const drawUI = (ctx: CanvasRenderingContext2D) => {
    if (!currentPlayer) return;

    // プレイヤー情報
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(10, 10, 200, 120);

    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${currentPlayer.name}`, 20, 30);
    ctx.fillText(`HP: ${currentPlayer.character.hp}/${currentPlayer.character.maxHp}`, 20, 50);
    ctx.fillText(`巻物: ${currentPlayer.scrollsCollected}/3`, 20, 70);

    // スキル
    currentPlayer.skills.forEach((skill, i) => {
      const cooldownPercent = 1 - skill.currentCooldown / skill.cooldown;
      ctx.fillText(`[${i === 0 ? 'Q' : 'E'}] ${skill.type}`, 20, 90 + i * 20);
      ctx.fillStyle = '#444';
      ctx.fillRect(20, 95 + i * 20, 100, 8);
      ctx.fillStyle = '#0f0';
      ctx.fillRect(20, 95 + i * 20, 100 * cooldownPercent, 8);
      ctx.fillStyle = '#fff';
    });

    // 操作説明
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(10, CANVAS_HEIGHT - 80, 200, 70);
    ctx.fillStyle = '#fff';
    ctx.font = '12px monospace';
    ctx.fillText('WASD: 移動', 20, CANVAS_HEIGHT - 60);
    ctx.fillText('Q/E: スキル', 20, CANVAS_HEIGHT - 45);
    ctx.fillText('F: 巻物収集', 20, CANVAS_HEIGHT - 30);
    ctx.fillText('R: 脱出', 20, CANVAS_HEIGHT - 15);
  };

  return (
    <div style={{ backgroundColor: '#000', padding: '20px' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        style={{ border: '2px solid #444', display: 'block', margin: '0 auto' }}
      />
    </div>
  );
}

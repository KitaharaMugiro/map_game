import { Server, Socket } from 'socket.io';
import {
  Player,
  GameState,
  CharacterType,
  Position,
  SkillType,
  MapChunk,
  CHARACTER_CONFIGS,
  SKILL_CONFIGS,
  GAME_CONSTANTS,
  TileType,
  ClientToServerEvents,
  ServerToClientEvents,
} from './types';
import { MapGenerator } from './mapGenerator';

export class GameServer {
  private io: Server;
  private gameState: GameState;
  private mapGenerator: MapGenerator;
  private mapChunks: Map<string, MapChunk>;

  constructor(io: Server) {
    this.io = io;
    this.mapGenerator = new MapGenerator();
    this.mapChunks = new Map();
    this.gameState = {
      players: new Map(),
      mapChunks: this.mapChunks,
      escapePoint: { x: 16, y: 16, pageX: 0, pageY: 0 },
      gameStarted: false,
    };

    // 初期チャンクを生成
    this.loadChunk(0, 0);

    this.setupSocketHandlers();
  }

  private setupSocketHandlers() {
    this.io.on('connection', (socket: Socket) => {
      console.log(`Player connected: ${socket.id}`);

      // キャラクター選択
      socket.on('selectCharacter', (characterType: CharacterType, playerName: string) => {
        this.handleCharacterSelect(socket, characterType, playerName);
      });

      // 移動
      socket.on('move', (direction: { x: number; y: number }) => {
        this.handleMove(socket, direction);
      });

      // 攻撃
      socket.on('attack', (targetPosition: Position) => {
        this.handleAttack(socket, targetPosition);
      });

      // スキル使用
      socket.on('useSkill', (skillType: SkillType, targetPosition?: Position) => {
        this.handleSkillUse(socket, skillType, targetPosition);
      });

      // 巻物収集
      socket.on('collectScroll', () => {
        this.handleScrollCollect(socket);
      });

      // 脱出
      socket.on('escape', () => {
        this.handleEscape(socket);
      });

      // 切断
      socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);
        this.gameState.players.delete(socket.id);
        this.broadcastGameState();
      });
    });
  }

  private handleCharacterSelect(socket: Socket, characterType: CharacterType, playerName: string) {
    const config = CHARACTER_CONFIGS[characterType];
    const initialChunk = this.mapChunks.get('0,0')!;
    const spawnPos = this.mapGenerator.getSpawnPosition(initialChunk);

    const player: Player = {
      id: socket.id,
      name: playerName,
      character: {
        type: characterType,
        ...config,
      },
      position: spawnPos,
      direction: 0,
      isAlive: true,
      scrollsCollected: 0,
      skills: config.skills.map((skillType) => ({
        ...SKILL_CONFIGS[skillType],
        currentCooldown: 0,
      })),
    };

    this.gameState.players.set(socket.id, player);
    this.gameState.gameStarted = true;

    // プレイヤーに初期チャンクを送信
    socket.emit('chunkLoaded', initialChunk);
    socket.emit('playerJoined', player);

    this.broadcastGameState();
  }

  private handleMove(socket: Socket, direction: { x: number; y: number }) {
    const player = this.gameState.players.get(socket.id);
    if (!player || !player.isAlive) return;

    const speed = player.character.moveSpeed * 0.1;
    let newX = player.position.x + direction.x * speed;
    let newY = player.position.y + direction.y * speed;
    let newPageX = player.position.pageX;
    let newPageY = player.position.pageY;

    const chunkSize = GAME_CONSTANTS.CHUNK_SIZE;

    // ページ境界チェック
    if (newX < 0) {
      newPageX--;
      newX = chunkSize - 1;
      this.loadChunk(newPageX, newPageY);
    } else if (newX >= chunkSize) {
      newPageX++;
      newX = 0;
      this.loadChunk(newPageX, newPageY);
    }

    if (newY < 0) {
      newPageY--;
      newY = chunkSize - 1;
      this.loadChunk(newPageX, newPageY);
    } else if (newY >= chunkSize) {
      newPageY++;
      newY = 0;
      this.loadChunk(newPageX, newPageY);
    }

    // 衝突判定
    const chunkKey = `${newPageX},${newPageY}`;
    const chunk = this.mapChunks.get(chunkKey);
    if (!chunk) return;

    const tileX = Math.floor(newX);
    const tileY = Math.floor(newY);

    if (tileX < 0 || tileY < 0 || tileX >= chunkSize || tileY >= chunkSize) return;

    const tile = chunk.tiles[tileY][tileX];
    if (tile === TileType.WALL) return;

    // 位置更新
    player.position = { x: newX, y: newY, pageX: newPageX, pageY: newPageY };

    // 方向更新
    if (direction.x !== 0 || direction.y !== 0) {
      player.direction = Math.atan2(direction.y, direction.x) * (180 / Math.PI);
    }

    this.io.emit('playerMoved', socket.id, player.position);
  }

  private handleAttack(socket: Socket, targetPosition: Position) {
    const player = this.gameState.players.get(socket.id);
    if (!player || !player.isAlive) return;

    const damage = player.character.attackPower;

    // 範囲内のプレイヤーにダメージ
    this.gameState.players.forEach((target) => {
      if (target.id === player.id || !target.isAlive) return;

      const distance = this.getDistance(player.position, target.position);
      if (distance <= player.character.attackRange) {
        target.character.hp -= damage;

        if (target.character.hp <= 0) {
          target.isAlive = false;
          this.io.emit('playerDied', target.id, player.id);

          // 巻物ドロップ
          if (target.scrollsCollected > 0) {
            player.scrollsCollected += target.scrollsCollected;
            target.scrollsCollected = 0;
          }
        }
      }
    });

    this.io.emit('playerAttacked', socket.id, targetPosition, damage);
    this.broadcastGameState();
  }

  private handleSkillUse(socket: Socket, skillType: SkillType, targetPosition?: Position) {
    const player = this.gameState.players.get(socket.id);
    if (!player || !player.isAlive) return;

    const skill = player.skills.find((s) => s.type === skillType);
    if (!skill || skill.currentCooldown > 0) return;

    // クールダウン設定
    skill.currentCooldown = skill.cooldown;
    setTimeout(() => {
      skill.currentCooldown = 0;
    }, skill.cooldown);

    // スキル効果
    switch (skillType) {
      case SkillType.RASENGAN:
        // 前方突進＋ダメージ
        this.applyAreaDamage(player, targetPosition!, skill.damage!, skill.range!);
        break;

      case SkillType.SHADOW_CLONE:
        // 透明化
        player.isInvisible = true;
        setTimeout(() => {
          player.isInvisible = false;
        }, skill.duration);
        break;

      case SkillType.CHIDORI:
        // 直線高速移動＋貫通ダメージ
        // 全体マップに位置表示
        this.applyLineDamage(player, targetPosition!, skill.damage!, skill.range!);
        break;

      case SkillType.SUPER_STRENGTH:
        // 地形破壊＋ダメージ
        this.destroyTerrain(player.position, 2);
        this.applyAreaDamage(player, player.position, skill.damage!, skill.range!);
        break;

      case SkillType.HEAL:
        // 回復
        player.character.hp = Math.min(
          player.character.hp - skill.damage!,
          player.character.maxHp
        );
        break;

      case SkillType.COPY_JUTSU:
        // コピー（実装簡略化）
        break;
    }

    this.io.emit('skillUsed', socket.id, skillType, targetPosition);
    this.broadcastGameState();
  }

  private handleScrollCollect(socket: Socket) {
    const player = this.gameState.players.get(socket.id);
    if (!player || !player.isAlive) return;

    const chunkKey = `${player.position.pageX},${player.position.pageY}`;
    const chunk = this.mapChunks.get(chunkKey);
    if (!chunk) return;

    const tileX = Math.floor(player.position.x);
    const tileY = Math.floor(player.position.y);

    if (chunk.tiles[tileY][tileX] === TileType.SCROLL) {
      player.scrollsCollected++;
      chunk.tiles[tileY][tileX] = TileType.FLOOR;

      const scrollPos = { x: tileX, y: tileY, pageX: player.position.pageX, pageY: player.position.pageY };
      chunk.scrolls = chunk.scrolls.filter(
        (s) => !(s.x === tileX && s.y === tileY)
      );

      this.io.emit('scrollCollected', socket.id, scrollPos);
      this.broadcastGameState();
    }
  }

  private handleEscape(socket: Socket) {
    const player = this.gameState.players.get(socket.id);
    if (!player || !player.isAlive) return;

    // 脱出地点にいるか
    const distance = this.getDistance(player.position, this.gameState.escapePoint);
    if (distance > 2) return;

    // 巻物を十分集めたか
    if (player.scrollsCollected >= GAME_CONSTANTS.SCROLLS_TO_WIN) {
      this.gameState.winnerPlayerId = player.id;
      this.io.emit('gameWon', player.id, player.name);
    }
  }

  private loadChunk(pageX: number, pageY: number) {
    const key = `${pageX},${pageY}`;
    if (!this.mapChunks.has(key)) {
      const chunk = this.mapGenerator.generateChunk(pageX, pageY);
      this.mapChunks.set(key, chunk);
      this.io.emit('chunkLoaded', chunk);
    }
  }

  private applyAreaDamage(attacker: Player, center: Position, damage: number, range: number) {
    this.gameState.players.forEach((target) => {
      if (target.id === attacker.id || !target.isAlive) return;

      const distance = this.getDistance(center, target.position);
      if (distance <= range) {
        target.character.hp -= damage;

        if (target.character.hp <= 0) {
          target.isAlive = false;
          this.io.emit('playerDied', target.id, attacker.id);

          if (target.scrollsCollected > 0) {
            attacker.scrollsCollected += target.scrollsCollected;
            target.scrollsCollected = 0;
          }
        }
      }
    });
  }

  private applyLineDamage(attacker: Player, target: Position, damage: number, range: number) {
    // 簡略化: 範囲内のすべてのプレイヤーにダメージ
    this.applyAreaDamage(attacker, target, damage, range);
  }

  private destroyTerrain(center: Position, radius: number) {
    const chunkKey = `${center.pageX},${center.pageY}`;
    const chunk = this.mapChunks.get(chunkKey);
    if (!chunk) return;

    const centerX = Math.floor(center.x);
    const centerY = Math.floor(center.y);

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = centerX + dx;
        const y = centerY + dy;

        if (
          x >= 0 &&
          y >= 0 &&
          x < GAME_CONSTANTS.CHUNK_SIZE &&
          y < GAME_CONSTANTS.CHUNK_SIZE
        ) {
          if (chunk.tiles[y][x] === TileType.WALL) {
            chunk.tiles[y][x] = TileType.FLOOR;
          }
        }
      }
    }
  }

  private getDistance(pos1: Position, pos2: Position): number {
    if (pos1.pageX !== pos2.pageX || pos1.pageY !== pos2.pageY) {
      return Infinity; // 別ページ
    }

    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private broadcastGameState() {
    // ゲーム状態をシリアライズ可能な形式に変換
    const serializedState = {
      players: Array.from(this.gameState.players.values()),
      escapePoint: this.gameState.escapePoint,
      gameStarted: this.gameState.gameStarted,
      winnerPlayerId: this.gameState.winnerPlayerId,
    };

    this.io.emit('gameState', serializedState);
  }
}

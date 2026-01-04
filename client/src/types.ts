// キャラクタータイプ
export enum CharacterType {
  NARUTO = 'NARUTO',
  SASUKE = 'SASUKE',
  SAKURA = 'SAKURA',
  KAKASHI = 'KAKASHI',
}

// スキルタイプ
export enum SkillType {
  // ナルト
  RASENGAN = 'RASENGAN',
  SHADOW_CLONE = 'SHADOW_CLONE',
  // サスケ
  CHIDORI = 'CHIDORI',
  SHARINGAN = 'SHARINGAN',
  // サクラ
  SUPER_STRENGTH = 'SUPER_STRENGTH',
  HEAL = 'HEAL',
  // カカシ
  COPY_JUTSU = 'COPY_JUTSU',
  KAMUI = 'KAMUI',
}

// タイルタイプ
export enum TileType {
  FLOOR = 'FLOOR',
  WALL = 'WALL',
  CHAKRA_ZONE = 'CHAKRA_ZONE', // チャクラ回復地帯
  FOREST = 'FOREST', // 視界遮断
  FOG = 'FOG', // 視界遮断
  SCROLL = 'SCROLL', // 巻物
  ESCAPE_POINT = 'ESCAPE_POINT', // 脱出地点
}

// 位置
export interface Position {
  x: number;
  y: number;
  pageX: number; // ページX座標
  pageY: number; // ページY座標
}

// キャラクター統計情報
export interface CharacterStats {
  type: CharacterType;
  hp: number;
  maxHp: number;
  attackPower: number;
  attackRange: number;
  moveSpeed: number;
  skills: SkillType[];
}

// スキル情報
export interface Skill {
  type: SkillType;
  cooldown: number;
  currentCooldown: number;
  damage?: number;
  range?: number;
  duration?: number;
}

// プレイヤー
export interface Player {
  id: string;
  name: string;
  character: CharacterStats;
  position: Position;
  direction: number; // 0-360度
  isAlive: boolean;
  scrollsCollected: number;
  skills: Skill[];
  isInvisible?: boolean; // 影分身使用中
  copiedSkill?: SkillType; // カカシのコピー忍術
}

// マップチャンク
export interface MapChunk {
  pageX: number;
  pageY: number;
  tiles: TileType[][]; // 2D配列
  scrolls: Position[]; // このチャンク内の巻物位置
}

// ゲーム状態
export interface GameState {
  players: Map<string, Player>;
  mapChunks: Map<string, MapChunk>; // key: "pageX,pageY"
  escapePoint: Position;
  gameStarted: boolean;
  winnerPlayerId?: string;
}

// クライアント→サーバーイベント
export interface ClientToServerEvents {
  selectCharacter: (characterType: CharacterType, playerName: string) => void;
  move: (direction: { x: number; y: number }) => void;
  attack: (targetPosition: Position) => void;
  useSkill: (skillType: SkillType, targetPosition?: Position) => void;
  collectScroll: () => void;
  escape: () => void;
}

// サーバー→クライアントイベント
export interface ServerToClientEvents {
  gameState: (state: GameState) => void;
  playerJoined: (player: Player) => void;
  playerMoved: (playerId: string, position: Position) => void;
  playerAttacked: (attackerId: string, targetPosition: Position, damage: number) => void;
  skillUsed: (playerId: string, skillType: SkillType, targetPosition?: Position) => void;
  playerDied: (playerId: string, killerId?: string) => void;
  scrollCollected: (playerId: string, scrollPosition: Position) => void;
  gameWon: (playerId: string, playerName: string) => void;
  chunkLoaded: (chunk: MapChunk) => void;
}

// キャラクター設定
export const CHARACTER_CONFIGS: Record<CharacterType, Omit<CharacterStats, 'type'>> = {
  [CharacterType.NARUTO]: {
    hp: 150,
    maxHp: 150,
    attackPower: 15,
    attackRange: 1, // タイル
    moveSpeed: 5,
    skills: [SkillType.RASENGAN, SkillType.SHADOW_CLONE],
  },
  [CharacterType.SASUKE]: {
    hp: 100,
    maxHp: 100,
    attackPower: 20,
    attackRange: 3, // タイル
    moveSpeed: 7,
    skills: [SkillType.CHIDORI, SkillType.SHARINGAN],
  },
  [CharacterType.SAKURA]: {
    hp: 120,
    maxHp: 120,
    attackPower: 30, // 高火力
    attackRange: 1,
    moveSpeed: 5,
    skills: [SkillType.SUPER_STRENGTH, SkillType.HEAL],
  },
  [CharacterType.KAKASHI]: {
    hp: 110,
    maxHp: 110,
    attackPower: 18,
    attackRange: 2,
    moveSpeed: 6,
    skills: [SkillType.COPY_JUTSU, SkillType.KAMUI],
  },
};

// スキル設定
export const SKILL_CONFIGS: Record<SkillType, Omit<Skill, 'currentCooldown'>> = {
  [SkillType.RASENGAN]: {
    type: SkillType.RASENGAN,
    cooldown: 5000, // ms
    damage: 50,
    range: 2,
  },
  [SkillType.SHADOW_CLONE]: {
    type: SkillType.SHADOW_CLONE,
    cooldown: 15000,
    duration: 5000,
  },
  [SkillType.CHIDORI]: {
    type: SkillType.CHIDORI,
    cooldown: 8000,
    damage: 70,
    range: 10, // 直線距離
  },
  [SkillType.SHARINGAN]: {
    type: SkillType.SHARINGAN,
    cooldown: 20000,
    duration: 3000,
  },
  [SkillType.SUPER_STRENGTH]: {
    type: SkillType.SUPER_STRENGTH,
    cooldown: 6000,
    damage: 60,
    range: 1,
  },
  [SkillType.HEAL]: {
    type: SkillType.HEAL,
    cooldown: 12000,
    damage: -30, // マイナス = 回復
  },
  [SkillType.COPY_JUTSU]: {
    type: SkillType.COPY_JUTSU,
    cooldown: 1000, // 短い
  },
  [SkillType.KAMUI]: {
    type: SkillType.KAMUI,
    cooldown: 25000,
    range: 5,
  },
};

// ゲーム定数
export const GAME_CONSTANTS = {
  CHUNK_SIZE: 32, // タイル
  TILE_SIZE: 32, // ピクセル
  SCROLLS_TO_WIN: 3,
  TICK_RATE: 60, // サーバー更新頻度
};

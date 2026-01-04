import { MapChunk, TileType, Position, GAME_CONSTANTS } from './types';

export class MapGenerator {
  private seed: number;

  constructor(seed?: number) {
    this.seed = seed || Math.floor(Math.random() * 1000000);
  }

  // シンプルなシード付き乱数生成
  private seededRandom(x: number, y: number): number {
    const n = Math.sin(x * 12.9898 + y * 78.233 + this.seed) * 43758.5453;
    return n - Math.floor(n);
  }

  // チャンク生成
  generateChunk(pageX: number, pageY: number): MapChunk {
    const size = GAME_CONSTANTS.CHUNK_SIZE;
    const tiles: TileType[][] = [];
    const scrolls: Position[] = [];

    for (let y = 0; y < size; y++) {
      tiles[y] = [];
      for (let x = 0; x < size; x++) {
        const rand = this.seededRandom(pageX * size + x, pageY * size + y);

        // 端は壁
        if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
          // ページ遷移用の通路を作る
          if ((x === 0 || x === size - 1) && y === Math.floor(size / 2)) {
            tiles[y][x] = TileType.FLOOR;
          } else if ((y === 0 || y === size - 1) && x === Math.floor(size / 2)) {
            tiles[y][x] = TileType.FLOOR;
          } else {
            tiles[y][x] = TileType.WALL;
          }
        }
        // チャクラ地帯（5%）
        else if (rand < 0.05) {
          tiles[y][x] = TileType.CHAKRA_ZONE;
        }
        // 森（15%）
        else if (rand < 0.20) {
          tiles[y][x] = TileType.FOREST;
        }
        // 霧（10%）
        else if (rand < 0.30) {
          tiles[y][x] = TileType.FOG;
        }
        // 壁（20%）
        else if (rand < 0.50) {
          tiles[y][x] = TileType.WALL;
        }
        // 床
        else {
          tiles[y][x] = TileType.FLOOR;
        }
      }
    }

    // 巻物を配置（各チャンクに1-3個）
    const scrollCount = Math.floor(this.seededRandom(pageX * 1000, pageY * 1000) * 3) + 1;
    for (let i = 0; i < scrollCount; i++) {
      let attempts = 0;
      while (attempts < 50) {
        const x = Math.floor(this.seededRandom(pageX * 10000 + i, pageY * 10000 + i * 2) * (size - 4)) + 2;
        const y = Math.floor(this.seededRandom(pageX * 10000 + i * 2, pageY * 10000 + i) * (size - 4)) + 2;

        if (tiles[y][x] === TileType.FLOOR) {
          tiles[y][x] = TileType.SCROLL;
          scrolls.push({ x, y, pageX, pageY });
          break;
        }
        attempts++;
      }
    }

    // 中央チャンクに脱出地点を配置
    if (pageX === 0 && pageY === 0) {
      const centerX = Math.floor(size / 2);
      const centerY = Math.floor(size / 2);
      tiles[centerY][centerX] = TileType.ESCAPE_POINT;
    }

    return {
      pageX,
      pageY,
      tiles,
      scrolls,
    };
  }

  // プレイヤーのスポーン位置を取得
  getSpawnPosition(chunk: MapChunk): Position {
    const size = GAME_CONSTANTS.CHUNK_SIZE;

    // 床タイルを探す
    for (let attempt = 0; attempt < 100; attempt++) {
      const x = Math.floor(Math.random() * (size - 4)) + 2;
      const y = Math.floor(Math.random() * (size - 4)) + 2;

      if (chunk.tiles[y][x] === TileType.FLOOR) {
        return { x, y, pageX: chunk.pageX, pageY: chunk.pageY };
      }
    }

    // フォールバック
    return { x: 5, y: 5, pageX: chunk.pageX, pageY: chunk.pageY };
  }
}

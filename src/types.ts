export interface MapData {
    size: { x: number; y: number };
    cellData: { [key: number]: number };
    gameData: GameData,
}

export interface GameConfig {
    speed: number;
    jumpMultiplier: number;
    doubleJump?: boolean;
    multiJump?: boolean;
    multiJumpDecay: number;
}

export interface GameData {
    image: HTMLImageElement
    config: GameConfig
}
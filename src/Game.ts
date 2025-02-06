import Phaser from "phaser";
import { MapData } from "./types";
import { GameScene } from "./GameScene";

export function createGame(mapData: MapData, bgCanvas: HTMLCanvasElement): void {
    document.querySelector(".container")?.classList.add("created");

    const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        width: 800,
        height: 800,
        backgroundColor: "#1e1e1e",
        physics: {
            default: "arcade",
            arcade: { gravity: { x: 0, y: 500 }, debug: false }
        },
        scene: [GameScene],
        parent: "gameContainer"
    };

    const game = new Phaser.Game(config);
    game.scene.start("GameScene", { mapData, bgCanvas });
}

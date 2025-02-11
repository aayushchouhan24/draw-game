import Phaser from "phaser";
import { GameData, MapData } from "./types";
import { GameScene } from "./GameScene";
import { createSDGFile, isDesktop } from "./utils";

export function createGame(mapData: MapData, bgCanvas: HTMLCanvasElement, gameData: GameData): void {

    if (!isDesktop()) document.querySelector('.controls')!.classList.remove('hidden')

    const share = document.querySelector('.share')
    share!.classList.remove('hidden')

    share?.addEventListener("click", () => {
        share.classList.add('disabled')
        createSDGFile(gameData).then(() => share.classList.remove('disabled'))
    })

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
    game.scene.start("GameScene", { mapData, bgCanvas, gameData });
}

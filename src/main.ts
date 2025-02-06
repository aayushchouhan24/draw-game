import Phaser from "phaser";

interface MapData {
    size: { x: number; y: number };
    cellData: { [key: number]: number };
}

class ImageProcessor {
    private imageInput: HTMLInputElement;
    private colors: number[][] = [
        [255, 255, 255], // white (background)
        [255, 0, 0],     // red (danger)
        [0, 255, 0],     // green (player spawn)
        [0, 0, 255],     // blue (target)
        [255, 255, 0],   // yellow (movable)
        [0, 0, 0]        // black (wall)
    ];

    constructor() {
        const inputEl = document.getElementById('imageInput');
        if (!inputEl) {
            throw new Error("No element with id 'imageInput' found");
        }
        this.imageInput = inputEl as HTMLInputElement;


        this.imageInput.addEventListener('change', this.handleImageUpload.bind(this));
    }

    private handleImageUpload(event: Event): void {
        const target = event.target as HTMLInputElement;
        const file = target.files && target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => this.processImage(img);
            img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
    }

    private processImage(img: HTMLImageElement): HTMLCanvasElement {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return canvas;

        canvas.width = 100;
        canvas.height = 100;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        const mapData: MapData = {
            size: { x: canvas.width, y: canvas.height },
            cellData: {}
        };

        for (let i = 0; i < data.length; i += 4) {
            const color = this.getColor(data[i], data[i + 1], data[i + 2]);
            if (color && color.index !== 0) {
                data[i] = color.color[0];
                data[i + 1] = color.color[1];
                data[i + 2] = color.color[2];
                mapData.cellData[i / 4] = color.index;
            }
        }

        ctx.putImageData(imageData, 0, 0);
        createGame(mapData);
        return canvas;
    }

    private getColor(r: number, g: number, b: number): { color: number[]; index: number } | null {
        const distance = (c1: number[], c2: number[]): number =>
            Math.hypot(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2]);
        let closest = { index: -1, d: Infinity };
        for (let i = 0; i < this.colors.length; i++) {
            const d = distance([r, g, b], this.colors[i]);
            if (d < closest.d) {
                closest = { index: i, d };
            }
        }
        return closest.index !== -1 ? { color: this.colors[closest.index], index: closest.index } : null;
    }

}

// --- Phaser Game Scene ---
class GameScene extends Phaser.Scene {
    private mapData!: MapData;
    private tileSize: number = 32;
    private player!: Phaser.GameObjects.Rectangle & { body: Phaser.Physics.Arcade.Body };

    constructor() {
        super("GameScene");
    }

    init(data: { mapData: MapData }): void {

        this.mapData = data.mapData;
    }

    preload(): void {
    }

    create(): void {
        const scaleX = this.cameras.main.width / this.mapData.size.x;
        const scaleY = this.cameras.main.height / this.mapData.size.y;
        this.tileSize = Math.min(scaleX, scaleY);

        this.createMap(this.mapData);
        this.setupPlayerControls();
    }

    private createMap(mapData: MapData): void {
        const dangerGroup = this.physics.add.staticGroup();
        const wallGroup = this.physics.add.staticGroup();
        const targetGroup = this.physics.add.staticGroup();
        const movableGroup = this.physics.add.group();
        let playerPos: { x: number; y: number } | null = null;

        for (const key in mapData.cellData) {
            const index = parseInt(key);
            const colorId = mapData.cellData[key];
            const col = index % mapData.size.x;
            const row = Math.floor(index / mapData.size.x);
            const x = col * this.tileSize;
            const y = row * this.tileSize;

            switch (colorId) {
                case 1: {
                    const danger = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0xff0000).setOrigin(0, 0);
                    dangerGroup.add(danger);
                }
                    break;
                case 2:
                    playerPos = { x, y };
                    break;
                case 3: {
                    const target = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x0000ff).setOrigin(0, 0);
                    targetGroup.add(target);
                }
                    break;

                case 4: {
                    const movable = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0xffff00).setOrigin(0, 0);
                    this.physics.add.existing(movable);
                    movableGroup.add(movable);
                    this.physics.add.collider(movable, dangerGroup);
                    this.physics.add.collider(movable, targetGroup);
                    this.physics.add.collider(movable, wallGroup);

                }
                    break;
                case 5: {
                    const wall = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x000000).setOrigin(0, 0);
                    wallGroup.add(wall);
                }
                    break;
            }
        }

        if (playerPos) {
            this.player = this.add.rectangle(
                playerPos.x + this.tileSize / 2,
                playerPos.y + this.tileSize / 2,
                this.tileSize,
                this.tileSize,
                0x00ff00
            ) as (Phaser.GameObjects.Rectangle & { body: Phaser.Physics.Arcade.Body });
            this.player.setOrigin(0.5, 0.5);
            this.physics.add.existing(this.player);
            this.player.body.setCollideWorldBounds(true);
        }

        if (this.player) {
            this.physics.add.collider(this.player, dangerGroup, this.gameOver, undefined, this);
            this.physics.add.collider(this.player, wallGroup);
            this.physics.add.collider(this.player, movableGroup);
            this.physics.add.overlap(this.player, targetGroup, this.winGame, undefined, this);
        }
    }
    private setupPlayerControls(): void {
        const setVelocity = (key: string, velocityX: number) => {
            this.input.keyboard?.on(`keydown-${key}`, () => this.player?.body.setVelocityX(velocityX));
            this.input.keyboard?.on(`keyup-${key}`, () => this.player?.body.setVelocityX(0));
        };

        setVelocity("A", -160);
        setVelocity("D", 160);

        this.input.keyboard?.on("keydown-SPACE", () => this.player?.body.blocked.down && this.player.body.setVelocityY(-300));
    }

    private gameOver = (): void => {
        console.log("Game Over!");
        this.scene.restart();
    };

    private winGame = (): void => {
        console.log("You Win!");
        this.scene.restart();
    };
}

function createGame(mapData: MapData): void {
    document.querySelector('.container')?.classList.add('created')

    const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        width: 800,
        height: 800,
        physics: {
            default: "arcade",
            arcade: { gravity: { x: 0, y: 500 } }
        },
        scene: [GameScene],
        parent: 'gameContainer'
    };
    const game = new Phaser.Game(config);
    game.scene.start("GameScene", { mapData });
}

document.addEventListener('DOMContentLoaded', () => new ImageProcessor());

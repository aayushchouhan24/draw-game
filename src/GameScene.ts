import { GameConfig, MapData } from "./types";
import Phaser from "phaser";

export class GameScene extends Phaser.Scene {
    private mapData!: MapData;
    private bgCanvas!: HTMLCanvasElement;
    private tileSize: number = 32;
    private player!: Phaser.GameObjects.Rectangle & { body: Phaser.Physics.Arcade.Body };
    private keys!: {
        left: Phaser.Input.Keyboard.Key;
        right: Phaser.Input.Keyboard.Key;
        jump: Phaser.Input.Keyboard.Key;
    };
    private airJumpCount!: number
    private jumpVelocity!: number

    private config!: GameConfig

    private gameEnded: boolean = false;

    private leftPressed: boolean = false;
    private rightPressed: boolean = false;
    private jumpPressed: boolean = false;


    constructor() {
        super("GameScene");
    }

    init(data: { mapData: MapData; bgCanvas: HTMLCanvasElement }): void {
        this.bgCanvas = data.bgCanvas;
        this.mapData = data.mapData;
        this.config = data.mapData.gameData.config

    }

    preload(): void {
        this.load.image("bg", this.bgCanvas.toDataURL());
    }

    create(): void {
        const scale = Math.min(
            this.cameras.main.width / this.mapData.size.x,
            this.cameras.main.height / this.mapData.size.y
        );
        this.add.image(0, 0, "bg").setOrigin(0, 0).setScale(scale);
        this.tileSize = scale;

        this.createMap(this.mapData);

        this.keys = {
            left: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
            right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
            jump: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
        };

        this.eventListeners()

    }

    update(): void {
        if (this.gameEnded || !this.player || !this.player.body) return;

        const moveSpeed = this.player.width * this.config.speed

        const canMoveLeft = (this.keys.left.isDown || this.leftPressed) && !this.player.body.blocked.left && !this.player.body.touching.left;
        const canMoveRight = (this.keys.right.isDown || this.rightPressed) && !this.player.body.blocked.right && !this.player.body.touching.right;

        if (canMoveLeft) this.player.body.setVelocityX(-moveSpeed);
        else if (canMoveRight) this.player.body.setVelocityX(moveSpeed);
        else this.player.body.setVelocityX(0);

        const isOnGround = this.player.body.blocked.down || this.player.body.touching.down;

        const canDoubleJump = this.config.doubleJump && !isOnGround && this.airJumpCount == 0

        if ((Phaser.Input.Keyboard.JustDown(this.keys.jump) || this.jumpPressed) && (isOnGround || canDoubleJump || this.config.multiJump)) {

            if (isOnGround) {
                this.airJumpCount = 0
                this.jumpVelocity = Math.sqrt(this.config.jumpMultiplier * Math.abs(this.physics.world.gravity.y) * this.player.height)
            }
            else {
                this.airJumpCount++
                this.jumpVelocity /= this.config.multiJumpDecay
            }

            this.player.body.setVelocityY(-this.jumpVelocity);
        }
    }

    private eventListeners() {
        document.getElementById('left')?.addEventListener('touchstart', () => (this.leftPressed = true));
        document.getElementById('left')?.addEventListener('touchend', () => (this.leftPressed = false));

        document.getElementById('right')?.addEventListener('touchstart', () => (this.rightPressed = true));
        document.getElementById('right')?.addEventListener('touchend', () => (this.rightPressed = false));

        document.getElementById('jump')?.addEventListener('touchstart', () => (this.jumpPressed = true));
        document.getElementById('jump')?.addEventListener('touchend', () => (this.jumpPressed = false));
    }

    private createMap(mapData: MapData): void {
        const dangerGroup = this.physics.add.staticGroup();
        const wallGroup = this.physics.add.staticGroup();
        const targetGroup = this.physics.add.staticGroup();
        const movableGroup = this.physics.add.group();

        let playerMinCol = Number.MAX_SAFE_INTEGER;
        let playerMinRow = Number.MAX_SAFE_INTEGER;
        let playerMaxCol = -1;
        let playerMaxRow = -1;

        for (const key in mapData.cellData) {
            const index = parseInt(key);
            const colorId = mapData.cellData[key];
            const col = index % mapData.size.x;
            const row = Math.floor(index / mapData.size.x);
            const x = col * this.tileSize;
            const y = row * this.tileSize;

            switch (colorId) {
                case 1:
                    const danger = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0xff0000).setOrigin(0, 0);
                    dangerGroup.add(danger);
                    break;
                case 2:
                    playerMinCol = Math.min(playerMinCol, col);
                    playerMinRow = Math.min(playerMinRow, row);
                    playerMaxCol = Math.max(playerMaxCol, col);
                    playerMaxRow = Math.max(playerMaxRow, row);
                    break;
                case 3:
                    const target = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x0000ff).setOrigin(0, 0);
                    targetGroup.add(target);
                    break;
                case 5:
                    const wall = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x000000).setOrigin(0, 0);
                    wallGroup.add(wall);
                    break;
                default:
                    break;
            }
        }

        const movableRegions = this.getMovableRegions(mapData);
        for (const region of movableRegions) {
            const rect = this.add.rectangle(
                region.x * this.tileSize,
                region.y * this.tileSize,
                region.width * this.tileSize,
                region.height * this.tileSize,
                0xffff00
            ).setOrigin(0, 0);
            this.physics.add.existing(rect);
            const body = rect.body as Phaser.Physics.Arcade.Body;
            body.setAllowGravity(false);
            body.setMass(1000);
            body.setDrag(600, 600);
            body.setBounce(0);
            movableGroup.add(rect);
        }

        if (playerMaxCol !== -1 && playerMaxRow !== -1) {
            const playerWidth = (playerMaxCol - playerMinCol + 1) * this.tileSize;
            const playerHeight = (playerMaxRow - playerMinRow + 1) * this.tileSize;
            const centerX = playerMinCol * this.tileSize + playerWidth / 2;
            const centerY = playerMinRow * this.tileSize + playerHeight / 2;

            this.player = this.add.rectangle(centerX, centerY, playerWidth, playerHeight, 0x00ff00) as Phaser.GameObjects.Rectangle & {
                body: Phaser.Physics.Arcade.Body;
            };
            this.player.setOrigin(0.5, 0.5);
            this.physics.add.existing(this.player);
            this.player.body.setCollideWorldBounds(true);
            this.player.body.setSize(playerWidth, playerHeight, true);
            this.player.body.setDragX(600);
            this.player.body.setMaxVelocity(300, 500);
            this.player.body.setBounce(0.1);
        }

        if (this.player) {
            this.physics.add.collider(this.player, dangerGroup, this.gameOver, undefined, this);
            this.physics.add.collider(this.player, wallGroup);
            this.physics.add.collider(this.player, movableGroup);
            this.physics.add.collider(wallGroup, movableGroup);
            this.physics.add.collider(targetGroup, movableGroup);
            this.physics.add.collider(dangerGroup, movableGroup);
            this.physics.add.overlap(this.player, targetGroup, this.winGame, undefined, this);
        }
    }

    private getMovableRegions(mapData: MapData): { x: number; y: number; width: number; height: number }[] {
        const gridWidth = mapData.size.x;
        const gridHeight = mapData.size.y;
        const totalCells = gridWidth * gridHeight;
        const visited = new Array(totalCells).fill(false);
        const regions: number[][] = [];

        for (let i = 0; i < totalCells; i++) {
            if (visited[i]) continue;
            if (mapData.cellData[i] === 4) {
                const region: number[] = [];
                const stack: number[] = [i];

                while (stack.length > 0) {
                    const current = stack.pop()!;
                    if (visited[current]) continue;
                    visited[current] = true;
                    if (mapData.cellData[current] === 4) {
                        region.push(current);
                        const col = current % gridWidth;
                        const row = Math.floor(current / gridWidth);

                        if (col > 0 && !visited[current - 1] && mapData.cellData[current - 1] === 4)
                            stack.push(current - 1);

                        if (col < gridWidth - 1 && !visited[current + 1] && mapData.cellData[current + 1] === 4)
                            stack.push(current + 1);

                        if (row > 0 && !visited[current - gridWidth] && mapData.cellData[current - gridWidth] === 4)
                            stack.push(current - gridWidth);

                        if (row < gridHeight - 1 && !visited[current + gridWidth] && mapData.cellData[current + gridWidth] === 4)
                            stack.push(current + gridWidth);

                    }
                }
                if (region.length > 0) regions.push(region);
            } else {
                visited[i] = true;
            }
        }

        const result: { x: number; y: number; width: number; height: number }[] = [];
        for (const region of regions) {
            let minCol = Number.MAX_SAFE_INTEGER;
            let maxCol = -1;
            let minRow = Number.MAX_SAFE_INTEGER;
            let maxRow = -1;
            for (const cellIndex of region) {
                const col = cellIndex % gridWidth;
                const row = Math.floor(cellIndex / gridWidth);
                minCol = Math.min(minCol, col);
                maxCol = Math.max(maxCol, col);
                minRow = Math.min(minRow, row);
                maxRow = Math.max(maxRow, row);
            }
            result.push({
                x: minCol,
                y: minRow,
                width: maxCol - minCol + 1,
                height: maxRow - minRow + 1
            });
        }
        return result;
    }

    private showEndScreen(message: string): void {
        this.physics.pause();
        this.gameEnded = true;

        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x000000, 0.7).setOrigin(0, 0);

        this.add.text(
            this.cameras.main.width / 2,
            this.cameras.main.height / 2 - 50,
            message,
            {
                fontSize: "48px",
                fontFamily: "Arial",
                color: "#ffffff",
                stroke: "#000000",
                strokeThickness: 4
            }
        ).setOrigin(0.5);

        const restartText = this.add.text(
            this.cameras.main.width / 2,
            this.cameras.main.height / 2 + 50,
            "Click to Restart",
            {
                fontSize: "32px",
                fontFamily: "Arial",
                color: "#ffffff",
                stroke: "#000000",
                strokeThickness: 2
            }
        ).setOrigin(0.5);

        restartText.setInteractive({ useHandCursor: true });
        restartText.on("pointerdown", () => {
            this.time.delayedCall(100, () => {
                this.scene.restart();
                this.gameEnded = false;
            });

        });
    }

    private gameOver = (): void => {
        if (this.gameEnded) return;
        this.showEndScreen("Game Over!");
    };

    private winGame = (): void => {
        if (this.gameEnded) return;
        this.showEndScreen("You Win!");
    };
}

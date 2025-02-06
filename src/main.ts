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

        // Resize the drawing to 100x100 cells (for example)
        canvas.width = 100;
        canvas.height = 100;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        const mapData: MapData = {
            size: { x: canvas.width, y: canvas.height },
            cellData: {}
        };

        // Process each pixel
        for (let i = 0; i < data.length; i += 4) {
            const color = this.getColor(data[i], data[i + 1], data[i + 2]);
            // For non-background pixels, record the color index
            if (color && color.index !== 0) {
                mapData.cellData[i / 4] = color.index;
            }
            // For certain colors, keep the pixel color; otherwise, make it transparent.
            if (color && color.index !== 0 && color.index !== 2 && color.index !== 4) {
                data[i] = color.color[0];
                data[i + 1] = color.color[1];
                data[i + 2] = color.color[2];
            } else {
                data[i + 3] = 0;
            }
        }

        ctx.putImageData(imageData, 0, 0);

        // Start the game using the generated map data and background canvas.
        createGame(mapData, canvas);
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

// --- Phaser Matter Game Scene ---
class GameScene extends Phaser.Scene {
    private mapData!: MapData;
    private bgCanvas!: HTMLCanvasElement;
    private tileSize: number = 32;
    // The player will be created as a rectangle Matter game object.
    private player!: Phaser.GameObjects.Rectangle;

    constructor() {
        super("GameScene");
    }

    init(data: { mapData: MapData; bgCanvas: HTMLCanvasElement }): void {
        this.bgCanvas = data.bgCanvas;
        this.mapData = data.mapData;
    }

    preload(): void {
        // Load the background image from the canvas data URL.
        this.load.image('bg', this.bgCanvas.toDataURL());
    }

    create(): void {
        // Use Matter physics instead of Arcade.
        // Set the background image scaled to fit the game canvas.
        const scale = Math.min(this.cameras.main.width / this.mapData.size.x, this.cameras.main.height / this.mapData.size.y);
        this.add.image(0, 0, 'bg').setOrigin(0, 0).setScale(scale);
        this.tileSize = scale;

        this.createMap(this.mapData);
        this.setupPlayerControls();

        // Set up Matter collision listener.
        this.matter.world.on('collisionstart', (event: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
            event.pairs.forEach((pair) => {
                const bodyA = pair.bodyA;
                const bodyB = pair.bodyB;
                const goA = bodyA.gameObject;
                const goB = bodyB.gameObject;
                if (goA && goB) {
                    const typeA = goA.getData('type');
                    const typeB = goB.getData('type');
                    // If player collides with danger, game over.
                    if ((typeA === 'player' && typeB === 'danger') || (typeA === 'danger' && typeB === 'player')) {
                        this.gameOver();
                    }
                    // If player collides with target, win.
                    if ((typeA === 'player' && typeB === 'target') || (typeA === 'target' && typeB === 'player')) {
                        this.winGame();
                    }
                }
            });
        });
    }

    private createMap(mapData: MapData): void {
        // Instead of Arcade groups, we’ll simply create arrays.
        const dangerObjects: Phaser.GameObjects.GameObject[] = [];
        const wallObjects: Phaser.GameObjects.GameObject[] = [];
        const targetObjects: Phaser.GameObjects.GameObject[] = [];
        const movableObjects: Phaser.GameObjects.GameObject[] = [];

        // Variables for computing the bounding box of player cells (color index 2)
        let playerMinCol = Number.MAX_SAFE_INTEGER;
        let playerMinRow = Number.MAX_SAFE_INTEGER;
        let playerMaxCol = -1;
        let playerMaxRow = -1;

        // First, process all cells except movable objects (color index 4).
        for (const key in mapData.cellData) {
            const index = parseInt(key);
            const colorId = mapData.cellData[key];
            const col = index % mapData.size.x;
            const row = Math.floor(index / mapData.size.x);
            const x = col * this.tileSize;
            const y = row * this.tileSize;

            switch (colorId) {
                case 1: { // Red: Danger/Obstacle
                    const danger = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0xff0000)
                        .setOrigin(0, 0);
                    // Add as Matter static body.
                    this.matter.add.gameObject(danger, { isStatic: true });
                    danger.setData('type', 'danger');
                    dangerObjects.push(danger);
                }
                    break;
                case 2: // Green: Player Spawn
                    if (col < playerMinCol) playerMinCol = col;
                    if (row < playerMinRow) playerMinRow = row;
                    if (col > playerMaxCol) playerMaxCol = col;
                    if (row > playerMaxRow) playerMaxRow = row;
                    break;
                case 3: { // Blue: Target (Win)
                    const target = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x0000ff)
                        .setOrigin(0, 0);
                    this.matter.add.gameObject(target, { isStatic: true });
                    target.setData('type', 'target');
                    targetObjects.push(target);
                }
                    break;
                case 5: { // Black: Wall
                    const wall = this.add.rectangle(x, y, this.tileSize, this.tileSize, 0x000000)
                        .setOrigin(0, 0);
                    this.matter.add.gameObject(wall, { isStatic: true });
                    wall.setData('type', 'wall');
                    wallObjects.push(wall);
                }
                    break;
                // Do not process movable objects (color index 4) here.
            }
        }

        // Process movable objects (color index 4) by grouping connected cells.
        const movableRegions = this.getMovableRegions(mapData);
        for (const region of movableRegions) {
            // region.x, region.y, region.width, region.height are in tile coordinates.
            const rect = this.add.rectangle(
                region.x * this.tileSize,
                region.y * this.tileSize,
                region.width * this.tileSize,
                region.height * this.tileSize,
                0xffff00
            ).setOrigin(0, 0);
            // Movable objects are dynamic.
            this.matter.add.gameObject(rect, { isStatic: false });
            rect.setData('type', 'movable');
            movableObjects.push(rect);
        }

        // Create the player from the computed bounding box of player cells.
        if (playerMaxCol !== -1 && playerMaxRow !== -1) {
            const playerWidth = (playerMaxCol - playerMinCol + 1) * this.tileSize;
            const playerHeight = (playerMaxRow - playerMinRow + 1) * this.tileSize;
            const centerX = (playerMinCol * this.tileSize) + playerWidth / 2;
            const centerY = (playerMinRow * this.tileSize) + playerHeight / 2;

            this.player = this.add.rectangle(centerX, centerY, playerWidth, playerHeight, 0x00ff00);
            // Add the player as a dynamic Matter body.
            this.matter.add.gameObject(this.player);
            this.player.setData('type', 'player');
            // Optionally, set some friction or restitution.
            (this.player.body as MatterJS.BodyType).friction = 0.05;
            (this.player.body as MatterJS.BodyType).restitution = 0.0;
        }
    }

    /**
     * Groups adjacent movable cells (color index 4) into regions.
     * Returns an array of regions, each with x, y, width, and height (in tile coordinates).
     */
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
                        // Check left neighbor
                        if (col > 0) {
                            const left = current - 1;
                            if (!visited[left] && mapData.cellData[left] === 4) stack.push(left);
                        }
                        // Check right neighbor
                        if (col < gridWidth - 1) {
                            const right = current + 1;
                            if (!visited[right] && mapData.cellData[right] === 4) stack.push(right);
                        }
                        // Check above
                        if (row > 0) {
                            const up = current - gridWidth;
                            if (!visited[up] && mapData.cellData[up] === 4) stack.push(up);
                        }
                        // Check below
                        if (row < gridHeight - 1) {
                            const down = current + gridWidth;
                            if (!visited[down] && mapData.cellData[down] === 4) stack.push(down);
                        }
                    }
                }
                if (region.length > 0) {
                    regions.push(region);
                }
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
                if (col < minCol) minCol = col;
                if (col > maxCol) maxCol = col;
                if (row < minRow) minRow = row;
                if (row > maxRow) maxRow = row;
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

    private setupPlayerControls(): void {
        // For Matter, we adjust the body velocity using Matter.Body.setVelocity.
        // Note: The Matter body is available via this.player.body.
        const setVelocity = (key: string, velocityX: number) => {
            this.input.keyboard?.on(`keydown-${key}`, () => {
                if (this.player && this.player.body) {
                    const current = (this.player.body as MatterJS.BodyType).velocity;
                    this.matter.body.setVelocity(this.player.body as MatterJS.BodyType, { x: velocityX, y: current.y });
                }
            });
            this.input.keyboard?.on(`keyup-${key}`, () => {
                if (this.player && this.player.body) {
                    const current = (this.player.body as MatterJS.BodyType).velocity;
                    this.matter.body.setVelocity(this.player.body as MatterJS.BodyType, { x: 0, y: current.y });
                }
            });
        };

        setVelocity("A", -5); // Adjust velocity values as needed.
        setVelocity("D", 5);

        this.input.keyboard?.on("keydown-SPACE", () => {
            if (this.player && this.player.body) {
                // Check if the player is approximately on the ground.
                // You might use a sensor or check the y-velocity.
                const current = (this.player.body as MatterJS.BodyType).velocity;
                // For simplicity, if vertical velocity is near zero, allow jump.
                if (Math.abs(current.y) < 0.05) {
                    this.matter.body.setVelocity(this.player.body as MatterJS.BodyType, { x: current.x, y: -10 });
                }
            }
        });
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

function createGame(mapData: MapData, bgCanvas: HTMLCanvasElement): void {
    document.querySelector('.container')?.classList.add('created');

    const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        width: 800,
        height: 800,
        backgroundColor: '#1e1e1e',
        physics: {
            default: "matter",
            matter: {
                gravity: { x: 0, y: 1 },
                debug: true
            }
        },
        scene: [GameScene],
        parent: 'gameContainer'
    };
    const game = new Phaser.Game(config);
    game.scene.start("GameScene", { mapData, bgCanvas });
}

document.addEventListener('DOMContentLoaded', () => new ImageProcessor());

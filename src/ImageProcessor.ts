import { createGame } from "./Game";
import { GameData, MapData } from "./types";
import { rgbToHsv } from "./utils";

export class ImageProcessor {

    private colors: number[][] = [
        [255, 255, 255], // white (index 0)
        [255, 0, 0],     // red   (index 1)
        [0, 255, 0],     // green (index 2)
        [0, 0, 255],     // blue  (index 3)
        [255, 255, 0],   // yellow(index 4)
        [0, 0, 0]        // black (index 5)
    ];

    constructor(gameData: GameData) {
        this.processImage(gameData)
    }


    private processColor(r: number, g: number, b: number): { color: number[]; index: number } {
        if (r < 30 && g < 30 && b < 30) return { color: this.colors[5], index: 5 }; // black
        if (r > 240 && g > 240 && b > 240) return { color: this.colors[0], index: 0 }; // white

        [r, g, b] = [r, g, b].map(v => Math.min(255, Math.round(v * 1.1))) as [number, number, number];
        const { h, s, v } = rgbToHsv(r, g, b);

        if (s < 0.3) return v > 0.5 ? { color: this.colors[0], index: 0 } : { color: this.colors[5], index: 5 };
        if (h < 30 || h >= 330) return { color: this.colors[1], index: 1 }; // red
        if (h < 90) return g > r * 1.1 ? { color: this.colors[2], index: 2 } : { color: this.colors[4], index: 4 }; // green/yellow
        if (h < 150) return { color: this.colors[2], index: 2 }; // green
        if (h < 270) return { color: this.colors[3], index: 3 }; // blue
        return { color: this.colors[0], index: 0 }; // fallback
    }

    private processImage(gameData: GameData): HTMLCanvasElement {
        const canvas = Object.assign(document.createElement("canvas"), { width: 100, height: 100 });
        const ctx = canvas.getContext("2d");
        if (!ctx) return canvas;

        ctx.drawImage(gameData.image, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { data } = imageData;

        const mapData: MapData = { size: { x: canvas.width, y: canvas.height }, cellData: {}, gameData };

        for (let i = 0; i < data.length; i += 4) {
            const { color, index } = this.processColor(data[i], data[i + 1], data[i + 2]);
            if (index != 0) {
                mapData.cellData[i / 4] = index;
                if (!(index == 4 || index == 2))
                    data.set([color[0], color[1], color[2], 255], i)
                else data[i + 3] = 0
            }
            else data[i + 3] = 0
        }

        ctx.putImageData(imageData, 0, 0);
        // this.createMapFromJson(mapData);
        createGame(mapData, canvas, gameData)
        return canvas;
    }

}

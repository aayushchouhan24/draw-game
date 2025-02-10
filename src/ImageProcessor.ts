import { createGame } from "./Game";
import { MapData } from "./types";

export class ImageProcessor {
    private imageInput: HTMLInputElement;

    private colors: number[][] = [
        [255, 255, 255], // white (index 0)
        [255, 0, 0],     // red   (index 1)
        [0, 255, 0],     // green (index 2)
        [0, 0, 255],     // blue  (index 3)
        [255, 255, 0],   // yellow(index 4)
        [0, 0, 0]        // black (index 5)
    ];

    constructor() {
        const imageInput = document.getElementById("imageInput");
        if (!imageInput) throw new Error("No element with id 'imageInput' found");
        this.imageInput = imageInput as HTMLInputElement;
        this.imageInput.addEventListener("change", this.handleImageUpload.bind(this));
    }

    private handleImageUpload(event: Event): void {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => this.processImage(img);
            img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
    }


    private rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
        let v = Math.max(r, g, b), c = v - Math.min(r, g, b);
        let h = c ? (v === r ? (g - b) / c : v === g ? 2 + (b - r) / c : 4 + (r - g) / c) : 0;
        return { h: 60 * (h < 0 ? h + 6 : h), s: v ? c / v : 0, v: v / 255 };
    }

    private processColor(r: number, g: number, b: number): { color: number[]; index: number } {
        if (r < 30 && g < 30 && b < 30) return { color: this.colors[5], index: 5 }; // black
        if (r > 240 && g > 240 && b > 240) return { color: this.colors[0], index: 0 }; // white

        [r, g, b] = [r, g, b].map(v => Math.min(255, Math.round(v * 1.1))) as [number, number, number];
        const { h, s, v } = this.rgbToHsv(r, g, b);

        if (s < 0.3) return v > 0.5 ? { color: this.colors[0], index: 0 } : { color: this.colors[5], index: 5 };
        if (h < 30 || h >= 330) return { color: this.colors[1], index: 1 }; // red
        if (h < 90) return g > r * 1.1 ? { color: this.colors[2], index: 2 } : { color: this.colors[4], index: 4 }; // green/yellow
        if (h < 150) return { color: this.colors[2], index: 2 }; // green
        if (h < 270) return { color: this.colors[3], index: 3 }; // blue
        return { color: this.colors[0], index: 0 }; // fallback
    }


    private processImage(img: HTMLImageElement): HTMLCanvasElement {
        const canvas = Object.assign(document.createElement("canvas"), { width: 100, height: 100 });
        const ctx = canvas.getContext("2d");
        if (!ctx) return canvas;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { data } = imageData;

        const mapData: MapData = { size: { x: canvas.width, y: canvas.height }, cellData: {} };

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
        createGame(mapData, canvas)
        return canvas;
    }

    private createMapFromJson(mapData: MapData): void {
        const canvas = Object.assign(document.createElement("canvas"), { width: 100, height: 100 });
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const imageData = ctx.createImageData(100, 100);
        const { data } = imageData;

        for (let i = 0; i < data.length; i += 4) {
            const color = this.colors[mapData.cellData[i / 4]];
            data.set([color[0], color[1], color[2], 255], i);
        }

        ctx.putImageData(imageData, 0, 0);

        const img = Object.assign(document.createElement("img"), { src: canvas.toDataURL() });
        document.getElementById("gameContainer")!.appendChild(img);
    }

}

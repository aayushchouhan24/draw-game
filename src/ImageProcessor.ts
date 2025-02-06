import { MapData } from "./types";
import { createGame } from "./Game";

export class ImageProcessor {
    private imageInput: HTMLInputElement;
    private colors: number[][] = [
        [255, 255, 255], 
        [255, 0, 0],     
        [0, 255, 0],     
        [0, 0, 255],     
        [255, 255, 0],   
        [0, 0, 0]       
    ];

    constructor() {
        const inputEl = document.getElementById("imageInput");
        if (!inputEl) {
            throw new Error("No element with id 'imageInput' found");
        }
        this.imageInput = inputEl as HTMLInputElement;
        this.imageInput.addEventListener("change", this.handleImageUpload.bind(this));
    }

    private handleImageUpload(event: Event): void {
        const target = event.target as HTMLInputElement;
        const file = target.files?.[0];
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
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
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
                mapData.cellData[i / 4] = color.index;
            }
            if (color && color.index !== 0 && color.index !== 2 && color.index !== 4) {
                data[i] = color.color[0];
                data[i + 1] = color.color[1];
                data[i + 2] = color.color[2];
            } else {
                data[i + 3] = 0;
            }
        }

        ctx.putImageData(imageData, 0, 0);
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

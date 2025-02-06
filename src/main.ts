class ImageProcessor {
    private imageInput: HTMLInputElement;
    private imagePreview: HTMLDivElement;
    private mapPreview: HTMLDivElement;

    constructor() {
        this.imageInput = document.getElementById('imageInput') as HTMLInputElement;
        this.imagePreview = document.getElementById('imagePreview') as HTMLDivElement;
        this.mapPreview = document.getElementById('mapPreview') as HTMLDivElement;
        this.init();
    }

    private init() {
        this.imageInput.addEventListener('change', this.handleImageUpload.bind(this));
    }

    private handleImageUpload(event: Event) {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = () => {
                const imgElement = new Image();
                imgElement.onload = () => {
                    const processedImage = this.processImage(imgElement);
                    this.displayProcessedImage(processedImage);
                    const jsonData = this.createJsonData(processedImage);
                    this.createMapFromJson(jsonData);
                };
                imgElement.src = reader.result as string || '';
            };
            reader.readAsDataURL(file);
        }
    }

    private processImage(image: HTMLImageElement): HTMLCanvasElement {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return canvas;

        canvas.width = image.width;
        canvas.height = image.height;
        ctx.drawImage(image, 0, 0, image.width, image.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            const color = this.getColor(data[i], data[i + 1], data[i + 2]);
            if (color) {
                data[i] = color[0]; // Red
                data[i + 1] = color[1]; // Green
                data[i + 2] = color[2]; // Blue
                data[i + 3] = 255; // Alpha
            } else {
                data[i + 3] = 0; // Make transparent if color is not required
            }
        }

        ctx.putImageData(imageData, 0, 0);
        return canvas;
    }

    private getColor(r: number, g: number, b: number): number[] | null {
        const colors = {
            green: [0, 255, 0],
            black: [0, 0, 0],
            blue: [0, 0, 255],
            red: [255, 0, 0],
            yellow: [255, 255, 0]
        };

        const isDark = {
            green: (r: number, g: number, b: number) => g > 120 && r < 125 && b < 125,
            black: (r: number, g: number, b: number) => r < 50 && g < 50 && b < 50,
            blue: (r: number, g: number, b: number) => b > 100 && r < 80 && g < 80,
            red: (r: number, g: number, b: number) => r > 100 && g < 80 && b < 80,
            yellow: (r: number, g: number, b: number) => r > 150 && g > 150 && b < 100
        };

        const checks = [isDark.green, isDark.black, isDark.blue, isDark.red, isDark.yellow];
        const colorMatch = Object.entries(colors).find((_, i) => checks[i](r, g, b));

        return colorMatch ? colorMatch[1] : null; // Return the color or null if no match
    }

    private displayProcessedImage(canvas: HTMLCanvasElement) {
        const imgElementPreview = document.createElement('img');
        imgElementPreview.src = canvas.toDataURL();
        this.imagePreview.innerHTML = '';
        this.imagePreview.appendChild(imgElementPreview);
    }

    private createJsonData(canvas: HTMLCanvasElement): { mapdata: number[] } {
        const ctx = canvas.getContext('2d');
        if (!ctx) return { mapdata: [] };

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const mapdata: number[] = [];

        for (let i = 0; i < data.length; i += 4) {
            const color = this.getColor(data[i], data[i + 1], data[i + 2]);
            const colorCode = this.mapColorToCode(color);
            mapdata.push(colorCode);
        }

        return { mapdata };
    }

    private mapColorToCode(color: number[] | null): number {
        const colorMap: { [key: string]: number } = {
            '0,255,0': 1,  // Green
            '0,0,0': 2,    // Black
            '0,0,255': 3,  // Blue
            '255,0,0': 4,  // Red
            '255,255,0': 5 // Yellow
        };

        return color ? colorMap[color.join(',')] || 0 : 0; // Default to white (0)
    }

    private createMapFromJson(jsonData: { mapdata: number[] }) {
        console.log(jsonData);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const width = 100;
        const height = 100;
        canvas.width = width;
        canvas.height = height;

        const colorMap: { [key: number]: [number, number, number] } = {
            0: [255, 255, 255], // White
            1: [0, 255, 0],     // Green
            2: [0, 0, 0],       // Black
            3: [0, 0, 255],     // Blue
            4: [255, 0, 0],     // Red
            5: [255, 255, 0]    // Yellow
        };

        const imageData = ctx.createImageData(width, height);
        const data = imageData.data;

        for (let i = 0; i < jsonData.mapdata.length; i++) {
            const color = colorMap[jsonData.mapdata[i]];
            const index = i * 4;

            data[index] = color[0];   // Red
            data[index + 1] = color[1]; // Green
            data[index + 2] = color[2]; // Blue
            data[index + 3] = 255;   // Alpha (fully opaque)
        }

        ctx.putImageData(imageData, 0, 0);
        const imgElement = document.createElement('img');
        imgElement.src = canvas.toDataURL();
        this.mapPreview.innerHTML = '';
        this.mapPreview.appendChild(imgElement);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ImageProcessor();
});

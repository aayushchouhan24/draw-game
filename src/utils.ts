import { GameData } from "./types";

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
    let v = Math.max(r, g, b), c = v - Math.min(r, g, b);
    let h = c ? (v === r ? (g - b) / c : v === g ? 2 + (b - r) / c : 4 + (r - g) / c) : 0;
    return { h: 60 * (h < 0 ? h + 6 : h), s: v ? c / v : 0, v: v / 255 };
}

export async function createSDGFile(gameData: GameData) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context not available");

    canvas.width = gameData.image.width;
    canvas.height = gameData.image.height;
    ctx.drawImage(gameData.image, 0, 0);

    const imageBlob = await new Promise<Blob>((resolve) =>
        canvas.toBlob(blob => blob ? resolve(blob) : new Blob(), "image/png")
    );

    const jsonBlob = new Blob([JSON.stringify(gameData.config)], { type: "application/json" });

    const imageBuffer = await imageBlob.arrayBuffer();
    const jsonBuffer = await jsonBlob.arrayBuffer();

    const jsonLength = new Uint32Array([jsonBuffer.byteLength]);

    const finalBuffer = new Uint8Array(jsonLength.byteLength + jsonBuffer.byteLength + imageBuffer.byteLength);
    finalBuffer.set(new Uint8Array(jsonLength.buffer), 0);
    finalBuffer.set(new Uint8Array(jsonBuffer), jsonLength.byteLength);
    finalBuffer.set(new Uint8Array(imageBuffer), jsonLength.byteLength + jsonBuffer.byteLength);

    const sdgBlob = new Blob([finalBuffer], { type: "application/octet-stream" });
    const url = URL.createObjectURL(sdgBlob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "DrawSave.sdg";
    a.click();
    URL.revokeObjectURL(url);
}

export async function extractSDGFile(file: File): Promise<GameData> {
    const arrayBuffer = await file.arrayBuffer();
    const dataView = new DataView(arrayBuffer);

    const jsonLength = dataView.getUint32(0, true);

    const jsonBuffer = arrayBuffer.slice(4, 4 + jsonLength);
    const imageBuffer = arrayBuffer.slice(4 + jsonLength);

    const jsonText = new TextDecoder().decode(jsonBuffer);
    const config = JSON.parse(jsonText);

    const imageBlob = new Blob([imageBuffer], { type: "image/png" });
    const imageUrl = URL.createObjectURL(imageBlob);

    return new Promise<GameData>((resolve) => {
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(imageUrl); // Cleanup after loading
            resolve({ config, image });
        };
        image.src = imageUrl;
    });
}


export function isDesktop() {
   // return !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
return false 
}
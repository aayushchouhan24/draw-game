import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";
import { ImageProcessor } from "./ImageProcessor";
import { GameData } from "./types";
import { extractSDGFile } from "./utils";

export class GameInput {
    private video!: HTMLVideoElement;
    private cropper: Cropper | null = null;
    private main!: HTMLElement | null

    constructor() {
        this.main = document.querySelector("main")
        this.setupEventListeners();
        this.setupCameraModalButtons();
        this.setupCropModalToolbar();
        this.setupConfigForm();
    }

    private setupEventListeners(): void {
        (document.getElementById("captureGame") as HTMLElement).addEventListener("click", () => this.openCamera());
        (document.getElementById("imageInput") as HTMLInputElement).addEventListener("change", (e) => this.onImageSelected(e));
        (document.getElementById("gameInput") as HTMLInputElement).addEventListener("change", (e) => this.onGameFile(e));
    }

    private setupCameraModalButtons(): void {
        (document.getElementById("shutterButton") as HTMLElement).addEventListener("click", () => this.captureImage());
        (document.getElementById("closeCamera") as HTMLElement).addEventListener("click", () => this.closeCameraModal());
    }

    private setupCropModalToolbar(): void {
        (document.getElementById("resetCrop") as HTMLElement).addEventListener("click", () => this.cropper?.reset());
        (document.getElementById("cropButton") as HTMLElement).addEventListener("click", () => this.cropImage());
    }

    private setupConfigForm(): void {
        const multiJumpInput = document.getElementById("multiJumpInput") as HTMLInputElement;
        const doubleJump = (document.getElementById("doubleJumpInput") as HTMLInputElement);
        const decayInput = document.getElementById("decayInput") as HTMLInputElement;
        multiJumpInput.addEventListener("change", () => {
            decayInput.disabled = !multiJumpInput.checked;
            doubleJump.disabled = multiJumpInput.checked
        });
        doubleJump.addEventListener("change", () => {
            multiJumpInput.disabled = doubleJump.checked
        });
        (document.getElementById("configForm") as HTMLFormElement).addEventListener("submit", (e) => this.configForm(e));
    }

    private openCamera(): void {
        this.main!.className = 'camera'
        this.video = document.getElementById("cameraVideo") as HTMLVideoElement;
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
            .then((stream) => {
                this.video.srcObject = stream;
                this.video.play();
            })
            .catch((err) => console.error(err));
    }

    private closeCameraModal(): void {
        if (this.video && this.video.srcObject) {
            const stream = this.video.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
        }
        this.main!.className = ''
    }

    private captureImage(): void {
        const canvas = document.createElement("canvas");
        canvas.width = this.video.videoWidth;
        canvas.height = this.video.videoHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(this.video, 0, 0);
        const dataURL = canvas.toDataURL("image/png");
        this.closeCameraModal();
        this.openCropModal(dataURL);
    }

    private openCropModal(imageSrc: string): void {
        this.main!.className = 'crop'
        const cropImage = document.getElementById("cropImage") as HTMLImageElement;
        cropImage.src = imageSrc;
        if (this.cropper) { this.cropper.destroy(); }
        this.cropper = new Cropper(cropImage, {
            autoCropArea: 1
        });
    }

    private cropImage(): void {
        if (!this.cropper) return;
        const croppedCanvas = this.cropper.getCroppedCanvas();
        const croppedData = croppedCanvas.toDataURL("image/png");
        this.cropper.destroy();
        this.cropper = null;
        this.main!.className = ''
        this.openConfigModal(croppedData);
    }

    private openConfigModal(imageSrc: string): void {
        const previewImage = document.getElementById("previewImage") as HTMLImageElement;
        previewImage.src = imageSrc;
        this.main!.className = 'config'
    }

    private configForm(e: Event): void {
        e.preventDefault();
        const speed = parseFloat((document.getElementById("speedInput") as HTMLInputElement).value);
        const jumpMultiplier = parseFloat((document.getElementById("jumpInput") as HTMLInputElement).value);
        const doubleJump = (document.getElementById("doubleJumpInput") as HTMLInputElement).checked;
        const multiJump = (document.getElementById("multiJumpInput") as HTMLInputElement).checked;
        const multiJumpDecay = multiJump ? parseFloat((document.getElementById("decayInput") as HTMLInputElement).value) : 1;

        this.processGame({
            image: document.getElementById("previewImage") as HTMLImageElement,
            config: {
                speed,
                jumpMultiplier,
                doubleJump,
                multiJump,
                multiJumpDecay
            }
        })

    }

    private processGame(gameData: GameData) {
        document.querySelectorAll('.container').forEach((elm) => (elm.id != 'homeModal') && elm.classList.add('hidden'))
        document.getElementById('gameContainer')!.innerHTML = ''
        new ImageProcessor(gameData)
    }

    private onImageSelected(e: Event): void {
        const input = e.target as HTMLInputElement;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];
            const reader = new FileReader();
            reader.onload = () => {
                const dataURL = reader.result as string;
                this.openCropModal(dataURL);
            };
            reader.readAsDataURL(file);
        }
    }

    private onGameFile(e: Event): void {
        const input = e.target as HTMLInputElement;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];
            const reader = new FileReader();
            reader.onload = () => extractSDGFile(file).then(gameData => this.processGame(gameData));
            reader.readAsText(file);
        }
    }
}

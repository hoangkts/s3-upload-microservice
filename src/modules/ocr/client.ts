import { env } from "../../config/env";

const OCR_SERVICE_URL = "http://127.0.0.1:8001";

export class OcrClient {
  /**
   * Calls the Python OCR service with image data.
   */
  static async processImage(
    fileBuffer: Buffer,
    filename: string,
    mimeType: string,
    type: "raw" | "cccd" | "document" = "raw"
  ): Promise<any> {
    const endpoint = `${OCR_SERVICE_URL}/ocr/${type}`;
    
    try {
      const formData = new FormData();
      formData.append("file", new Blob([new Uint8Array(fileBuffer)], { type: mimeType }), filename);

      const response = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let errorMsg = `HTTP ${response.status} ${response.statusText}`;
        try {
          const errData = await response.json();
          errorMsg = errData.detail || errData.message || errorMsg;
        } catch (e) {
          // ignore
        }
        throw new Error(`OCR Service Error: ${errorMsg}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Failed to call OCR service:", error);
      throw error;
    }
  }

  static async getHealth(): Promise<any> {
    try {
      const response = await fetch(`${OCR_SERVICE_URL}/health`);
      if (!response.ok) return { status: "error", message: response.statusText };
      return await response.json();
    } catch (error: any) {
      return { status: "offline", message: error.message };
    }
  }
}

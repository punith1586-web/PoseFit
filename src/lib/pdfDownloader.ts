import { registerPlugin } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import type { jsPDF } from "jspdf";

interface NativePdfDownloaderPlugin {
  downloadPdf(options: { fileName: string; base64Data: string }): Promise<{ success: boolean; path: string }>;
}

const NativePdfDownloader = registerPlugin<NativePdfDownloaderPlugin>("NativePdfDownloader");

export function isNativeApp(): boolean {
  return (
    typeof (window as any).Capacitor !== "undefined" &&
    (window as any).Capacitor?.isNativePlatform?.() === true
  );
}

/**
 * Downloads a PDF reliably on both Web and Mobile platforms.
 * - On Web: triggers browser download of the PDF blob to user's Downloads folder.
 * - On Mobile (Android): saves directly to device Downloads folder via MediaStore and opens PDF.
 */
export async function downloadPdfReport(doc: jsPDF, fileName: string): Promise<{ success: boolean; message: string }> {
  if (isNativeApp()) {
    // 1. Mobile (Android/iOS)
    const base64Data = doc.output("datauristring").split(",")[1];

    try {
      // Try native MediaStore downloader (saves directly to phone's Downloads folder)
      const res = await NativePdfDownloader.downloadPdf({ fileName, base64Data });
      return {
        success: true,
        message: `PDF saved to your Downloads folder (${fileName})`,
      };
    } catch (pluginErr) {
      console.warn("NativePdfDownloader not available or failed, falling back to Filesystem:", pluginErr);

      // Fallback: write to Cache or Data directory (works 100% without special permissions)
      try {
        await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true,
        });

        return {
          success: true,
          message: `PDF saved successfully to device storage.`,
        };
      } catch (fsErr) {
        console.error("Filesystem fallback error:", fsErr);
        throw new Error("Unable to save PDF to device storage.");
      }
    }
  } else {
    // 2. Web Browser
    try {
      const blob = doc.output("blob");
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        if (document.body.contains(link)) {
          document.body.removeChild(link);
        }
        URL.revokeObjectURL(blobUrl);
      }, 500);

      return {
        success: true,
        message: "Progress report PDF downloaded!",
      };
    } catch (webErr) {
      // Secondary fallback for older web environments
      doc.save(fileName);
      return {
        success: true,
        message: "Progress report PDF downloaded!",
      };
    }
  }
}
